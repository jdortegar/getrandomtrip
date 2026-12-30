/**
 * Read-only check: does the develop database hold real people's data?
 *
 * Prints counts and dates only, never names, emails or document numbers.
 * It only connects to the develop host pinned below, and every query runs in
 * its own READ ONLY transaction, so it cannot change anything.
 *
 * Run: npx tsx scripts/check-nonprod-personal-data.ts
 */
import { getDatabaseConnectionString } from "../src/lib/databaseEnvironment";
import { isProductionDeployment } from "../src/lib/deployment";

export const DEVELOP_DATABASE_HOST =
  "ep-weathered-glitter-a4ydytjg-pooler.us-east-1.aws.neon.tech";

type Row = Record<string, unknown>;
export type RunQuery = (sql: string) => Promise<Row[]>;

export type Verdict = "PRODUCTION_DATA" | "REVIEW" | "NO_SIGNS" | "INCOMPLETE";

export interface CheckResult {
  lines: string[];
  verdict: Verdict;
}

export const EMAIL_SOURCES: [table: string, column: string][] = [
  ["users", "email"],
  ["trip_travelers", "email"],
  ["contacts", "email"],
  ["waitlist_entries", "email"],
  ["access_invites", "email"],
  ["xsed_notification_signups", "email"],
  ["campaign_sends", "email"],
  ["destination_assignment_deliveries", "recipientEmail"],
];

const SENSITIVE_COLUMNS: [table: string, column: string][] = [
  ["users", "passportNumber"],
  ["users", "idNumber"],
  ["users", "phone"],
  ["users", "address"],
  ["trip_travelers", "fullName"],
  ["trip_travelers", "idDocument"],
  ["trip_travelers", "dateOfBirth"],
  ["payments", "cardholderName"],
  ["commission_payouts", "reference"],
];

/** Rows here can hold free text or files about a real person. */
const CONTENT_TABLES = [
  "trip_documents",
  "trip_document_drafts",
  "trip_contact_messages",
];

const TEST_DOMAIN =
  "^(.*\\.)?(example\\.(com|net|org)|test|invalid|example|local|localhost)$";

function realEmailSql(table: string, column: string): string {
  const email = `lower("${column}")`;
  // "+tag" aliases of one inbox count as one person.
  return `SELECT count(*)::int AS total,
    count(*) FILTER (WHERE split_part(${email}, '@', 2) !~ '${TEST_DOMAIN}')::int AS real_rows,
    count(DISTINCT regexp_replace(${email}, '\\+[^@]*@', '@'))
      FILTER (WHERE split_part(${email}, '@', 2) !~ '${TEST_DOMAIN}')::int AS people
    FROM "${table}" WHERE "${column}" IS NOT NULL`;
}

export async function checkPersonalData(query: RunQuery): Promise<CheckResult> {
  const lines: string[] = [];
  let failed = false;
  let livePayments = 0;
  let people = 0;
  let sensitive = 0;

  async function first(label: string, sql: string): Promise<Row | null> {
    try {
      return (await query(sql))[0] ?? {};
    } catch (error) {
      failed = true;
      // The SQLSTATE code is enough; a full message could quote data.
      const code = (error as { code?: string }).code ?? "unknown";
      lines.push(`  ${label}: could not check (error ${code})`);
      return null;
    }
  }

  lines.push("Emails outside test domains (rows / distinct people / total):");
  for (const [table, column] of EMAIL_SOURCES) {
    const label = `${table}.${column}`;
    const row = await first(label, realEmailSql(table, column));
    if (!row) continue;
    people += Number(row.people);
    lines.push(`  ${label}: ${row.real_rows} / ${row.people} / ${row.total}`);
  }

  lines.push("Rows with sensitive fields filled in:");
  for (const [table, column] of SENSITIVE_COLUMNS) {
    const label = `${table}.${column}`;
    const row = await first(
      label,
      `SELECT count(*)::int AS n FROM "${table}"
       WHERE nullif(trim("${column}"::text), '') IS NOT NULL AND "${column}"::text NOT IN ('{}', 'null')
         AND "${column}"::text NOT LIKE 'Anonymized%'`,
    );
    if (!row) continue;
    sensitive += Number(row.n);
    lines.push(`  ${label}: ${row.n}`);
  }

  lines.push("Rows that can hold free text or documents:");
  for (const table of CONTENT_TABLES) {
    const row = await first(table, `SELECT count(*)::int AS n FROM "${table}"`);
    if (!row) continue;
    sensitive += Number(row.n);
    lines.push(`  ${table}: ${row.n}`);
  }

  lines.push("Signs of a production copy:");
  const live = await first(
    "live Stripe payments",
    `SELECT count(*)::int AS n FROM "payments"
     WHERE "providerResponse"::text ~ '"livemode": ?true' OR "webhookData"::text ~ '"livemode": ?true'`,
  );
  if (live) {
    livePayments = Number(live.n);
    lines.push(`  live Stripe payments: ${livePayments}`);
  }
  const dates = await first(
    "user creation dates",
    `SELECT to_char(min("createdAt"), 'YYYY-MM-DD') AS oldest,
      to_char(max("createdAt"), 'YYYY-MM-DD') AS newest FROM "users"`,
  );
  if (dates) {
    lines.push(
      `  users created between: ${dates.oldest ?? "none"} and ${dates.newest ?? "none"}`,
    );
  }

  const verdict: Verdict =
    livePayments > 0
      ? "PRODUCTION_DATA"
      : people > 0 || sensitive > 0
        ? "REVIEW"
        : failed
          ? "INCOMPLETE"
          : "NO_SIGNS";
  return { lines, verdict };
}

const VERDICT_TEXT: Record<Verdict, string> = {
  PRODUCTION_DATA:
    "PRODUCTION DATA: live Stripe payments found. Anonymize before giving anyone access.",
  REVIEW:
    "REVIEW: possible personal data. Compare the counts with your own test accounts.",
  NO_SIGNS: "NO SIGNS of real personal data in the fields checked.",
  INCOMPLETE:
    "INCOMPLETE: some checks failed, so this does not show the database is clean.",
};

/** Throws unless the environment points at the pinned develop database. */
export function getDevelopConnectionString(): string {
  if (isProductionDeployment())
    throw new Error("Refusing to run: RT_DEPLOY_ENV is production");
  const connectionString = getDatabaseConnectionString();
  if (
    !connectionString ||
    new URL(connectionString).hostname !== DEVELOP_DATABASE_HOST
  )
    throw new Error("Refusing to run: this is not the develop database");
  return connectionString;
}

async function main(): Promise<void> {
  await import("dotenv/config");
  const connectionString = getDevelopConnectionString();
  const { Client } = await import("pg");
  const client = new Client({ connectionString });
  await client.connect();
  try {
    const { lines, verdict } = await checkPersonalData(async (sql) => {
      await client.query("BEGIN TRANSACTION READ ONLY");
      try {
        return (await client.query(sql)).rows;
      } finally {
        await client.query("ROLLBACK");
      }
    });
    console.log(lines.join("\n"));
    console.log(`\n${VERDICT_TEXT[verdict]}`);
  } finally {
    await client.end();
  }
}

if (process.argv[1]?.endsWith("check-nonprod-personal-data.ts")) {
  main().catch((error: unknown) => {
    // Driver errors can name the user or host; print the message only for ours.
    const message = error instanceof Error ? error.message : "";
    const code = (error as { code?: string }).code;
    console.error(
      code ? `Could not reach the develop database (error ${code})` : message,
    );
    process.exitCode = 1;
  });
}
