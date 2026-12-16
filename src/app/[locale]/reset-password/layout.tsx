import { DashboardNavbarPrimaryLayout } from "@/components/app/dashboard/DashboardNavbarPrimaryLayout";

/** Solid navbar surface: this page has no hero for the transparent one to overlay. */
export default function ResetPasswordLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <DashboardNavbarPrimaryLayout>{children}</DashboardNavbarPrimaryLayout>
  );
}
