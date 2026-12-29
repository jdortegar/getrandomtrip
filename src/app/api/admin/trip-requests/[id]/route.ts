import { TripRequestStatus } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { hasRoleAccess } from "@/lib/auth/roleAccess";
import { attachAdminTripRequestRelations } from "@/lib/admin/trip-requests";
import { toTripDocumentDTO } from "@/lib/trips/tripDocumentDto";
import { withDocumentCascadeCleanup } from "@/lib/db/withDocumentCascadeCleanup";
import { prisma } from "@/lib/prisma";
import {
  effectiveTravelDocuments,
  PROFILE_DOCUMENTS_SELECT,
  profileTravelDocuments,
} from "@/lib/travelers/effectiveTravelDocuments";
import type { AdminBookingTravelerWithDocuments } from "@/types/traveler";
import { sendTripCancelled, sendTripCompleted } from "@/lib/email";
import { notifyRevealedTrip } from "@/lib/trips/revealNotifications";
import { toAdminCommissionFreeze } from "@/lib/admin/commission-freeze";

export const dynamic = "force-dynamic";

function bookingText(value: unknown): string | null {
  return typeof value === "string" ? value.trim() || null : null;
}

/**
 * Single fetch for the whole admin fulfillment page. Never status-gated —
 * admins author fulfillment content pre-reveal (design.md, "GET
 * /api/admin/trip-requests/[id]").
 */
export async function GET(
  _request: NextRequest,
  props: { params: Promise<{ id: string }> },
) {
  const params = await props.params;
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const caller = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, roles: true },
    });
    if (!caller || !hasRoleAccess(caller, "admin")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const trip = await prisma.tripRequest.findUnique({
      where: { id: params.id },
    });
    if (!trip) {
      return NextResponse.json({ error: "trip_not_found" }, { status: 404 });
    }

    const [exp, payment, tripUser, documents, travelers, freeze] = await Promise.all([
      trip.experienceId
        ? prisma.experience.findUnique({
            select: {
              excuseKey: true,
              id: true,
              level: true,
              title: true,
              type: true,
              destinationCity: true,
              destinationCountry: true,
              heroImage: true,
              teaser: true,
              itinerary: true,
              inclusions: true,
              exclusions: true,
            },
            where: { id: trip.experienceId },
          })
        : Promise.resolve(null),
      prisma.payment.findUnique({
        select: {
          amount: true,
          currency: true,
          paidAt: true,
          status: true,
          tripRequestId: true,
        },
        where: { tripRequestId: trip.id },
      }),
      prisma.user.findUnique({
        select: {
          email: true,
          id: true,
          locale: true,
          name: true,
          phone: true,
          address: true,
          ...PROFILE_DOCUMENTS_SELECT,
        },
        where: { id: trip.userId },
      }),
      prisma.tripDocument.findMany({
        where: { tripRequestId: trip.id },
        orderBy: { createdAt: "desc" },
      }),
      prisma.tripTraveler.findMany({
        where: { tripRequestId: trip.id },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        select: {
          id: true,
          kind: true,
          fullName: true,
          email: true,
          idDocument: true,
          dateOfBirth: true,
          nationalities: true,
          visas: true,
          userId: true,
          user: { select: PROFILE_DOCUMENTS_SELECT },
        },
      }),
      // Admin-only: travelers and Trippers never receive the frozen commission record.
      prisma.bookingCommissionSnapshot.findUnique({
        where: { tripRequestId: trip.id },
        select: {
          frozenAt: true,
          landingTripperId: true,
          landingTripperName: true,
          landingTripperSlug: true,
          landingRate: true,
          linkedTripperId: true,
          linkedTripperName: true,
          linkedTripperSlug: true,
          linkedRate: true,
          referrerTripperId: true,
          referrerTripperName: true,
          referrerTripperSlug: true,
          referrerRate: true,
          stripeFeeUsd: true,
          stripeFeeStatus: true,
          manualSetAt: true,
          manualSetByName: true,
          refundsConfirmedAt: true,
        },
      }),
    ]);

    // Keep the shared relation serializer's user shape unchanged: address and
    // phone belong only in this detail-only, explicitly projected DTO.
    const user = tripUser && {
      email: tripUser.email,
      id: tripUser.id,
      locale: tripUser.locale,
      name: tripUser.name,
    };
    const address = tripUser?.address;
    // Linked = live: the buyer and linked companions show their profile
    // documents; only unlinked companion rows use the trip's own lists.
    const bookingTravelers: AdminBookingTravelerWithDocuments[] = [
      ...(tripUser
        ? [
            {
              id: tripUser.id,
              kind: "BOOKING_HOLDER" as const,
              name: bookingText(tripUser.name),
              email: bookingText(tripUser.email),
              phone: bookingText(tripUser.phone),
              dateOfBirth: null,
              idDocument: bookingText(
                address &&
                  typeof address === "object" &&
                  !Array.isArray(address)
                  ? address.idDocument
                  : null,
              ),
              ...profileTravelDocuments(tripUser),
            },
          ]
        : []),
      ...travelers.map((traveler) => ({
        id: traveler.id,
        kind: traveler.kind,
        name: bookingText(traveler.fullName),
        email: bookingText(traveler.email),
        idDocument: bookingText(traveler.idDocument),
        dateOfBirth:
          traveler.kind === "MINOR"
            ? (traveler.dateOfBirth?.toISOString().slice(0, 10) ?? null)
            : null,
        // The saved companion identity has no phone field or reliable account fallback.
        phone: null,
        ...effectiveTravelDocuments({
          user: traveler.userId ? traveler.user : null,
          row: traveler,
        }),
      })),
    ];

    const [hydratedTripRequest] = attachAdminTripRequestRelations(
      [trip],
      user ? { [user.id]: user } : {},
      exp ? { [exp.id]: exp } : {},
      payment
        ? {
            [payment.tripRequestId]: {
              amount: payment.amount,
              currency: payment.currency,
              paidAt: payment.paidAt?.toISOString() ?? null,
              status: payment.status,
            },
          }
        : {},
    );

    const experienceItinerary = exp
      ? {
          title: exp.title,
          itinerary: exp.itinerary,
          inclusions: exp.inclusions,
          exclusions: exp.exclusions,
        }
      : null;

    return NextResponse.json(
      {
        tripRequest: hydratedTripRequest,
        experienceItinerary,
        documents: documents.map(toTripDocumentDTO),
        bookingTravelers,
        commissionFreeze: freeze ? toAdminCommissionFreeze(freeze) : null,
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    console.error("Error fetching admin trip request:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

function parseStatus(status: unknown): TripRequestStatus | null {
  if (typeof status !== "string") return null;
  const normalized = status.toUpperCase();
  if (
    Object.values(TripRequestStatus).includes(normalized as TripRequestStatus)
  ) {
    return normalized as TripRequestStatus;
  }
  return null;
}

export async function PATCH(
  request: NextRequest,
  props: { params: Promise<{ id: string }> },
) {
  const params = await props.params;
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, roles: true },
    });

    if (!user || !hasRoleAccess(user, "admin")) {
      return NextResponse.json(
        { error: "Forbidden - Admin access only" },
        { status: 403 },
      );
    }

    const body = await request.json();
    const nextStatus = parseStatus(body?.status);
    const actualDestination =
      typeof body?.actualDestination === "string"
        ? body.actualDestination.trim()
        : undefined;
    const experienceId =
      typeof body?.experienceId === "string"
        ? body.experienceId.trim()
        : undefined;

    if (
      !nextStatus &&
      actualDestination === undefined &&
      experienceId === undefined
    ) {
      return NextResponse.json(
        {
          error:
            "Nothing to update. Provide status, actualDestination, or experienceId.",
        },
        { status: 400 },
      );
    }

    const data: {
      actualDestination?: string | null;
      completedAt?: Date | null;
      destinationRevealedAt?: Date | null;
      status?: TripRequestStatus;
      experienceId?: string | null;
    } = {};

    if (nextStatus) {
      data.status = nextStatus;
      if (nextStatus === "COMPLETED") {
        data.completedAt = new Date();
      }
      if (nextStatus === "REVEALED") {
        data.destinationRevealedAt = new Date();
      }
    }

    if (actualDestination !== undefined) {
      data.actualDestination = actualDestination || null;
      if (actualDestination && !data.destinationRevealedAt) {
        data.destinationRevealedAt = new Date();
      }
    }

    if (experienceId !== undefined) {
      data.experienceId = experienceId || null;
      if (!experienceId) data.actualDestination = null;
    }

    // When an experience is assigned, the owner-active guard MUST run
    // BEFORE any write — rejecting an inactive-owner experience after the
    // trip request has already been mutated would leave the write in
    // place despite the rejection. This pre-check also derives
    // actualDestination up front so no second lookup is needed after the
    // write. actualDestination is NOT set directly by the admin — only
    // derived here.
    if (experienceId) {
      const assignedExperience = await prisma.experience.findFirst({
        where: { id: experienceId, owner: { isActive: true } },
        select: { destinationCity: true, destinationCountry: true },
      });

      if (!assignedExperience) {
        return NextResponse.json(
          { error: "Experience not found or its owner is inactive." },
          { status: 400 },
        );
      }

      data.actualDestination = `${assignedExperience.destinationCity}, ${assignedExperience.destinationCountry}`;
    }

    const tripRequest = await prisma.tripRequest.update({
      where: { id: params.id },
      data,
    });

    if (nextStatus === "REVEALED") {
      // Awaited and stamped per recipient; a failure is retried by the hourly
      // reveal pass (revealNotifiedAt stays null) and never fails this PATCH.
      try {
        await notifyRevealedTrip(tripRequest.id, new Date());
      } catch (err) {
        console.error("[admin/trip-requests] Reveal notification failed:", err);
      }
    } else if (nextStatus === "CANCELLED") {
      sendTripCancelled(tripRequest.id, tripRequest.userId);
    } else if (nextStatus === "COMPLETED") {
      // Generate and persist reviewToken before sending email (Scenario 1.1, 1.2, 1.3)
      let reviewToken = tripRequest.reviewToken;
      if (!reviewToken) {
        reviewToken = crypto.randomUUID();
        await prisma.tripRequest.update({
          where: { id: params.id },
          data: { reviewToken },
        });
      }
      sendTripCompleted(tripRequest.id, tripRequest.userId, reviewToken);
    }

    const [exp, payment, tripUser] = await Promise.all([
      tripRequest.experienceId
        ? prisma.experience.findUnique({
            select: {
              excuseKey: true,
              id: true,
              level: true,
              title: true,
              type: true,
            },
            where: { id: tripRequest.experienceId },
          })
        : Promise.resolve(null),
      prisma.payment.findUnique({
        select: {
          amount: true,
          currency: true,
          paidAt: true,
          status: true,
          tripRequestId: true,
        },
        where: { tripRequestId: tripRequest.id },
      }),
      prisma.user.findUnique({
        select: {
          email: true,
          id: true,
          locale: true,
          name: true,
        },
        where: { id: tripRequest.userId },
      }),
    ]);

    const [hydratedTripRequest] = attachAdminTripRequestRelations(
      [tripRequest],
      tripUser ? { [tripUser.id]: tripUser } : {},
      exp ? { [exp.id]: exp } : {},
      payment
        ? {
            [payment.tripRequestId]: {
              amount: payment.amount,
              currency: payment.currency,
              paidAt: payment.paidAt?.toISOString() ?? null,
              status: payment.status,
            },
          }
        : {},
    );

    return NextResponse.json({ tripRequest: hydratedTripRequest });
  } catch (error) {
    console.error("Error updating admin trip request:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  props: { params: Promise<{ id: string }> },
) {
  const headers = { "Cache-Control": "private, no-store" };
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401, headers },
      );
    }
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, roles: true },
    });
    if (!user || !hasRoleAccess(user, "admin")) {
      return NextResponse.json(
        { error: "Forbidden - Admin access only" },
        { status: 403, headers },
      );
    }
    const { id } = await props.params;
    const trip = await prisma.tripRequest.findUnique({
      where: { id },
      select: { id: true, userId: true },
    });
    if (!trip)
      return NextResponse.json(
        { error: "not_found" },
        { status: 404, headers },
      );
    await withDocumentCascadeCleanup(
      prisma,
      { kind: "trip", ownerId: trip.userId, tripRequestId: trip.id },
      (tx) => tx.tripRequest.delete({ where: { id: trip.id } }),
    );
    return NextResponse.json({ ok: true }, { headers });
  } catch (error) {
    const conflict =
      error instanceof Error &&
      error.message === "DOCUMENT_LOCK_SCOPE_MISMATCH";
    return NextResponse.json(
      { error: conflict ? "trip_conflict" : "delete_unavailable" },
      { status: conflict ? 409 : 503, headers },
    );
  }
}
