import type { ReactNode } from "react";
import { AuthPageShell } from "@/components/auth/AuthPageShell";

/** The white card every state of the invitation page sits in. */
export function InviteCardShell({ children }: { children: ReactNode }) {
  return (
    <AuthPageShell>
      <div className="w-full max-w-lg rounded-2xl border border-gray-200 bg-white px-8 py-14 text-center shadow-sm sm:px-12">
        {children}
      </div>
    </AuthPageShell>
  );
}
