import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getServerSession } from "next-auth";
import { parseTripCalendarDate, validateTripDates } from "@/lib/helpers/tripCalendarDate";
import { hasRoleAccess } from "@/lib/auth/roleAccess";
import {
  toTravelerTripResponse,
  TRAVELER_EXPERIENCE_SELECT,
} from "@/lib/trips/travelerTripResponse";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { parsePaxDetails, paxDetailsEquals } from "@/lib/helpers/pax-details";
import { getCheckoutLevel, getCheckoutPaxDetails } from "@/lib/helpers/checkout-party";
import { CHECKOUT_PRICE_SELECT, checkoutPriceInputsChanged } from "@/lib/helpers/checkout-price-inputs";
import { RETRYABLE_PAYMENT_STATUSES } from "@/lib/helpers/checkout-trip";
import { sellsAtBasePrice } from "@/lib/pricing/tripper-price-overrides.server";
import { invalidateCheckoutForEdit } from "@/lib/payments/invalidate-checkout";
import {
  ANY_TRANSPORT,
  sanitizeTransportPreferences,
  normalizeJourneyFilterValue,
  normalizeMaxTravelTimeKey,
  normalizeTransportId,
  resolveTripTransport,
} from "@/lib/helpers/transport";
import { tripAccessWhere, tripRoleFor } from "@/lib/travelers/travelerAccess";
import {
  findActiveTripRequest,
  NON_TERMINAL_TRIP_STATUSES,
  tripFamilyOf,
} from "@/lib/db/tripRequest";
import { resolveDepartureTimeZone } from "@/lib/helpers/tripTimeZone";
import { sanitizeExcuseSelection } from "@/lib/helpers/excuse-selection";
import { Prisma, TripRequestStatus } from "@prisma/client";

export const dynamic = "force-dynamic";

/**
 * For Xsed trips, startDate must be the Saturday that follows the next
 * Sunday booking window — regardless of what the client sent.
 * Uses UTC so server timezone is irrelevant.
 */
function xsedCanonicalDates(): { startDate: Date; endDate: Date } {
  const now = new Date();
  const day = now.getUTCDay(); // 0=Sun … 6=Sat
  const daysUntilNextSunday = day === 0 ? 0 : 7 - day;
  const daysUntilSat = daysUntilNextSunday + 6;
  const startDate = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + daysUntilSat),
  );
  const endDate = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + daysUntilSat + 1),
  );
  return { startDate, endDate };
}

function hasBodyKey(body: Record<string, unknown>, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(body, key);
}

/** True when the client sent any input the departure zone can be resolved from. */
function hasTimeZoneInput(body: Record<string, unknown>): boolean {
  return hasBodyKey(body, "originCountryCode") || hasBodyKey(body, "browserTimeZone");
}

function resolveBodyTimeZone(body: Record<string, unknown>): string {
  return resolveDepartureTimeZone({
    originCountryCode:
      typeof body.originCountryCode === "string" ? body.originCountryCode : null,
    browserTimeZone:
      typeof body.browserTimeZone === "string" ? body.browserTimeZone : null,
  });
}

function bodyExcuseKey(body: Record<string, unknown>): string | null {
  return typeof body.excuseKey === "string" ? body.excuseKey : null;
}

function bodyRefineDetails(body: Record<string, unknown>): string[] {
  return Array.isArray(body.refineDetails)
    ? body.refineDetails.filter((v): v is string => typeof v === "string")
    : [];
}

function excuseError(errorCode: string) {
  return NextResponse.json(
    {
      error:
        errorCode === "EXCUSE_REQUIRED"
          ? "An excuse is required for this trip"
          : "Invalid excuse for this traveler type",
      errorCode,
    },
    { status: 400 },
  );
}

/**
 * The journey's and XSED's Pagar send `tripper` as the CURRENT landing: the Tripper's
 * slug, or explicit `null` for "no landing now". Returns `undefined` when the
 * key is absent — every other caller of this endpoint (checkout, dashboard
 * edits) omits it and must never touch the stored Landing Tripper. A
 * slug that no longer resolves to a live Tripper counts as no landing.
 */
async function resolveLandingTripperId(
  body: Record<string, unknown>,
): Promise<string | null | undefined> {
  if (!hasBodyKey(body, "tripper")) return undefined;
  const slug = typeof body.tripper === "string" ? body.tripper.trim() : "";
  if (!slug) return null;
  const tripperUser = await prisma.user.findFirst({
    where: { tripperSlug: slug, roles: { has: "TRIPPER" }, isActive: true, hiddenUntilProfileApproved: false },
    select: { id: true },
  });
  return tripperUser?.id ?? null;
}

/**
 * Whether the trip sells at base price, decided on Pagar or when an edit
 * changes the type or level. Any other update keeps what the trip has, so its
 * price does not move when the Tripper's experiences change later.
 */
async function basePriceField(
  stored: { type: string; level: string; tripperId: string | null } | null,
  next: { type: string; level: string },
  landingTripperId: string | null | undefined,
): Promise<{ usesBasePrice?: boolean }> {
  const samePair = stored?.type === next.type && stored?.level === next.level;
  if (landingTripperId === undefined && (!stored || samePair)) return {};
  const tripperId = landingTripperId === undefined ? stored?.tripperId : landingTripperId;
  if (!tripperId || tripFamilyOf(next.type) === "xsed") return { usesBasePrice: false };
  return { usesBasePrice: await sellsAtBasePrice(tripperId, next.type, next.level) };
}

/**
 * The ranking and its derived `transport` (first choice, or "any") always
 * change together. A caller that sends only `transport` replaces the ranking
 * with that single choice; one that sends neither leaves both untouched.
 */
function transportPreferenceFields(
  body: Record<string, unknown>,
): { transport?: string; transportPreferences?: string[] } {
  if (hasBodyKey(body, "transportPreferences")) {
    const transportPreferences = sanitizeTransportPreferences(body.transportPreferences);
    return { transport: transportPreferences[0] ?? ANY_TRANSPORT, transportPreferences };
  }
  if (!hasBodyKey(body, "transport")) return {};
  return { transportPreferences: sanitizeTransportPreferences([body.transport]) };
}

function buildTripRequestPartialUpdate(
  body: Record<string, unknown>,
  paxDetailsPayload:
    | Prisma.InputJsonValue
    | Prisma.NullableJsonNullValueInput
    | undefined,
): Prisma.TripRequestUncheckedUpdateInput {
  const data: Prisma.TripRequestUncheckedUpdateInput = {};

  if (hasBodyKey(body, "from")) {
    data.from = typeof body.from === "string" ? body.from || "admin" : "admin";
  }
  if (hasBodyKey(body, "type")) {
    data.type = String(body.type);
  }
  if (hasBodyKey(body, "level")) {
    data.level = String(body.level);
  }
  if (hasBodyKey(body, "originCountry")) {
    data.originCountry = String(body.originCountry);
  }
  if (hasBodyKey(body, "originCity")) {
    data.originCity = String(body.originCity);
  }
  if (hasTimeZoneInput(body)) {
    data.departureTimeZone = resolveBodyTimeZone(body);
  }
  if (hasBodyKey(body, "startDate")) {
    data.startDate =
      body.startDate != null && body.startDate !== ""
        ? new Date(String(body.startDate))
        : null;
  }
  if (hasBodyKey(body, "endDate")) {
    data.endDate =
      body.endDate != null && body.endDate !== ""
        ? new Date(String(body.endDate))
        : null;
  }
  if (hasBodyKey(body, "nights")) {
    const n = Number(body.nights);
    data.nights = Number.isFinite(n) && n >= 1 ? Math.floor(n) : 1;
  }
  if (hasBodyKey(body, "pax")) {
    const n = Number(body.pax);
    data.pax = Number.isFinite(n) && n >= 1 ? Math.floor(n) : 1;
  }
  if (hasBodyKey(body, "transport")) {
    data.transport =
      normalizeTransportId(String(body.transport ?? "")) || ANY_TRANSPORT;
  }
  Object.assign(data, transportPreferenceFields(body));
  if (hasBodyKey(body, "accommodationType")) {
    data.accommodationType =
      normalizeJourneyFilterValue(String(body.accommodationType ?? "")) ||
      "any";
  }
  if (hasBodyKey(body, "climate")) {
    data.climate =
      normalizeJourneyFilterValue(String(body.climate ?? "")) || "any";
  }
  if (hasBodyKey(body, "maxTravelTime")) {
    data.maxTravelTime =
      normalizeMaxTravelTimeKey(String(body.maxTravelTime ?? "")) || "no-limit";
  }
  if (hasBodyKey(body, "departPref")) {
    data.departPref =
      normalizeJourneyFilterValue(String(body.departPref ?? "")) || "any";
  }
  if (hasBodyKey(body, "arrivePref")) {
    data.arrivePref =
      normalizeJourneyFilterValue(String(body.arrivePref ?? "")) || "any";
  }
  if (hasBodyKey(body, "avoidDestinations")) {
    data.avoidDestinations = Array.isArray(body.avoidDestinations)
      ? (body.avoidDestinations as string[])
      : [];
  }
  if (hasBodyKey(body, "addons")) {
    data.addons = body.addons as Prisma.InputJsonValue;
  }
  if (hasBodyKey(body, "status")) {
    data.status = (body.status as TripRequestStatus) ?? TripRequestStatus.DRAFT;
  }
  if (paxDetailsPayload !== undefined) {
    data.paxDetails = paxDetailsPayload;
  }

  return data;
}

/** Fields produced for a fresh row — shared by both `create` and the
 * family-scoped `update` fallback so a reused xsed row still gets
 * canonical dates / `experienceId` resolution instead of stale values. */
type TripRequestCreateFields = {
  from: string;
  type: string;
  level: string;
  originCountry: string;
  originCity: string;
  departureTimeZone: string;
  startDate: Date | null;
  endDate: Date | null;
  nights: number;
  pax: number;
  transport: string;
  transportPreferences: string[];
  accommodationType: string;
  climate: string;
  maxTravelTime: string;
  departPref: string;
  arrivePref: string;
  avoidDestinations: string[];
  addons: Prisma.InputJsonValue;
  excuseKey: string | null;
  refineDetails: string[];
  status: TripRequestStatus;
  paxDetails?: Prisma.InputJsonValue | Prisma.NullableJsonNullValueInput;
  experienceId?: string;
};

async function buildTripRequestCreateFields(
  body: Record<string, unknown>,
  paxDetailsValue:
    | Prisma.InputJsonValue
    | Prisma.NullableJsonNullValueInput
    | undefined,
): Promise<TripRequestCreateFields> {
  const {
    from,
    type,
    level,
    originCountry,
    originCity,
    startDate,
    endDate,
    nights,
    pax,
    transport,
    accommodationType,
    climate,
    maxTravelTime,
    departPref,
    arrivePref,
    avoidDestinations,
    addons,
    status,
    experienceId,
  } = body;

  // For Xsed trips, dates are always the canonical next-Saturday→Sunday
  // pair, computed fresh here — never trusted from the client, and never
  // overridden by a linked Experience's tripDate (that field is informational
  // only; letting it override the booking date let a stale/mismatched value
  // silently corrupt a real trip's dates).
  let resolvedStartDate: Date | null = startDate
    ? new Date(String(startDate))
    : null;
  let resolvedEndDate: Date | null = endDate
    ? new Date(String(endDate))
    : null;

  if ((type as string) === "xsed") {
    const canonical = xsedCanonicalDates();
    resolvedStartDate = canonical.startDate;
    resolvedEndDate = canonical.endDate;
  }

  const xsedParty = type === "xsed"
    ? getCheckoutPaxDetails({ type, level: String(level), pax: Number(pax) || 1, paxDetails: paxDetailsValue })
    : null;

  const resolvedLevel = xsedParty
    ? getCheckoutLevel({ type: "xsed", level: String(level), pax: xsedParty.adults + xsedParty.minors })
    : (level as string);
  const ranking = transportPreferenceFields(body);
  const resolvedStatus = (status as TripRequestStatus) || TripRequestStatus.DRAFT;
  return {
    from: (from as string) || "admin",
    type: type as string,
    level: resolvedLevel,
    originCountry: originCountry as string,
    originCity: originCity as string,
    departureTimeZone: resolveBodyTimeZone(body),
    startDate: resolvedStartDate,
    endDate: resolvedEndDate,
    nights: (typeof nights === "number" ? nights : Number(nights)) || 1,
    pax: xsedParty ? xsedParty.adults + xsedParty.minors : Number(pax) || 1,
    transport: resolveTripTransport(String(type), ranking.transport ?? String(transport ?? "")),
    transportPreferences: type === "xsed" ? [] : (ranking.transportPreferences ?? []),
    accommodationType:
      normalizeJourneyFilterValue(String(accommodationType ?? "")) || "any",
    climate: normalizeJourneyFilterValue(String(climate ?? "")) || "any",
    maxTravelTime:
      normalizeMaxTravelTimeKey(String(maxTravelTime ?? "")) || "no-limit",
    departPref:
      normalizeJourneyFilterValue(String(departPref ?? "")) || "any",
    arrivePref:
      normalizeJourneyFilterValue(String(arrivePref ?? "")) || "any",
    avoidDestinations: Array.isArray(avoidDestinations)
      ? (avoidDestinations as string[])
      : [],
    addons: (addons ?? []) as Prisma.InputJsonValue,
    // Raw client values; validated by `sanitizeExcuseSelection` in POST.
    excuseKey: bodyExcuseKey(body),
    refineDetails: bodyRefineDetails(body),
    status: resolvedStatus,
    ...(xsedParty ? { paxDetails: xsedParty as unknown as Prisma.InputJsonValue }
      : paxDetailsValue !== undefined ? { paxDetails: paxDetailsValue } : {}),
    ...(experienceId ? { experienceId: String(experienceId) } : {}),
  };
}

// GET /api/trip-requests - Get all trip requests for the authenticated user
export async function GET(request: NextRequest) {
  try {
    console.log("GET /api/trip-requests called");
    const session = await getServerSession(authOptions);

    if (!session?.user?.email) {
      console.log("No session or email");
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Find user by email
    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Get all trip requests owned by OR companion-linked to this user.
    console.log("Fetching trip requests for userId:", user.id);
    const tripRequests = await prisma.tripRequest.findMany({
      where: tripAccessWhere(user.id),
      orderBy: { createdAt: "desc" },
      include: {
        payment: true,
        experience: { select: TRAVELER_EXPERIENCE_SELECT },
      },
    });
    console.log("Trip requests found:", tripRequests.length);

    const taggedTripRequests = tripRequests.map((trip) => ({
      ...toTravelerTripResponse(trip),
      role: tripRoleFor(trip, user.id),
    }));

    return NextResponse.json(
      { tripRequests: taggedTripRequests },
      { status: 200 },
    );
  } catch (error) {
    console.error("Error fetching trip requests:", error);
    console.error(
      "Error details:",
      error instanceof Error ? error.message : String(error),
    );

    return NextResponse.json(
      {
        error: "Internal server error",
      },
      { status: 500 },
    );
  }
}

// POST /api/trip-requests - Create or update a trip request
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Find user by email
    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
    });

    if (!user) {
      console.error("User not found");
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    console.log("User found:", user.id);
    const body = (await request.json()) as Record<string, unknown>;
    const {
      id, // If provided, update existing trip request
      type,
      level,
      originCountry,
      originCity,
      paxDetails: paxDetailsRaw,
    } = body;

    for (const key of ["startDate", "endDate"]) {
      if (hasBodyKey(body, key) && body[key] != null && body[key] !== "" && !parseTripCalendarDate(body[key])) {
        return NextResponse.json({ error: `Invalid ${key}`, errorCode: "INVALID_TRIP_DATES" }, { status: 400 });
      }
    }
    const isAdmin = hasRoleAccess(user, "admin");
    const writesStatus = hasBodyKey(body, "status");
    if (writesStatus && (typeof body.status !== "string" ||
      !Object.values(TripRequestStatus).includes(body.status as TripRequestStatus))) {
      return NextResponse.json({ error: "Invalid trip status" }, { status: 400 });
    }
    if (!isAdmin && writesStatus &&
      !["DRAFT", "SAVED", "PENDING_PAYMENT"].includes(String(body.status))) {
      return NextResponse.json({ error: "Trip status is managed by the server" }, { status: 403 });
    }

    let paxDetailsValue:
      | Prisma.InputJsonValue
      | Prisma.NullableJsonNullValueInput
      | undefined;
    if (hasBodyKey(body, "paxDetails")) {
      if (paxDetailsRaw == null) {
        paxDetailsValue = Prisma.DbNull;
      } else {
        const parsed = parsePaxDetails(paxDetailsRaw);
        if (!parsed) {
          return NextResponse.json(
            { error: "Invalid paxDetails: expected { adults, minors, rooms }" },
            { status: 400 },
          );
        }
        paxDetailsValue = parsed as unknown as Prisma.InputJsonValue;
      }
    }

    // Step 1-2: a client-supplied id that resolves to a row this user owns
    // is always updated directly (partial update), regardless of whether a
    // family-scoped active row also exists.
    const clientId = id ? String(id) : undefined;
    if (clientId) {
      const owned = await prisma.tripRequest.findFirst({
        where: { id: clientId, userId: user.id },
        select: { ...CHECKOUT_PRICE_SELECT, id: true, excuseKey: true, refineDetails: true, paxDetails: true, status: true, startDate: true, endDate: true, updatedAt: true,
          payment: { select: { status: true, stripePaymentIntentId: true } } },
      });

      if (owned) {
        if (!isAdmin && !NON_TERMINAL_TRIP_STATUSES.some((status) => status === owned.status)) {
          return NextResponse.json({ error: "Trip is no longer editable" }, { status: 409 });
        }
        if (!isAdmin && body.status === "PENDING_PAYMENT" && owned.status !== "PENDING_PAYMENT") {
          return NextResponse.json({ error: "Checkout manages pending payment status" }, { status: 403 });
        }
        const updateData = buildTripRequestPartialUpdate(body, paxDetailsValue);
        const landingTripperId = await resolveLandingTripperId(body);
        // Pagar replaces the draft's Tripper with the current landing (or
        // none). A changed Tripper is a price input: the checkout
        // invalidation below cancels any live payment intent.
        if (landingTripperId !== undefined) updateData.tripperId = landingTripperId;
        // Canonicalize only editable requests, never opportunistically repair paid
        // or terminal records during administrative metadata/status updates.
        const nextType = String(updateData.type ?? owned.type);
        const changesFamily = tripFamilyOf(nextType) !== tripFamilyOf(owned.type);
        if (
          Object.keys(updateData).length > 0 && (tripFamilyOf(nextType) === "xsed" || changesFamily) &&
          NON_TERMINAL_TRIP_STATUSES.some((status) => status === owned.status) &&
          (!owned.payment || (RETRYABLE_PAYMENT_STATUSES as readonly string[]).includes(owned.payment.status))
        ) {
          updateData.transport = resolveTripTransport(
            nextType, String(updateData.transport ?? (changesFamily ? "" : owned.transport) ?? ""),
          );
          if (tripFamilyOf(nextType) === "xsed") updateData.transportPreferences = [];
        }
        const dateError = validateTripDates({ ...owned, ...updateData });
        if (dateError) return NextResponse.json({ error: dateError, errorCode: "INVALID_TRIP_DATES" }, { status: 400 });
        const updatesDates = hasBodyKey(body, "startDate") || hasBodyKey(body, "endDate");
        const updatesParty = hasBodyKey(body, "pax") || hasBodyKey(body, "paxDetails");
        if (updatesParty || hasBodyKey(body, "type") || hasBodyKey(body, "level")) {
          const provided = parsePaxDetails(paxDetailsValue);
          const requestedPax = hasBodyKey(body, "pax") ? Number(body.pax) : provided ? provided.adults + provided.minors : owned.pax;
          if (!Number.isInteger(requestedPax) || requestedPax < 1 ||
            (provided && provided.adults + provided.minors !== requestedPax)) {
            return NextResponse.json({ error: "Traveler count and party details must agree" }, { status: 400 });
          }
          const party = getCheckoutPaxDetails({ type: String(body.type ?? owned.type), level: String(body.level ?? owned.level),
            pax: requestedPax, paxDetails: paxDetailsValue === undefined ? owned.paxDetails : paxDetailsValue });
          updateData.pax = party.adults + party.minors;
          updateData.paxDetails = { ...party };
        }
        if (updatesParty || hasBodyKey(body, "type") || hasBodyKey(body, "level")) {
          updateData.level = getCheckoutLevel({ type: String(updateData.type ?? owned.type), level: String(updateData.level ?? owned.level),
            pax: Number(updateData.pax ?? owned.pax), paxDetails: updateData.paxDetails ?? owned.paxDetails });
        }
        Object.assign(updateData, await basePriceField(owned, {
          type: String(updateData.type ?? owned.type), level: String(updateData.level ?? owned.level),
        }, landingTripperId));
        // Re-validate the excuse whenever the client sends one, or changes the
        // type/level an already stored excuse was validated against. Pure
        // status/metadata updates leave legacy rows without an excuse untouched.
        const sendsExcuse = hasBodyKey(body, "excuseKey") || hasBodyKey(body, "refineDetails");
        if (sendsExcuse || (owned.excuseKey && (hasBodyKey(body, "type") || hasBodyKey(body, "level")))) {
          const excuse = sanitizeExcuseSelection({
            type: String(updateData.type ?? owned.type),
            level: String(updateData.level ?? owned.level),
            // A partial edit that did not send an excuse is never blocked for a missing one.
            status: sendsExcuse ? String(updateData.status ?? owned.status) : "DRAFT",
            excuseKey: hasBodyKey(body, "excuseKey") ? bodyExcuseKey(body) : owned.excuseKey,
            refineDetails: hasBodyKey(body, "refineDetails") ? bodyRefineDetails(body) : owned.refineDetails,
          });
          if (excuse.ok) {
            updateData.excuseKey = excuse.excuseKey;
            updateData.refineDetails = excuse.refineDetails;
          } else if (sendsExcuse) {
            return excuseError(excuse.errorCode);
          } else {
            // The stored excuse no longer fits the new type/level: clear it.
            updateData.excuseKey = null;
            updateData.refineDetails = [];
          }
        }
        const priceChanged = checkoutPriceInputsChanged(owned, updateData);
        const nextParty = parsePaxDetails(updateData.paxDetails);
        const partyChanged = nextParty !== null && !paxDetailsEquals(nextParty, owned.paxDetails);
        const guardsCheckout = updatesDates || partyChanged || priceChanged || (!isAdmin && writesStatus);
        // Even an apparent no-op can overwrite a newer quote's inputs after our
        // read. Version every supplied pricing/party field without needlessly
        // restricting unchanged fields on legitimate nonpayable transitions.
        const guardsVersion = updatesDates || (!isAdmin && writesStatus) || updatesParty || Object.keys(CHECKOUT_PRICE_SELECT).some((key) => hasBodyKey(body, key) || hasBodyKey(updateData, key));
        if (guardsCheckout) {
          if (!["DRAFT", "SAVED", "PENDING_PAYMENT"].includes(owned.status)) {
            return NextResponse.json({ error: "Trip is no longer editable" }, { status: 409 });
          }
          await invalidateCheckoutForEdit(owned.payment, priceChanged);
        }
        if (Object.keys(updateData).length === 0) {
          return NextResponse.json(
            { error: "No fields to update" },
            { status: 400 },
          );
        }
        console.log("Updating trip request:", owned.id);
        const tripRequest = await prisma.tripRequest.update({
          where: { id: owned.id, ...(guardsVersion ? { updatedAt: owned.updatedAt } : {}), ...(guardsCheckout ? {
            payment: { is: owned.payment ? { stripePaymentIntentId: owned.payment.stripePaymentIntentId,
              status: { in: [...RETRYABLE_PAYMENT_STATUSES] } } : null },
            status: { in: [TripRequestStatus.DRAFT, TripRequestStatus.SAVED, TripRequestStatus.PENDING_PAYMENT] } } : {}) },
          data: updateData,
        });
        console.log("Trip request updated:", tripRequest.id);
        return NextResponse.json({ tripRequest: toTravelerTripResponse(tripRequest) }, { status: 200 });
      }

      // Stale/unowned id. Only fall through to family resolution when the
      // body still carries a `type` to resolve a family from — otherwise a
      // partial body (e.g. `{ id, pax, paxDetails }`) could bind onto the
      // wrong family's row. 404 is a strict improvement over the previous
      // uncaught Prisma P2025 → 500.
      if (!type) {
        return NextResponse.json(
          { error: "Trip request not found" },
          { status: 404 },
        );
      }
    }

    // Step 3-4: family resolution + required-field validation.
    if (!type || !level || !originCountry || !originCity) {
      return NextResponse.json(
        {
          error:
            "Missing required fields: type, level, originCountry, originCity",
        },
        { status: 400 },
      );
    }

    const family = tripFamilyOf(type as string);

    // Current landing (Pagar): slug -> tripperId, null for "no landing now",
    // undefined when the caller did not send `tripper` at all.
    const landingTripperId = await resolveLandingTripperId(body);

    const fields = await buildTripRequestCreateFields(body, paxDetailsValue);
    const dateError = validateTripDates(fields);
    if (dateError) return NextResponse.json({ error: dateError, errorCode: "INVALID_TRIP_DATES" }, { status: 400 });
    const active = await findActiveTripRequest(user.id, family);
    if (!isAdmin && body.status === "PENDING_PAYMENT" && active?.status !== "PENDING_PAYMENT") {
      return NextResponse.json({ error: "Checkout manages pending payment status" }, { status: 403 });
    }
    const excuse = sanitizeExcuseSelection(fields);
    if (!excuse.ok) return excuseError(excuse.errorCode);
    fields.excuseKey = excuse.excuseKey;
    fields.refineDetails = excuse.refineDetails;

    let tripRequest;
    let statusCode: 200 | 201;
    if (active) {
      // A reused row keeps its stored zone unless the client sent zone inputs.
      const { departureTimeZone, ...reusedFields } = fields;
      const updateData = {
        ...reusedFields,
        ...(hasTimeZoneInput(body) ? { departureTimeZone } : {}),
        // Pagar replaces the draft's Tripper with the current landing (or
        // none); callers that send no `tripper` keep what the draft has. A
        // changed Tripper is a price input, so the invalidation below
        // cancels any live payment intent.
        tripperId: landingTripperId === undefined ? active.tripperId : landingTripperId,
        ...(await basePriceField(active, fields, landingTripperId)),
      };
      await invalidateCheckoutForEdit(active.payment, checkoutPriceInputsChanged(active, updateData));
      console.log("Updating active trip request for family:", family, active.id);
      tripRequest = await prisma.tripRequest.update({
        where: { id: active.id, updatedAt: active.updatedAt,
          status: { in: [TripRequestStatus.DRAFT, TripRequestStatus.SAVED, TripRequestStatus.PENDING_PAYMENT] },
          payment: { is: active.payment ? { stripePaymentIntentId: active.payment.stripePaymentIntentId,
            status: { in: [...RETRYABLE_PAYMENT_STATUSES] } } : null } },
        data: updateData,
      });
      statusCode = 200;
    } else {
      console.log("Creating new trip request for user:", user.id);
      tripRequest = await prisma.tripRequest.create({
        data: { userId: user.id, ...fields, tripperId: landingTripperId ?? null,
          ...(await basePriceField(null, fields, landingTripperId)) },
      });
      statusCode = 201;
    }
    console.log("Trip request saved:", tripRequest.id);

    // Revalidate XSED pages so soldCount reflects the new/changed booking
    // immediately — fires on both create and a reused row whose
    // experienceId just changed.
    if (tripRequest.type === "xsed") {
      revalidatePath("/es/xsed");
      revalidatePath("/en/xsed");
      revalidatePath("/es/xsed/drops");
      revalidatePath("/en/xsed/drops");
    }

    return NextResponse.json({ tripRequest: toTravelerTripResponse(tripRequest) }, { status: statusCode });
  } catch (error) {
    console.error("Error saving trip request:", error);
    if (error && typeof error === "object" && "status" in error && error.status === 409) {
      return NextResponse.json({ error: error instanceof Error ? error.message : "Checkout changed, please retry" }, { status: 409 });
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
      return NextResponse.json({ error: "Trip changed, please retry" }, { status: 409 });
    }
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
