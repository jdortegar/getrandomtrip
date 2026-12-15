import type { ReactNode } from "react";

interface AuthPageShellProps {
  children: ReactNode;
}

/**
 * Centers an auth card in the visible viewport below the 4rem navbar. Uses
 * `svh` because `100vh` on iOS ignores the browser bars and causes empty scroll.
 * `data-fit-viewport` tells SiteChrome's `<main>` to drop its own min height.
 */
export function AuthPageShell({ children }: AuthPageShellProps) {
  return (
    <div
      className="flex min-h-[calc(100svh-4rem)] items-center justify-center bg-gray-50 px-4 py-8"
      data-component="AuthPageShell"
      data-fit-viewport
    >
      {children}
    </div>
  );
}
