import { isProductionDeployment } from "@/lib/deployment";
import { NextResponse } from "next/server";
import {
  runDeadlinePass,
  runReinvitePass,
  runRemainderPass,
  runTopUpReminderPass,
  type DeadlinePassResult,
  type ReinvitePassResult,
  type RemainderPassResult,
  type TopUpReminderResult,
} from "./passes";
import { runStripeFeePass, type StripeFeePassResult } from "@/lib/payments/stripe-fee.server";

// ─── Auth guard ───────────────────────────────────────────────────────────────

function isAuthorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const auth = request.headers.get("authorization") ?? "";
  return auth === `Bearer ${secret}`;
}

// ─── Handler ──────────────────────────────────────────────────────────────────

/** Hourly: confirms INDIVIDUAL trips past their deadline, re-sends missed invites, reminds top-up payers, and fills pending Stripe fees. */
export async function POST(request: Request) {
  if (!isProductionDeployment()) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  try {
    if (!isAuthorized(request)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const now = new Date();
    const errors: string[] = [];

    let deadline: DeadlinePassResult = { confirmed: 0, skipped: 0, failed: 0 };
    try {
      deadline = await runDeadlinePass(now);
    } catch (err) {
      const msg = `Deadline pass failed: ${err instanceof Error ? err.message : String(err)}`;
      console.error(`[split-deadline] ${msg}`);
      errors.push(msg);
    }

    let reinvite: ReinvitePassResult = { trips: 0 };
    try {
      reinvite = await runReinvitePass(now);
    } catch (err) {
      const msg = `Reinvite pass failed: ${err instanceof Error ? err.message : String(err)}`;
      console.error(`[split-deadline] ${msg}`);
      errors.push(msg);
    }

    let topUpReminder: TopUpReminderResult = { reminded: 0, failed: 0 };
    try {
      topUpReminder = await runTopUpReminderPass(now);
    } catch (err) {
      const msg = `Top-up reminder pass failed: ${err instanceof Error ? err.message : String(err)}`;
      console.error(`[split-deadline] ${msg}`);
      errors.push(msg);
    }

    let remainder: RemainderPassResult = { closed: 0, remainders: 0, failed: 0 };
    try {
      remainder = await runRemainderPass(now);
    } catch (err) {
      const msg = `Remainder pass failed: ${err instanceof Error ? err.message : String(err)}`;
      console.error(`[split-deadline] ${msg}`);
      errors.push(msg);
    }

    // Bookings never wait on the fee: this fills any that Stripe could not report at confirmation.
    let stripeFee: StripeFeePassResult = { checked: 0, failed: 0 };
    try {
      stripeFee = await runStripeFeePass();
    } catch (err) {
      const msg = `Stripe fee pass failed: ${err instanceof Error ? err.message : String(err)}`;
      console.error(`[split-deadline] ${msg}`);
      errors.push(msg);
    }

    console.log(
      `[split-deadline] deadline=${JSON.stringify(deadline)} reinvite=${JSON.stringify(reinvite)} topUpReminder=${JSON.stringify(topUpReminder)} remainder=${JSON.stringify(remainder)} stripeFee=${JSON.stringify(stripeFee)} errors=${errors.length}`,
    );

    return NextResponse.json({ deadline, reinvite, topUpReminder, remainder, stripeFee, errors });
  } catch (err) {
    console.error("[split-deadline] Unhandled error:", err);
    return NextResponse.json(
      { error: String(err instanceof Error ? err.message : err) },
      { status: 500 },
    );
  }
}
