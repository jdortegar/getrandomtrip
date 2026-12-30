/**
 * Replaces real people's data in the develop database with invented data.
 * Run it after every production copy, before anyone else can reach develop.
 *
 * Dry run (default): applies everything in one transaction, prints the row
 * counts and rolls back. `--apply` commits. It only connects to the develop
 * host, and any error or leftover original email rolls everything back.
 *
 * Keeps trips, prices, statuses, relationships and published content.
 * `--keep` accounts keep their email, name, login and public profile, but lose
 * phone, address and travel documents like everyone else.
 *
 * It does not touch uploaded files, which live in Netlify Blobs.
 *
 * Run: npx tsx scripts/anonymize-nonprod-database.ts --keep=me@site.com[,other@site.com] [--apply]
 */
import {
  EMAIL_SOURCES,
  getDevelopConnectionString,
} from "./check-nonprod-personal-data";

/** Owns the brand's experiences and posts; see seed-randomtrip-user.ts. */
const SYSTEM_EMAIL = "randomtrip@getrandomtrip.com";

export type RunSql = (
  sql: string,
  params?: unknown[],
) => Promise<{ rows: Record<string, unknown>[]; count: number }>;

interface Step {
  table: string;
  sql: string;
  /** True when the statement reads the kept emails as $1. */
  usesKeep?: boolean;
}

const KEPT = `lower(u.email) = ANY($1::text[])`;
const hash = (column: string) => `substr(md5(${column}), 1, 12)`;
const ifSet = (column: string, value: string) =>
  `"${column}" = CASE WHEN "${column}" IS NULL THEN NULL ELSE ${value} END`;
const LIVE_PAYMENTS = `SELECT id FROM payments
  WHERE "providerResponse"::text ~ '"livemode": ?true' OR "webhookData"::text ~ '"livemode": ?true'`;

/** Order matters: live payments and tripper slugs are read before being replaced. */
export const STEPS: Step[] = [
  {
    table: "booking_stripe_fees",
    sql: `UPDATE booking_stripe_fees SET "stripePaymentIntentId" = 'anonymized_' || id
      WHERE "snapshotId" IN (SELECT s.id FROM booking_commission_snapshots s
        JOIN payments p ON p."tripRequestId" = s."tripRequestId" WHERE p.id IN (${LIVE_PAYMENTS}))`,
  },
  {
    table: "payment_shares",
    sql: `UPDATE payment_shares SET "failureReason" = NULL,
      "stripePaymentIntentId" = CASE WHEN "paymentId" IN (${LIVE_PAYMENTS}) THEN NULL ELSE "stripePaymentIntentId" END`,
  },
  {
    table: "payments",
    sql: `UPDATE payments SET
      "providerPaymentId" = CASE WHEN live THEN NULL ELSE "providerPaymentId" END,
      "stripePaymentIntentId" = CASE WHEN live THEN NULL ELSE "stripePaymentIntentId" END,
      "providerMerchantOrderId" = NULL, "providerSessionId" = NULL, "cardLast4" = NULL, "cardBrand" = NULL,
      "cardExpiryMonth" = NULL, "cardExpiryYear" = NULL, "cardholderName" = NULL, "failureReason" = NULL,
      "providerResponse" = NULL, "webhookData" = NULL
      FROM (SELECT p.id AS pid, p.id IN (${LIVE_PAYMENTS}) AS live FROM payments p) l WHERE l.pid = payments.id`,
  },
  {
    table: "trip_requests",
    usesKeep: true,
    sql: `UPDATE trip_requests SET "from" = 'tripper-' || ${hash("u.id")}
      FROM users u WHERE u."tripperSlug" = trip_requests."from" AND NOT ${KEPT}`,
  },
  {
    table: "trip_requests",
    sql: `UPDATE trip_requests SET "customerFeedback" = NULL, "tripPhotos" = NULL, "reviewToken" = NULL`,
  },
  {
    table: "trip_travelers",
    sql: `UPDATE trip_travelers SET
      ${ifSet("fullName", `'Anonymized traveler ' || ${hash("id")}`)},
      ${ifSet("email", `'traveler-' || ${hash("id")} || '@example.test'`)},
      ${ifSet("idDocument", `'Anonymized-' || ${hash("id")}`)},
      ${ifSet("dateOfBirth", `'2015-01-01'::timestamp`)},
      "inviteTokenHash" = NULL, "inviteTokenExpiresAt" = NULL`,
  },
  {
    table: "tripper_profiles",
    usesKeep: true,
    sql: `DELETE FROM tripper_profiles USING users u WHERE u.id = "userId" AND NOT ${KEPT}`,
  },
  {
    table: "users",
    usesKeep: true,
    sql: `UPDATE users u SET
      email = 'user-' || ${hash("id")} || '@example.test', name = 'Anonymized user ' || ${hash("id")},
      password = NULL, "avatarUrl" = NULL, "avatarUrlOriginal" = NULL, "heroImage" = NULL, "heroImageOriginal" = NULL,
      "tripperSlug" = CASE WHEN "tripperSlug" IS NULL THEN NULL ELSE 'tripper-' || ${hash("id")} END,
      nickname = NULL, bio = NULL, location = NULL, motto = NULL, specialization = NULL, "socialLinks" = '[]'
      WHERE NOT ${KEPT}`,
  },
  {
    table: "users",
    sql: `UPDATE users SET phone = NULL, address = NULL, "idNumber" = NULL, "idCountry" = NULL, "idExpiry" = NULL,
      "passportNumber" = NULL, "passportCountry" = NULL, "passportExpiry" = NULL,
      "approvedVisas" = '{}', nationalities = '{}'`,
  },
  {
    table: "contacts",
    sql: `UPDATE contacts SET email = 'contact-' || ${hash("id")} || '@example.test', name = NULL`,
  },
  {
    table: "waitlist_entries",
    sql: `UPDATE waitlist_entries SET email = 'waitlist-' || ${hash("id")} || '@example.test', name = NULL, "lastName" = NULL`,
  },
  {
    table: "xsed_notification_signups",
    sql: `UPDATE xsed_notification_signups SET email = 'xsed-' || ${hash("id")} || '@example.test'`,
  },
  {
    table: "campaign_sends",
    sql: `UPDATE campaign_sends SET email = 'contact-' || ${hash(`"contactId"`)} || '@example.test',
      "resendMessageId" = NULL, error = NULL`,
  },
  {
    table: "email_events",
    sql: `UPDATE email_events SET metadata = NULL, "providerEventId" = NULL`,
  },
  {
    table: "reviews",
    sql: `UPDATE reviews SET title = NULL, content = 'Anonymized review'`,
  },
  {
    table: "booking_commission_snapshots",
    sql: `UPDATE booking_commission_snapshots s SET
      ${["landing", "linked", "referrer"]
        .map(
          (
            role,
          ) => `"${role}TripperName" = CASE WHEN s."${role}TripperName" IS NULL THEN NULL
          ELSE coalesce((SELECT name FROM users WHERE id = s."${role}TripperId"), 'Anonymized tripper') END,
        "${role}TripperSlug" = (SELECT "tripperSlug" FROM users WHERE id = s."${role}TripperId")`,
        )
        .join(", ")},
      ${ifSet("manualSetByName", `'Anonymized admin'`)}`,
  },
  {
    table: "booking_costs",
    sql: `UPDATE booking_costs SET "internalNotes" = NULL, ${ifSet("finalizedByName", `'Anonymized admin'`)}`,
  },
  {
    table: "commission_payouts",
    sql: `UPDATE commission_payouts SET reference = 'Anonymized-' || ${hash("id")},
      ${ifSet("tripperName", `'Anonymized tripper'`)}, ${ifSet("recordedByName", `'Anonymized admin'`)}`,
  },
  {
    table: "experiences",
    sql: `UPDATE experiences SET "adminNotes" = NULL, "supplierNotes" = NULL, "reviewNote" = NULL, "tripperNote" = NULL`,
  },
  {
    table: "blog_posts",
    sql: `UPDATE blog_posts SET "reviewNote" = NULL, "tripperNote" = NULL`,
  },
  ...[
    "trip_document_drafts",
    "trip_documents",
    "trip_contact_messages",
    "destination_assignment_deliveries",
    "sale_notification_deliveries",
    "notifications",
    "verification_tokens",
    "access_invites",
  ].map((table) => ({ table, sql: `DELETE FROM ${table}` })),
];

/**
 * Tables reviewed and left alone: catalog, settings, ids, or company content.
 * The test fails when the schema gains a table that is in neither list.
 */
export const REVIEWED_WITHOUT_PERSONAL_DATA = [
  "avoid_city_suggestions",
  "blog_post_slug_history",
  "blog_post_translations",
  "campaign_segments",
  "campaigns",
  "commission_payout_items",
  "contact_segments",
  "destination_assignment_notices",
  "experience_likes",
  "segments",
  "site_settings",
  "social_approvals",
  "social_revision_jobs",
  "social_sources",
  "trip_document_cleanup_jobs",
  "tripper_profile_versions", // deleted with tripper_profiles
  "tripper_proposals",
];

/** Text, JSON and list columns that still contain one of the emails. */
async function findLeftovers(run: RunSql, emails: string[]): Promise<string[]> {
  if (emails.length === 0) return [];
  const { rows: columns } = await run(
    `SELECT c.table_name AS t, c.column_name AS c FROM information_schema.columns c
     JOIN information_schema.tables b ON b.table_schema = c.table_schema AND b.table_name = c.table_name
     WHERE c.table_schema = 'public' AND b.table_type = 'BASE TABLE'
       AND c.data_type IN ('text', 'character varying', 'json', 'jsonb', 'ARRAY')`,
  );
  const found: string[] = [];
  for (const { t, c } of columns) {
    const { rows } = await run(
      `SELECT count(*)::int AS n FROM "${t}" x
       WHERE EXISTS (SELECT 1 FROM unnest($1::text[]) e WHERE strpos(lower(x."${c}"::text), e) > 0)`,
      [emails],
    );
    if (Number(rows[0]?.n) > 0) found.push(`${t}.${c}: ${rows[0]?.n}`);
  }
  return found;
}

/** Must run inside a transaction. Throws, so the caller rolls back, if unsafe. */
export async function anonymize(
  run: RunSql,
  keepEmails: string[],
): Promise<string[]> {
  const keep = keepEmails.map((email) => email.trim().toLowerCase());
  const { rows: kept } = await run(
    `SELECT lower(email) AS email FROM users WHERE lower(email) = ANY($1::text[])`,
    [keep],
  );
  const missing = keep.filter((email) => !kept.some((r) => r.email === email));
  if (keep.length === 0 || missing.length > 0)
    throw new Error(
      `--keep needs existing accounts (${missing.length} of ${keep.length} not found)`,
    );
  const protectedEmails = [...keep, SYSTEM_EMAIL];

  const originals = new Set<string>();
  for (const [table, column] of EMAIL_SOURCES) {
    const { rows } = await run(
      `SELECT DISTINCT lower("${column}") AS email FROM "${table}" WHERE "${column}" LIKE '%@%'`,
    );
    for (const { email } of rows) {
      const value = String(email);
      if (!protectedEmails.includes(value) && !value.endsWith("@example.test"))
        originals.add(value);
    }
  }

  const lines: string[] = [];
  for (const step of STEPS) {
    const { count } = await run(
      step.sql,
      step.usesKeep ? [protectedEmails] : undefined,
    );
    const verb = step.sql.startsWith("DELETE") ? "deleted" : "updated";
    lines.push(`  ${step.table}: ${count} ${verb}`);
  }

  const leftovers = await findLeftovers(run, [...originals]);
  if (leftovers.length > 0)
    throw new Error(
      `Original emails are still in: ${leftovers.join(", ")} (rows). Nothing was saved.`,
    );
  lines.push(`  original emails searched for: ${originals.size}, left: 0`);
  return lines;
}

export function parseArgs(args: string[]): { apply: boolean; keep: string[] } {
  const unknown = args.filter(
    (a) => a !== "--apply" && !a.startsWith("--keep="),
  );
  if (unknown.length > 0)
    throw new Error("Unknown option. Use --keep= and --apply");
  const keep = args
    .filter((a) => a.startsWith("--keep="))
    .flatMap((a) => a.slice("--keep=".length).split(","))
    .filter(Boolean);
  return { apply: args.includes("--apply"), keep };
}

async function main(): Promise<void> {
  const { apply, keep } = parseArgs(process.argv.slice(2));
  await import("dotenv/config");
  const connectionString = getDevelopConnectionString();
  const { Client } = await import("pg");
  const client = new Client({ connectionString });
  await client.connect();
  let committed = false;
  try {
    await client.query("BEGIN");
    const lines = await anonymize(async (sql, params) => {
      const result = await client.query(sql, params);
      return { rows: result.rows, count: result.rowCount ?? 0 };
    }, keep);
    if (apply) {
      await client.query("COMMIT");
      committed = true;
    }
    console.log(lines.join("\n"));
    console.log(
      apply
        ? "\nAPPLIED: the develop database is anonymized."
        : "\nDRY RUN: nothing was saved. Add --apply to save it.",
    );
  } finally {
    if (!committed) await client.query("ROLLBACK").catch(() => undefined);
    await client.end();
  }
}

if (process.argv[1]?.endsWith("anonymize-nonprod-database.ts")) {
  main().catch((error: unknown) => {
    // Database errors can quote row values, so print only their code and table.
    const { code, table } = error as { code?: string; table?: string };
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error(
      code
        ? `Failed, nothing was saved (error ${code}, ${table ?? "no table"})`
        : message,
    );
    process.exitCode = 1;
  });
}
