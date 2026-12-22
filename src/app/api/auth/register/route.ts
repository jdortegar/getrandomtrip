import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { isValidPassword } from "@/lib/validation/password";
import { isValidEmail } from "@/lib/validation/email";
import { issueVerificationToken } from "@/lib/auth/verificationTokens";
import {
  peekAccessInvite,
  consumeAccessInvite,
} from "@/lib/auth/accessInviteTokens";
import { sendVerificationEmail } from "@/lib/email";
import { safeInviteReturnPath } from "@/lib/auth/inviteReturnPath";
import {
  resolveSignupReferrerId,
  stampReferral,
} from "@/lib/tripper/attribution-server";
import { ensureTripperSlug } from "@/lib/tripper/ensure-slug.server";
import type { UserRole } from "@prisma/client";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      name,
      email,
      password,
      inviteToken,
      referredByTripperSlug,
      inviteReturnPath,
    } = body;

    // Validate input. These are stable codes, not display text — clients
    // map them to localized copy (see registerErrorMessage).
    if (!name || !email || !password) {
      return NextResponse.json(
        { error: "MISSING_FIELDS" },
        { status: 400 },
      );
    }

    if (!isValidEmail(email)) {
      return NextResponse.json(
        { error: "INVALID_EMAIL" },
        { status: 400 },
      );
    }

    if (!isValidPassword(password)) {
      return NextResponse.json(
        { error: "WEAK_PASSWORD" },
        { status: 400 },
      );
    }

    // Check if user already exists
    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      return NextResponse.json(
        { error: "USER_EXISTS" },
        { status: 400 },
      );
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Optional invite carried through registration: peek (never consume)
    // BEFORE create so the token stays alive until account creation succeeds.
    // Only grant when the invite email matches the registering email exactly.
    // grantAccess covers both kinds (site access only); grantTripper is the
    // TRIPPER-kind subset that additionally elevates the role.
    let roles: UserRole[] | undefined;
    let grantAccess = false;
    let grantTripper = false;
    if (inviteToken && typeof inviteToken === "string") {
      const peek = await peekAccessInvite(inviteToken);
      grantAccess = peek.ok && peek.email === email;
      grantTripper = grantAccess && peek.ok && peek.kind === "TRIPPER";
      roles = grantTripper ? ["TRAVELER", "TRIPPER"] : ["TRAVELER"];
    }

    // Create user (emailVerified stays null until the verification link is consumed)
    const user = await prisma.user.create({
      data: {
        name,
        email,
        password: hashedPassword,
        travelerType: null,
        interests: [],
        dislikes: [],
        ...(roles ? { roles } : {}),
        ...(grantAccess ? { siteAccessGrantedAt: new Date() } : {}),
      },
      select: {
        id: true,
        name: true,
        email: true,
        createdAt: true,
      },
    });
    console.log("User created successfully:", user.id);

    if (grantTripper) await ensureTripperSlug(user.id);

    if (grantAccess) {
      await consumeAccessInvite(inviteToken);
      await prisma.waitlistEntry.deleteMany({ where: { email } });
    }

    // Referral capture at signup. Precedence: the picker's explicit choice
    // (a slug, or `null` = "None", which never falls back), then the visitor's
    // first-Tripper cookie. `referredByTripperSlug` comes straight off the
    // untyped JSON body: anything other than `null` or a string (absent,
    // number, object) is treated as "no choice made" and must never reach a
    // Prisma filter. A slug that does not resolve to an ACTIVE tripper is
    // silently dropped: the account is still created, just unattributed.
    const choice: string | null | undefined =
      referredByTripperSlug === null ||
      typeof referredByTripperSlug === "string"
        ? referredByTripperSlug
        : undefined;
    const referrerId = await resolveSignupReferrerId(choice);
    await stampReferral(user.id, referrerId);

    const token = await issueVerificationToken(user.id, "EMAIL_VERIFY");
    // A companion registering from `/[locale]/invite/[token]` comes back there
    // after verifying; only a strictly validated same-origin path is used.
    const returnPath = safeInviteReturnPath(inviteReturnPath);
    if (returnPath) sendVerificationEmail(user.id, token, returnPath);
    else sendVerificationEmail(user.id, token); // fire-and-forget

    return NextResponse.json(
      {
        message: "User created successfully",
        user,
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("Registration error:", error);
    return NextResponse.json(
      { error: "INTERNAL_ERROR" },
      { status: 500 },
    );
  }
}
