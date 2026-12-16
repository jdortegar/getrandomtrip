import type { CommissionPayoutMethod, CommissionPayoutRole } from "@prisma/client";
import { COMMISSION_ROLE } from "@/lib/constants/COMMISSION_ROLES";

/** What an admin sends to record a payout. Pure: no database, the clock is passed in. */

export const PAYOUT_METHODS: readonly CommissionPayoutMethod[] = ["STRIPE", "MERCURY"];
export const PAYOUT_ROLES: readonly CommissionPayoutRole[] = Object.values(COMMISSION_ROLE);
export const MAX_REFERENCE_LENGTH = 200;

export interface PayoutSelection {
  tripRequestId: string;
  role: CommissionPayoutRole;
}

export interface PayoutRequest {
  /** The payable commissions the admin chose. Deductions are always added by the server. */
  items: PayoutSelection[];
  /** The total the admin saw, in USD cents. The server refuses if it no longer matches. */
  expectedTotalCents: number;
  method: CommissionPayoutMethod;
  reference: string;
  payoutDate: Date;
}

export type ParsedPayoutRequest = { ok: true; value: PayoutRequest } | { ok: false; fields: string[] };

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

/** A real calendar day, at UTC midnight, not later than tomorrow UTC (covers every time zone). */
function parseDay(raw: unknown, now: Date): Date | null {
  if (typeof raw !== "string") return null;
  const match = DAY.exec(raw);
  if (!match) return null;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  if (date.toISOString().slice(0, 10) !== raw) return null;
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return date.getTime() <= todayUtc + 24 * 60 * 60 * 1000 - 1 ? date : null;
}

export function parsePayoutRequest(body: unknown, now: Date = new Date()): ParsedPayoutRequest {
  const input = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const fields: string[] = [];

  const items: PayoutSelection[] = [];
  if (Array.isArray(input.items)) {
    const seen = new Set<string>();
    for (const raw of input.items) {
      const item = raw as { tripRequestId?: unknown; role?: unknown } | null;
      if (
        !item ||
        typeof item.tripRequestId !== "string" ||
        item.tripRequestId === "" ||
        !PAYOUT_ROLES.includes(item.role as CommissionPayoutRole)
      ) {
        fields.push("items");
        break;
      }
      const key = `${item.tripRequestId}:${item.role}`;
      if (seen.has(key)) continue;
      seen.add(key);
      items.push({ tripRequestId: item.tripRequestId, role: item.role as CommissionPayoutRole });
    }
  } else {
    fields.push("items");
  }

  const total = input.expectedTotalCents;
  if (typeof total !== "number" || !Number.isSafeInteger(total)) fields.push("expectedTotalCents");

  if (!PAYOUT_METHODS.includes(input.method as CommissionPayoutMethod)) fields.push("method");

  const reference = typeof input.reference === "string" ? input.reference.trim() : "";
  if (reference === "" || reference.length > MAX_REFERENCE_LENGTH) fields.push("reference");

  const payoutDate = parseDay(input.payoutDate, now);
  if (!payoutDate) fields.push("payoutDate");

  if (fields.length > 0 || !payoutDate) return { ok: false, fields };
  return {
    ok: true,
    value: {
      items,
      expectedTotalCents: total as number,
      method: input.method as CommissionPayoutMethod,
      reference,
      payoutDate,
    },
  };
}
