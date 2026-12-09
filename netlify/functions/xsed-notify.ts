import { isProductionDeployment } from "../../src/lib/deployment";
import type { Config } from "@netlify/functions";

// Emails every subscriber at 17:50 on Sunday in their own timezone, 10
// minutes before the 18:00 drop (the copy promises "10 minutes before").
// Across UTC+14 to UTC-11 that runs from Sunday 03:50 to Monday 04:50 UTC.
// Every real UTC offset is a multiple of 15 minutes, so each zone's 17:50
// falls on UTC minute :05, :20, :35 or :50 — exactly one of these runs lands
// in each zone's 17:50–17:59. Runs where no zone is due return before
// touching the database (Neon compute), and anyone emailed in the last 72
// hours is skipped.
export const config: Config = {
  schedule: "5,20,35,50 * * * 0,1",
};

export default async function handler(): Promise<Response> {
  if (!isProductionDeployment()) return new Response(null, { status: 204 });
  const siteUrl = process.env.URL ?? process.env.NEXT_PUBLIC_SITE_URL;
  const secret = process.env.CRON_SECRET;

  if (!siteUrl || !secret) {
    console.error("[xsed-notify] Missing URL or CRON_SECRET env vars");
    return new Response("misconfigured", { status: 500 });
  }

  const res = await fetch(`${siteUrl}/api/internal/xsed/notify`, {
    method: "POST",
    headers: { Authorization: `Bearer ${secret}` },
  });

  const body = await res.text();
  console.log(`[xsed-notify] status=${res.status} body=${body}`);

  return new Response(body, { status: res.status });
}
