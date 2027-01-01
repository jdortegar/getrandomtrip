import { getApplicationOrigin } from "@/lib/deployment";
import type { AccessInviteKind } from "@prisma/client";
import AdminNewBooking, {
  subject as adminNewBookingSubject,
} from "@/emails/AdminNewBooking";
import AdminTripContactMessage from "@/emails/AdminTripContactMessage";
import ContactFormSubmission from "@/emails/ContactFormSubmission";
import ReviewApprovedForTripper, {
  subjects as reviewApprovedSubjects,
} from "@/emails/ReviewApprovedForTripper";
import ExperiencePendingTripperReview, {
  subjects as pendingTripperReviewSubjects,
} from "@/emails/ExperiencePendingTripperReview";
import ExperienceCopyApproved, {
  subjects as copyApprovedSubjects,
} from "@/emails/ExperienceCopyApproved";
import ExperienceCopyRejected, {
  subjects as copyRejectedSubjects,
} from "@/emails/ExperienceCopyRejected";
import BookingConfirmed, {
  subjects as bookingConfirmedSubjects,
} from "@/emails/BookingConfirmed";
import DestinationRevealed, {
  subjects as destinationRevealedSubjects,
} from "@/emails/DestinationRevealed";
import ExperienceSubmitted, {
  subjects as experienceSubmittedSubjects,
} from "@/emails/ExperienceSubmitted";
import BlogSubmitted, {
  subjects as blogSubmittedSubjects,
} from "@/emails/BlogSubmitted";
import BlogPendingTripperReview, {
  subjects as blogPendingTripperReviewSubjects,
} from "@/emails/BlogPendingTripperReview";
import BlogCopyApproved, {
  subjects as blogCopyApprovedSubjects,
} from "@/emails/BlogCopyApproved";
import BlogCopyRejected, {
  subjects as blogCopyRejectedSubjects,
} from "@/emails/BlogCopyRejected";
import PaymentFailed, {
  subjects as paymentFailedSubjects,
} from "@/emails/PaymentFailed";
import TripCancelled, {
  subjects as tripCancelledSubjects,
} from "@/emails/TripCancelled";
import TripCompleted, {
  subjects as tripCompletedSubjects,
} from "@/emails/TripCompleted";
import WelcomeEmail, {
  subjects as welcomeEmailSubjects,
} from "@/emails/WelcomeEmail";
import VerifyEmail, {
  subjects as verifyEmailSubjects,
} from "@/emails/VerifyEmail";
import PasswordReset, {
  subjects as passwordResetSubjects,
} from "@/emails/PasswordReset";
import TripperInvite, {
  subjects as tripperInviteSubjects,
  type InviteEmailKind,
} from "@/emails/TripperInvite";
import TravelerInvite, {
  getSubject as getTravelerInviteSubject,
} from "@/emails/TravelerInvite";
import TopUpDue, { getSubject as getTopUpDueSubject } from "@/emails/TopUpDue";
import TravelerReminder, {
  getSubject as getTravelerReminderSubject,
} from "@/emails/TravelerReminder";
import { safeInviteReturnPath } from "@/lib/auth/inviteReturnPath";
import { buildTravelerInviteUrl, getInviteOrigin } from "@/lib/travelers/travelerInviteUrl";
import { loadInviteeMaxTopUp } from "@/lib/payments/invitee-top-up.server";
import { formatPaymentDeadline } from "@/lib/payments/payment-deadline";
import { RETRYABLE_PAYMENT_STATUSES } from "@/lib/helpers/checkout-trip";
import TripStartVouchers, {
  subjects as tripStartVouchersSubjects,
} from "@/emails/TripStartVouchers";
import { getLevelContent } from "@/lib/data/experience-levels";
import { getXsedLevel } from "@/lib/data/xsed-catalog";
import { COMPLIMENTARY_PROVIDER } from "@/lib/payments/complimentary";
import { getAdminEmails } from "@/lib/email/getAdminRecipients";
import type { MailAttachment } from "@/lib/helpers/sendMail";
import { sendMail } from "@/lib/helpers/sendMail";
import { prisma } from "@/lib/prisma";
import { getTripDocumentStore } from "@/lib/storage/tripDocumentStore";
import { getStripe } from "@/lib/stripe";
import React from "react";
import { pickSourceRow } from "@/lib/blog/source-copy";

function resolveLocale(locale: string | null | undefined): "es" | "en" {
  return locale === "en" ? "en" : "es";
}

function blogSourceTitle(
  blog: {
    sourceLocale: string;
    translationRows: Array<{ locale: string; title: string }>;
  } | null,
): string {
  if (!blog) return "";
  return pickSourceRow(blog.sourceLocale, blog.translationRows)?.title ?? "";
}

/** Trip dates are calendar dates stored at UTC midnight: format them in UTC so no server zone shifts the day. */
function formatCalendarDate(
  date: Date,
  locale: "es" | "en" | "es-AR",
): string {
  return date.toLocaleDateString(
    locale === "en" ? "en-US" : "es-AR",
    { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" },
  );
}

export function sendBookingConfirmed(
  tripRequestId: string,
  userId: string,
): void {
  void (async () => {
    try {
      const [user, tripRequest, payment] = await Promise.all([
        prisma.user.findUnique({
          where: { id: userId },
          select: { email: true, name: true, locale: true },
        }),
        prisma.tripRequest.findUnique({
          where: { id: tripRequestId },
          select: { type: true, nights: true, startDate: true },
        }),
        prisma.payment.findUnique({
          where: { tripRequestId },
          select: { stripePaymentIntentId: true },
        }),
      ]);

      if (!user?.email || !tripRequest) return;

      const locale = resolveLocale(user.locale);
      const departureDate = tripRequest.startDate
        ? formatCalendarDate(tripRequest.startDate, locale)
        : undefined;

      let receiptUrl: string | null = null;
      if (payment?.stripePaymentIntentId) {
        try {
          const pi = await getStripe().paymentIntents.retrieve(
            payment.stripePaymentIntentId,
            { expand: ["latest_charge"] },
          );
          const charge = pi.latest_charge;
          if (charge && typeof charge === "object" && "receipt_url" in charge) {
            receiptUrl = (charge as { receipt_url: string | null }).receipt_url;
          }
        } catch (err) {
          console.error("[email] sendBookingConfirmed receiptUrl:", err);
        }
      }

      await sendMail({
        to: user.email,
        subject: bookingConfirmedSubjects[locale],
        content: {
          react: React.createElement(BookingConfirmed, {
            client: user.name ?? "",
            tripRequestId,
            tripType: tripRequest.type,
            nights: tripRequest.nights,
            departureDate,
            receiptUrl,
            locale,
          }),
        },
      });
    } catch (err) {
      console.error("[email] sendBookingConfirmed:", err);
    }
  })();
}

export function sendPaymentFailed(
  tripRequestId: string,
  userId: string,
): void {
  void (async () => {
    try {
      const [user, payment] = await Promise.all([
        prisma.user.findUnique({
          where: { id: userId },
          select: { email: true, name: true, locale: true },
        }),
        prisma.payment.findUnique({
          where: { tripRequestId },
          select: { failureReason: true },
        }),
      ]);

      if (!user?.email) return;

      const locale = resolveLocale(user.locale);

      await sendMail({
        to: user.email,
        subject: paymentFailedSubjects[locale],
        content: {
          react: React.createElement(PaymentFailed, {
            client: user.name ?? "",
            tripRequestId,
            failureReason: payment?.failureReason ?? undefined,
            locale,
          }),
        },
      });
    } catch (err) {
      console.error("[email] sendPaymentFailed:", err);
    }
  })();
}

/**
 * Awaitable reveal email for one recipient (the buyer or a joined companion):
 * resolves "sent" only once the provider accepted it, "skipped" when the
 * recipient has no email address, and rejects on any failure so the caller
 * leaves its delivery stamp null and the next hourly run retries. The email
 * deliberately carries dates and a link, never the destination. The
 * idempotency key keeps a lost stamp write from double-sending.
 */
export async function deliverDestinationRevealedEmail(
  tripRequestId: string,
  recipientUserId: string,
): Promise<"sent" | "skipped"> {
  const [user, tripRequest] = await Promise.all([
    prisma.user.findUnique({
      where: { id: recipientUserId },
      select: { email: true, name: true, locale: true },
    }),
    prisma.tripRequest.findUnique({
      where: { id: tripRequestId },
      select: { actualDestination: true, startDate: true, endDate: true },
    }),
  ]);

  if (!user?.email) return "skipped";
  if (!tripRequest?.actualDestination) {
    throw new Error(`Trip ${tripRequestId} has no revealed destination yet`);
  }

  const locale = resolveLocale(user.locale);
  const fmt = (d: Date | null | undefined) =>
    d ? formatCalendarDate(d, locale) : undefined;

  const delivery = await sendMail({
    to: user.email,
    subject: destinationRevealedSubjects[locale],
    idempotencyKey: `destination-revealed/${tripRequestId}/${recipientUserId}`,
    content: {
      react: React.createElement(DestinationRevealed, {
        client: user.name ?? "",
        destination: tripRequest.actualDestination,
        departureDate: fmt(tripRequest.startDate),
        returnDate: fmt(tripRequest.endDate),
        locale,
        tripId: tripRequestId,
      }),
    },
  });
  if (!delivery?.id) {
    throw new Error("Reveal email provider did not confirm acceptance");
  }
  return "sent";
}

export function sendTripCancelled(
  tripRequestId: string,
  userId: string,
): void {
  void (async () => {
    try {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { email: true, name: true, locale: true },
      });

      if (!user?.email) return;

      const locale = resolveLocale(user.locale);

      await sendMail({
        to: user.email,
        subject: tripCancelledSubjects[locale],
        content: {
          react: React.createElement(TripCancelled, {
            client: user.name ?? "",
            tripRequestId,
            locale,
          }),
        },
      });
    } catch (err) {
      console.error("[email] sendTripCancelled:", err);
    }
  })();
}

export function sendTripCompleted(
  _tripRequestId: string,
  userId: string,
  reviewToken: string,
): void {
  void (async () => {
    try {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { email: true, name: true, locale: true },
      });

      if (!user?.email) return;

      const locale = resolveLocale(user.locale);

      await sendMail({
        to: user.email,
        subject: tripCompletedSubjects[locale],
        content: {
          react: React.createElement(TripCompleted, {
            client: user.name ?? "",
            locale,
            reviewToken,
          }),
        },
      });
    } catch (err) {
      console.error("[email] sendTripCompleted:", err);
    }
  })();
}

export function sendExperienceSubmitted(
  experienceId: string,
  tripperId: string,
): void {
  void (async () => {
    try {
      const [experience, tripper] = await Promise.all([
        prisma.experience.findUnique({
          where: { id: experienceId },
          select: { title: true },
        }),
        prisma.user.findUnique({
          where: { id: tripperId },
          select: { name: true },
        }),
      ]);

      if (!experience?.title) return;

      const to = await getAdminEmails();

      await sendMail({
        to,
        subject: experienceSubmittedSubjects.es,
        content: {
          react: React.createElement(ExperienceSubmitted, {
            tripperName: tripper?.name ?? "",
            experienceTitle: experience.title,
            experienceId,
          }),
        },
      });
    } catch (err) {
      console.error("[email] sendExperienceSubmitted:", err);
    }
  })();
}

export function sendAdminNewBooking(
  tripRequestId: string,
  userId: string,
): void {
  void (async () => {
    try {
      const [user, tripRequest, payment] = await Promise.all([
        prisma.user.findUnique({
          where: { id: userId },
          select: { email: true, name: true },
        }),
        prisma.tripRequest.findUnique({
          where: { id: tripRequestId },
          select: {
            type: true,
            level: true,
            nights: true,
            startDate: true,
            originCity: true,
            originCountry: true,
          },
        }),
        prisma.payment.findUnique({
          where: { tripRequestId },
          select: {
            amount: true,
            currency: true,
            provider: true,
            promoCode: true,
          },
        }),
      ]);

      if (!user?.email || !tripRequest || !payment) return;

      const adminEmails = await getAdminEmails();
      const departureDate = tripRequest.startDate
        ? formatCalendarDate(tripRequest.startDate, "es-AR")
        : undefined;

      await sendMail({
        to: adminEmails,
        subject: adminNewBookingSubject,
        content: {
          react: React.createElement(AdminNewBooking, {
            clientName: user.name ?? "",
            clientEmail: user.email,
            tripRequestId,
            tripType: tripRequest.type,
            // XSED's `level` column holds the traveler's chosen travel mood
            // (couple/family/friends), not a price level — the display name
            // here must come from `type`, not fall through to that raw value.
            level:
              tripRequest.type === "xsed"
                ? getXsedLevel("es").name
                : (getLevelContent(tripRequest.level, tripRequest.type, "es")?.name ??
                  tripRequest.level),
            nights: tripRequest.nights,
            originCity: tripRequest.originCity,
            originCountry: tripRequest.originCountry,
            departureDate,
            amount: payment.amount,
            currency: payment.currency,
            complimentary: payment.provider === COMPLIMENTARY_PROVIDER,
            promoCode: payment.promoCode ?? undefined,
          }),
        },
      });
    } catch (err) {
      console.error("[email] sendAdminNewBooking:", err);
    }
  })();
}

export function sendExperiencePendingTripperReview(
  experienceId: string,
  tripperId: string,
): void {
  void (async () => {
    try {
      const [experience, tripper] = await Promise.all([

        (prisma.experience.findUnique as any)({
          where: { id: experienceId },
          select: { title: true, changedFields: true },
        }) as Promise<{ title: string; changedFields: string[] } | null>,
        prisma.user.findUnique({
          where: { id: tripperId },
          select: { email: true, name: true, locale: true },
        }),
      ]);

      if (!experience?.title || !tripper?.email) return;

      const locale = resolveLocale(tripper.locale);
      const BASE_URL = getApplicationOrigin();
      const reviewUrl = `${BASE_URL}/${locale}/dashboard/tripper/experiences/${experienceId}/review-copy`;

      await sendMail({
        to: tripper.email,
        subject: pendingTripperReviewSubjects[locale],
        content: {
          react: React.createElement(ExperiencePendingTripperReview, {
            tripperName: tripper.name ?? "",
            experienceTitle: experience.title,
            changedFields: experience.changedFields ?? [],
            reviewUrl,
            locale,
          }),
        },
      });
    } catch (err) {
      console.error("[email] sendExperiencePendingTripperReview:", err);
    }
  })();
}

export function sendExperienceCopyApproved(
  experienceId: string,
  tripperId: string,
): void {
  void (async () => {
    try {
      const [experience, tripper] = await Promise.all([
        prisma.experience.findUnique({
          where: { id: experienceId },
          select: { title: true },
        }),
        prisma.user.findUnique({
          where: { id: tripperId },
          select: { name: true },
        }),
      ]);

      if (!experience?.title) return;

      const adminEmails = await getAdminEmails();
      const adminName = process.env.ADMIN_NAME ?? "Admin";

      await sendMail({
        to: adminEmails,
        subject: copyApprovedSubjects.es,
        content: {
          react: React.createElement(ExperienceCopyApproved, {
            adminName,
            experienceTitle: (experience as { title: string }).title,
            tripperName: tripper?.name ?? "",
            locale: "es",
          }),
        },
      });
    } catch (err) {
      console.error("[email] sendExperienceCopyApproved:", err);
    }
  })();
}

export function sendExperienceCopyRejected(
  experienceId: string,
  tripperId: string,
): void {
  void (async () => {
    try {
      const [experience, tripper] = await Promise.all([
        prisma.experience.findUnique({
          where: { id: experienceId },
          select: { title: true },
        }),
        prisma.user.findUnique({
          where: { id: tripperId },
          select: { name: true },
        }),
      ]);

      if (!experience?.title) return;

      const adminEmails = await getAdminEmails();
      const adminName = process.env.ADMIN_NAME ?? "Admin";

      await sendMail({
        to: adminEmails,
        subject: copyRejectedSubjects.es,
        content: {
          react: React.createElement(ExperienceCopyRejected, {
            adminName,
            experienceTitle: (experience as { title: string }).title,
            tripperName: tripper?.name ?? "",
            locale: "es",
          }),
        },
      });
    } catch (err) {
      console.error("[email] sendExperienceCopyRejected:", err);
    }
  })();
}

export function sendBlogSubmitted(blogId: string, tripperId: string): void {
  void (async () => {
    try {
      const [blog, tripper, to] = await Promise.all([
        prisma.blogPost.findUnique({
          where: { id: blogId },
          select: {
            sourceLocale: true,
            translationRows: { select: { locale: true, title: true } },
          },
        }),
        prisma.user.findUnique({
          where: { id: tripperId },
          select: { name: true },
        }),
        getAdminEmails(),
      ]);

      const blogTitle = blogSourceTitle(blog);
      if (!blogTitle) return;

      const result = await sendMail({
        to,
        subject: blogSubmittedSubjects.es,
        content: {
          react: React.createElement(BlogSubmitted, {
            tripperName: tripper?.name ?? "",
            blogTitle,
            blogId,
          }),
        },
      });
      console.log("[email] sendBlogSubmitted: sent to", to, "id:", result?.id);
    } catch (err) {
      console.error("[email] sendBlogSubmitted:", err);
    }
  })();
}

export function sendBlogPendingTripperReview(
  blogId: string,
  tripperId: string,
  changedFields: string[],
): void {
  void (async () => {
    try {
      const [blog, tripper] = await Promise.all([
        prisma.blogPost.findUnique({
          where: { id: blogId },
          select: {
            sourceLocale: true,
            translationRows: { select: { locale: true, title: true } },
          },
        }),
        prisma.user.findUnique({
          where: { id: tripperId },
          select: { email: true, name: true, locale: true },
        }),
      ]);

      const blogTitle = blogSourceTitle(blog);
      if (!blogTitle || !tripper?.email) return;

      const locale = resolveLocale(tripper.locale);
      const BASE_URL = getApplicationOrigin();
      const reviewUrl = `${BASE_URL}/${locale}/dashboard/tripper/blog/${blogId}/review-copy`;

      await sendMail({
        to: tripper.email,
        subject: blogPendingTripperReviewSubjects[locale],
        content: {
          react: React.createElement(BlogPendingTripperReview, {
            tripperName: tripper.name ?? "",
            blogTitle,
            changedFields,
            reviewUrl,
            locale,
          }),
        },
      });
    } catch (err) {
      console.error("[email] sendBlogPendingTripperReview:", err);
    }
  })();
}

export function sendBlogCopyApproved(blogId: string, tripperId: string): void {
  void (async () => {
    try {
      const [blog, tripper] = await Promise.all([
        prisma.blogPost.findUnique({
          where: { id: blogId },
          select: {
            sourceLocale: true,
            translationRows: { select: { locale: true, title: true } },
          },
        }),
        prisma.user.findUnique({
          where: { id: tripperId },
          select: { name: true },
        }),
      ]);

      const blogTitle = blogSourceTitle(blog);
      if (!blogTitle) return;

      const adminEmails = await getAdminEmails();
      const adminName = process.env.ADMIN_NAME ?? "Admin";

      await sendMail({
        to: adminEmails,
        subject: blogCopyApprovedSubjects.es,
        content: {
          react: React.createElement(BlogCopyApproved, {
            adminName,
            blogTitle,
            tripperName: tripper?.name ?? "",
            locale: "es",
          }),
        },
      });
    } catch (err) {
      console.error("[email] sendBlogCopyApproved:", err);
    }
  })();
}

export function sendBlogCopyRejected(blogId: string, tripperId: string): void {
  void (async () => {
    try {
      const [blog, tripper] = await Promise.all([
        prisma.blogPost.findUnique({
          where: { id: blogId },
          select: {
            sourceLocale: true,
            translationRows: { select: { locale: true, title: true } },
          },
        }),
        prisma.user.findUnique({
          where: { id: tripperId },
          select: { name: true },
        }),
      ]);

      const blogTitle = blogSourceTitle(blog);
      if (!blogTitle) return;

      const adminEmails = await getAdminEmails();
      const adminName = process.env.ADMIN_NAME ?? "Admin";

      await sendMail({
        to: adminEmails,
        subject: blogCopyRejectedSubjects.es,
        content: {
          react: React.createElement(BlogCopyRejected, {
            adminName,
            blogTitle,
            tripperName: tripper?.name ?? "",
            locale: "es",
          }),
        },
      });
    } catch (err) {
      console.error("[email] sendBlogCopyRejected:", err);
    }
  })();
}

export function sendReviewApprovedForTripper(
  tripperId: string,
  reviewId: string,
): void {
  void (async () => {
    try {
      const [tripper, review] = await Promise.all([
        prisma.user.findUnique({
          where: { id: tripperId },
          select: { email: true, name: true, locale: true },
        }),
        prisma.review.findUnique({
          where: { id: reviewId },
          select: { rating: true, content: true },
        }),
      ]);

      if (!tripper?.email || !review) return;

      const locale = resolveLocale(tripper.locale);
      const BASE_URL = getApplicationOrigin();
      const dashboardUrl = `${BASE_URL}/${locale}/dashboard/tripper/reviews`;
      const excerpt =
        review.content.length > 200
          ? `${review.content.slice(0, 200)}…`
          : review.content;

      await sendMail({
        to: tripper.email,
        subject: reviewApprovedSubjects[locale],
        content: {
          react: React.createElement(ReviewApprovedForTripper, {
            dashboardUrl,
            excerpt,
            locale,
            rating: review.rating,
            tripperName: tripper.name ?? "",
          }),
        },
      });
    } catch (err) {
      console.error("[email] sendReviewApprovedForTripper:", err);
    }
  })();
}

/**
 * Awaitable verification-email send: provider failures THROW so callers that
 * must report delivery (the resend route) can react. A user without an email
 * resolves silently — there is nothing to send.
 *
 * `returnPath` (optional) is a validated `/{locale}/invite/{token}` path: the
 * verify page sends the companion back there instead of to login. Anything
 * else is dropped.
 */
export async function deliverVerificationEmail(
  userId: string,
  token: string,
  returnPath?: string,
): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { email: true, name: true, locale: true },
  });

  if (!user?.email) return;

  const locale = resolveLocale(user.locale);
  const BASE_URL = getApplicationOrigin();
  const next = safeInviteReturnPath(returnPath);
  const verifyUrl = `${BASE_URL}/${locale}/verify-email?token=${token}${
    next ? `&next=${encodeURIComponent(next)}` : ""
  }`;

  await sendMail({
    to: user.email,
    subject: verifyEmailSubjects[locale],
    content: {
      react: React.createElement(VerifyEmail, {
        name: user.name ?? "",
        verifyUrl,
        locale,
      }),
    },
  });
}

/**
 * Fire-and-forget wrapper around `deliverVerificationEmail`: failures are
 * logged, never thrown.
 */
export function sendVerificationEmail(
  userId: string,
  token: string,
  returnPath?: string,
): void {
  void deliverVerificationEmail(userId, token, returnPath).catch((err) => {
    console.error("[email] sendVerificationEmail:", err);
  });
}

export function sendPasswordResetEmail(userId: string, token: string): void {
  void (async () => {
    try {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { email: true, name: true, locale: true },
      });

      if (!user?.email) return;

      const locale = resolveLocale(user.locale);
      const BASE_URL = getApplicationOrigin();
      const resetUrl = `${BASE_URL}/${locale}/reset-password?token=${token}`;

      await sendMail({
        to: user.email,
        subject: passwordResetSubjects[locale],
        content: {
          react: React.createElement(PasswordReset, {
            name: user.name ?? "",
            resetUrl,
            locale,
          }),
        },
      });
    } catch (err) {
      console.error("[email] sendPasswordResetEmail:", err);
    }
  })();
}

/**
 * Sends an access invite email — either a `TRIPPER` invite (become a
 * Tripper) or a `SITE_ACCESS` invite (waitlist-originated, gets the invitee
 * into the site with no role change). Unlike the other senders here, this
 * one takes email/locale as direct args instead of a `userId` — the invitee
 * frequently has no `User` row yet.
 */
export function sendAccessInviteEmail(
  email: string,
  token: string,
  locale: "es" | "en",
  kind: InviteEmailKind,
): void {
  void (async () => {
    try {
      const BASE_URL = getApplicationOrigin();
      const inviteUrl = `${BASE_URL}/${locale}/tripper-invite?token=${token}`;

      await sendMail({
        to: email,
        subject: tripperInviteSubjects[kind][locale],
        content: {
          react: React.createElement(TripperInvite, {
            inviteUrl,
            locale,
            kind,
          }),
        },
      });
    } catch (err) {
      console.error("[email] sendAccessInviteEmail:", err);
    }
  })();
}

/**
 * Builds and sends the companion-traveler invite email, rejecting when the
 * provider fails (the backfill script needs the per-row outcome). Takes the
 * PLAINTEXT token as a second arg because only its SHA-256 hash is persisted
 * on `TripTraveler` — the caller (whichever code path just rotated the token
 * via `issueTravelerInvite`) is the only place the plaintext is available.
 * The email carries trip dates and type, never the destination.
 */
export async function deliverTravelerInviteEmail(
  travelerId: string,
  plaintextToken: string,
): Promise<void> {
  const traveler = await prisma.tripTraveler.findUnique({
    where: { id: travelerId },
    include: {
      tripRequest: { include: { user: true } },
      paymentShares: { where: { kind: "SHARE" } },
    },
  });

  if (!traveler?.email) return;

  const { tripRequest } = traveler;
  const locale = resolveLocale(tripRequest.user.locale);
  const buyerFirstName = tripRequest.user.name?.split(" ")[0] ?? "";
  const inviteUrl = buildTravelerInviteUrl(locale, plaintextToken);
  // Individually paid trips: the companion pays their own share by the deadline.
  const shareRow = traveler.paymentShares?.[0];
  const formatUsd = (amount: number, currency: string) =>
    `${currency} ${amount.toFixed(Number.isInteger(amount) ? 0 : 2)}`;
  let share: { amount: string; deadline: string; maxTopUp: string | null } | null = null;
  if (tripRequest.paymentMode === "INDIVIDUAL" && shareRow && tripRequest.paymentDeadline) {
    const maxTopUp = await loadInviteeMaxTopUp(tripRequest);
    share = {
      amount: formatUsd(shareRow.amount, shareRow.currency),
      deadline: formatPaymentDeadline(tripRequest.paymentDeadline, locale, tripRequest.departureTimeZone),
      maxTopUp: maxTopUp > 0 ? formatUsd(maxTopUp, shareRow.currency) : null,
    };
  }

  await sendMail({
    to: traveler.email,
    subject: getTravelerInviteSubject(locale, buyerFirstName),
    content: {
      react: React.createElement(TravelerInvite, {
        inviteUrl,
        buyerFirstName,
        locale,
        startDate: tripRequest.startDate,
        endDate: tripRequest.endDate,
        tripType: tripRequest.type,
        share,
      }),
    },
  });
}

/**
 * Fire-and-forget wrapper around `deliverTravelerInviteEmail`: failures are
 * logged, never thrown (`sendMail` itself throws outside production).
 */
export function sendTravelerInviteEmail(
  travelerId: string,
  plaintextToken: string,
): void {
  void deliverTravelerInviteEmail(travelerId, plaintextToken).catch((err) => {
    console.error("[email] sendTravelerInviteEmail:", err);
  });
}

/**
 * Builds and sends the companion-traveler reminder email, rejecting when the
 * provider fails so the cron (`runPass1` in `api/internal/traveler-reminder`)
 * only stamps `reminderSentAt` after the provider accepted it. Same
 * plaintext-token requirement as `deliverTravelerInviteEmail` — the job
 * rotates the token via `issueTravelerInvite` immediately before calling this,
 * since the original plaintext from the first invite is never persisted. The
 * email carries trip dates and type, never the destination.
 */
export async function deliverTravelerReminderEmail(
  travelerId: string,
  plaintextToken: string,
): Promise<void> {
  const traveler = await prisma.tripTraveler.findUnique({
    where: { id: travelerId },
    include: { tripRequest: { include: { user: true } } },
  });

  if (!traveler?.email) return;

  const { tripRequest } = traveler;
  const locale = resolveLocale(tripRequest.user.locale);
  const buyerFirstName = tripRequest.user.name?.split(" ")[0] ?? "";

  await sendMail({
    to: traveler.email,
    subject: getTravelerReminderSubject(locale),
    content: {
      react: React.createElement(TravelerReminder, {
        inviteUrl: buildTravelerInviteUrl(locale, plaintextToken),
        buyerFirstName,
        locale,
        startDate: tripRequest.startDate,
        endDate: tripRequest.endDate,
        tripType: tripRequest.type,
      }),
    },
  });
}

/**
 * DIVERGES from every other send* function in this module on purpose: it is
 * `await`-able and it THROWS. A human is watching the modal for a real result
 * (Resolved Decision #6). Do NOT wrap this in `void (async () => …)()`.
 */
export async function sendAdminTripContactMessage(params: {
  /** Sending admin's own address — used as `replyTo` (Decision #5). */
  adminEmail: string;
  /** Admin-authored plain text, verbatim. */
  body: string;
  subject: string;
  traveler: { email: string; locale: string | null; name: string };
}): Promise<void> {
  const locale = resolveLocale(params.traveler.locale);

  await sendMail({
    to: params.traveler.email,
    subject: params.subject,
    replyTo: params.adminEmail,
    content: {
      react: React.createElement(AdminTripContactMessage, {
        body: params.body,
        locale,
        subject: params.subject,
      }),
    },
  });
}

/**
 * Same await/throw contract as `sendAdminTripContactMessage`: the public
 * contact form route awaits this and reports failure to the visitor, so it
 * must not be fire-and-forgotten.
 */
export async function sendContactFormSubmission(params: {
  attachments?: MailAttachment[];
  email: string;
  interest: string;
  locale?: string | null;
  message: string;
  name: string;
}): Promise<void> {
  const locale = resolveLocale(params.locale);

  await sendMail({
    attachments: params.attachments,
    to: await getAdminEmails(),
    subject: `Contact form - ${params.interest}`,
    replyTo: params.email,
    content: {
      react: React.createElement(ContactFormSubmission, {
        attachmentName: params.attachments?.[0]?.filename,
        email: params.email,
        interest: params.interest,
        locale,
        message: params.message,
        name: params.name,
      }),
    },
  });
}

export function sendWelcomeEmail(userId: string): void {
  void (async () => {
    try {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { email: true, name: true, locale: true },
      });

      if (!user?.email) return;

      const locale = resolveLocale(user.locale);

      await sendMail({
        to: user.email,
        subject: welcomeEmailSubjects[locale],
        content: {
          react: React.createElement(WelcomeEmail, {
            name: user.name ?? "",
            locale,
          }),
        },
      });
    } catch (err) {
      console.error("[email] sendWelcomeEmail:", err);
    }
  })();
}

/**
 * Resend caps the total request payload (rendered email + all attachments,
 * base64-encoded) at 40MB. Budget conservatively against RAW attachment
 * bytes: base64 inflates size by ~33%, and the rendered HTML body adds a
 * little more on top — so cap raw bytes well under the 40MB wire ceiling to
 * leave headroom for that overhead.
 */
const MAX_TOTAL_ATTACHMENT_BYTES = 25 * 1024 * 1024; // 25MB raw

/**
 * Sends the trip-start voucher email: every `TripDocument` row for the trip,
 * attached as-is — there is no fixed "voucher" category, documents are
 * free-labeled by admins (see `prisma/schema.prisma` comment on
 * `TripDocument`).
 *
 * DIVERGES from every other `send*` function in this module on purpose: it
 * is `await`-able and returns `{ sent }` instead of firing-and-forgetting.
 * The caller (`runPass1` in `api/internal/trip-start-voucher-email`) needs
 * that result to decide whether to stamp `voucherEmailSentAt` — Resolved
 * Decision: when a trip has zero documents, skip sending AND skip stamping,
 * so the hourly job keeps retrying and sends automatically the moment
 * documents are uploaded, instead of the trip silently never getting a
 * voucher email.
 *
 * Individual documents that would push the email past the size budget are
 * skipped (not the whole send) — `skippedCount` is surfaced in the email so
 * the traveler knows to check the dashboard for anything left out.
 */
export async function sendTripStartVouchers(
  tripRequestId: string,
  userId: string,
): Promise<{ sent: boolean }> {
  const [user, tripRequest, documents] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { email: true, name: true, locale: true },
    }),
    prisma.tripRequest.findUnique({
      where: { id: tripRequestId },
      select: { startDate: true, endDate: true, nights: true, pax: true, type: true },
    }),
    prisma.tripDocument.findMany({
      where: { tripRequestId },
      select: {
        label: true,
        storageKey: true,
        mimeType: true,
        originalFilename: true,
        sizeBytes: true,
      },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  if (!user?.email || !tripRequest) return { sent: false };

  if (documents.length === 0) {
    console.log(
      `[email] sendTripStartVouchers: trip ${tripRequestId} has no documents yet — skipping (will retry next run)`,
    );
    return { sent: false };
  }

  const locale = resolveLocale(user.locale);
  const store = getTripDocumentStore();

  const attachments: MailAttachment[] = [];
  const attachedDocuments: { label: string; mimeType: string }[] = [];
  let skippedCount = 0;
  let totalBytes = 0;

  for (const doc of documents) {
    if (totalBytes + doc.sizeBytes > MAX_TOTAL_ATTACHMENT_BYTES) {
      skippedCount++;
      console.warn(
        `[email] sendTripStartVouchers: skipping "${doc.originalFilename}" (trip ${tripRequestId}) — would exceed the attachment size budget`,
      );
      continue;
    }

    try {
      const blob = await store.get(doc.storageKey, { type: "blob" });
      if (!blob) {
        skippedCount++;
        continue;
      }

      const buffer = Buffer.from(await blob.arrayBuffer());
      attachments.push({
        filename: doc.originalFilename,
        content: buffer,
        contentType: doc.mimeType,
      });
      attachedDocuments.push({ label: doc.label, mimeType: doc.mimeType });
      totalBytes += doc.sizeBytes;
    } catch (err) {
      skippedCount++;
      console.error(
        `[email] sendTripStartVouchers: failed to fetch "${doc.originalFilename}" (trip ${tripRequestId}):`,
        err,
      );
    }
  }

  await sendMail({
    to: user.email,
    subject: tripStartVouchersSubjects[locale],
    attachments: attachments.length > 0 ? attachments : undefined,
    content: {
      react: React.createElement(TripStartVouchers, {
        client: user.name ?? "",
        documents: attachedDocuments,
        skippedCount,
        startDate: tripRequest.startDate,
        endDate: tripRequest.endDate,
        nights: tripRequest.nights,
        pax: tripRequest.pax,
        tripType: tripRequest.type,
        locale,
        tripId: tripRequestId,
      }),
    },
  });

  return { sent: true };
}

/**
 * Tells one payer their share of the smaller group went up after the
 * deadline. Rejects when the provider fails; see `sendTopUpDueEmail`.
 */
export async function deliverTopUpDueEmail(shareId: string, reminder = false): Promise<void> {
  const share = await prisma.paymentShare.findUnique({
    where: { id: shareId },
    include: { user: true, payment: { include: { tripRequest: true } } },
  });
  if (!share || !share.user?.email) return;
  // A reminder for a share settled since it was selected would be wrong.
  if (reminder && !(RETRYABLE_PAYMENT_STATUSES as readonly string[]).includes(share.status)) return;
  const remainder = share.kind === "ORGANIZER_REMAINDER";
  if (share.kind !== "TOP_UP" && !remainder) return;
  const trip = share.payment.tripRequest;
  // A top-up states its pay-by time; the remainder is due before the reveal.
  if (!remainder && !trip.topUpDeadline) return;
  const locale = resolveLocale(share.user.locale);
  const amount = `${share.currency} ${share.amount.toFixed(Number.isInteger(share.amount) ? 0 : 2)}`;
  await sendMail({
    to: share.user.email,
    subject: getTopUpDueSubject(locale, amount, reminder, remainder),
    content: {
      react: React.createElement(TopUpDue, {
        dashboardUrl: `${getInviteOrigin()}/${locale}/dashboard`,
        locale,
        amount,
        deadline: trip.topUpDeadline
          ? formatPaymentDeadline(trip.topUpDeadline, locale, trip.departureTimeZone)
          : null,
        travelers: trip.pax,
        isOrganizer: share.userId === trip.userId,
        reminder,
        remainder,
      }),
    },
  });
}

/** Fire-and-forget wrapper: failures are logged, never thrown. */
export function sendTopUpDueEmail(shareId: string): void {
  void deliverTopUpDueEmail(shareId).catch((err) => {
    console.error("[email] sendTopUpDueEmail:", err);
  });
}
