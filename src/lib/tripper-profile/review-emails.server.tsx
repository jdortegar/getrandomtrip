import TripperProfileApproved, {
  approvedSubjects,
  updatedSubjects,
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
  userId: string;
}): Promise<void> {
  await logFailure("submitted", async () =>
    sendMail({
      content: { react: <TripperProfileSubmitted {...input} /> },
      subject: submittedSubject,
      to: await getAdminEmails(),
    }),
  );
}

export async function sendProfilePublishedEmail(
  owner: ProfileOwner & { tripperSlug: string | null },
  publication: { isUpdatedByRandomtrip: boolean; note: string | null },
): Promise<void> {
  const locale = owner.locale === "en" ? "en" : "es";
  await logFailure("published", () =>
    sendMail({
      content: {
        react: <TripperProfileApproved {...publication} locale={locale} slug={owner.tripperSlug} tripperName={owner.name} />,
      },
      subject: (publication.isUpdatedByRandomtrip ? updatedSubjects : approvedSubjects)[locale],
      to: owner.email,
    }),
  );
}

export async function sendProfileChangesRequestedEmail(owner: ProfileOwner, note: string): Promise<void> {
  const locale = owner.locale === "en" ? "en" : "es";
  await logFailure("changes requested", () =>
    sendMail({
      content: {
        react: <TripperProfileChangesRequested locale={locale} reviewNote={note} tripperName={owner.name} />,
      },
      subject: changesRequestedSubjects[locale],
      to: owner.email,
    }),
  );
}
