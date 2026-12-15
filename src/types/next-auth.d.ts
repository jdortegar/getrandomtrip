import type { AnalyticsAuthSuccess } from "@/lib/types/AnalyticsAuthSuccess";
import "next-auth";

declare module "next-auth" {
  interface Session {
    analyticsAuthSuccess?: AnalyticsAuthSuccess;
    user: {
      id: string;
      address?: Record<string, string> | null;
      avatarUrlOriginal?: string | null;
      createdAt?: string;
      dislikes?: string[];
      email: string;
      /** Derived from `User.emailVerified` on every session read. */
      emailVerified?: boolean;
      hasSiteAccess?: boolean;
      image?: string | null;
      interests?: string[];
      name: string;
      phone?: string | null;
      locale?: "es" | "en" | null;
      role?: "admin" | "traveler" | "tripper";
      roles?: Array<"admin" | "traveler" | "tripper">;
      travelerType?: string | null;
    };
  }

  interface User {
    analyticsAuthSuccess?: AnalyticsAuthSuccess;
    id: string;
    email: string;
    name: string;
    role?: string;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    analyticsAuthSuccess?: AnalyticsAuthSuccess;
    id: string;
  }
}
