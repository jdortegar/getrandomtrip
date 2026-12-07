import { dashboardLayoutMetadata } from "@/lib/dashboard/pageMetadata";

// Client page below can't export metadata — this layout gives it a distinct title.
export const generateMetadata = dashboardLayoutMetadata("/dashboard/traveler/trips/x");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
