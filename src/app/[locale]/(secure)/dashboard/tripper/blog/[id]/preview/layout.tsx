import { staticPageMetadata } from "@/lib/seo/pageMetadata";

// The page below is a client component and can't export metadata itself.
export const generateMetadata = staticPageMetadata("blogPreview");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
