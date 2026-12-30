import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TripperPublicProfile } from "@/components/app/tripper-profile/TripperPublicProfile";
import {
  tripperProfileViewFixture,
  tripperProfileEditorialStoriesFixture,
  tripperProfileStoriesFixture,
} from "@/components/app/design-system/fixtures/tripperProfileEditorFixture";
import { GalleryNavbarSolid } from "@/components/app/design-system/GalleryNavbarSolid";
import { hasLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";

interface PublicProfileExamplePageProps {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ variant?: string }>;
}

export async function generateMetadata({ params }: PublicProfileExamplePageProps): Promise<Metadata> {
  const { locale } = await params;
  const robots = { follow: false, index: false };
  if (!hasLocale(locale)) return { robots };
  const { designSystem } = await getDictionary(locale);
  return { description: designSystem.profileEditorCatalog.metaDescription, robots, title: designSystem.profileEditorCatalog.publicMetaTitle };
}

/** Gallery example (noindex): the public Tripper profile rendered from the fictional sample view. */
export default async function PublicProfileExamplePage({ params, searchParams }: PublicProfileExamplePageProps) {
  const { locale } = await params;
  if (!hasLocale(locale)) notFound();
  const { variant } = await searchParams;
  const dict = await getDictionary(locale);
  const view = tripperProfileViewFixture(locale);
  if (variant === "editorial") view.featuredStoryIds = [];

  return (
    <main>
      <GalleryNavbarSolid />
      <TripperPublicProfile
        collectionNumber="014"
        copy={dict.tripperPublicProfile}
        editorialStories={tripperProfileEditorialStoriesFixture(locale)}
        journeyHrefs={{ couple: "#", family: "#", group: "#", honeymoon: "#", paws: "#", solo: "#" }}
        locale={locale}
        stories={tripperProfileStoriesFixture(locale)}
        typeCopy={dict.tripperProfileEditor.travelerTypes.types}
        view={view}
      />
    </main>
  );
}
