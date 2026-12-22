import TripperProfileApproved, {
  subjects as approvedSubjects,
} from "@/emails/TripperProfileApproved";
import TripperProfileChangesRequested, {
  subjects as changesRequestedSubjects,
} from "@/emails/TripperProfileChangesRequested";
import TripperProfileSubmitted, {
  subject as submittedSubject,
} from "@/emails/TripperProfileSubmitted";
import { getAdminEmails } from "@/lib/email/getAdminRecipients";
import { sendMail } from "@/lib/helpers/sendMail";

interface ProfileOwner {
  email: string;
  locale: string | null;
  name: string;
  tripperSlug: string | null;
}

/** The review step is already saved when an email goes out, so a failure is only logged. */
async function logFailure(what: string, send: () => Promise<unknown>): Promise<void> {
  try {
    await send();
  } catch (error) {
    console.error(`[email] tripper profile ${what}:`, error);
  }
}

export async function sendProfileSubmittedEmail(input: {
  tripperName: string;
  versionId: string;
}): Promise<void> {
  await logFailure("submitted", async () =>
    sendMail({
      content: { react: <TripperProfileSubmitted {...input} /> },
      subject: submittedSubject,
      to: await getAdminEmails(),
    }),
  );
}

export async function sendProfileDecisionEmail(
  owner: ProfileOwner,
  decision: { approve: false; note: string } | { approve: true },
): Promise<void> {
  const locale = owner.locale === "en" ? "en" : "es";
  await logFailure(decision.approve ? "approved" : "changes requested", () =>
    sendMail({
      content: {
        react: decision.approve ? (
          <TripperProfileApproved
            locale={locale}
            slug={owner.tripperSlug}
            tripperName={owner.name}
          />
        ) : (
          <TripperProfileChangesRequested
            locale={locale}
            reviewNote={decision.note}
            tripperName={owner.name}
          />
        ),
      },
      subject: (decision.approve ? approvedSubjects : changesRequestedSubjects)[locale],
      to: owner.email,
    }),
  );
}
