import React from "react";
import TripperInvite, { subjects } from "@/emails/TripperInvite";
import { getApplicationOrigin } from "@/lib/deployment";
import { sendMail } from "@/lib/helpers/sendMail";

/**
 * Sends the Tripper invitation email and REJECTS when delivery fails.
 *
 * `sendAccessInviteEmail` (lib/email) builds the same message but swallows
 * failures, which is right for the admin "invite" button and wrong here: a
 * proposal approval must know whether the invitation went out so the admin can
 * resend it. Same template, subject and link format; the token still comes
 * from `issueAccessInvite`.
 */
export async function deliverTripperInviteEmail(
  email: string,
  token: string,
  locale: "es" | "en",
): Promise<void> {
  const inviteUrl = `${getApplicationOrigin()}/${locale}/tripper-invite?token=${token}`;
  await sendMail({
    to: email,
    subject: subjects.TRIPPER[locale],
    content: {
      react: React.createElement(TripperInvite, {
        inviteUrl,
        locale,
        kind: "TRIPPER",
      }),
    },
  });
}
