import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import {
  getTripperBySlug,
  getTripperExperiencesByTypeAndLevel,
} from "@/lib/db/tripper-queries";
import { getTripperAvailableTypesAndLevels } from "@/lib/data/tripper-trips";
import { Button } from "@/components/ui/Button";
import { ArrowLeft, MapPin, Star, Users, EyeOff } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { getExcuseTitle, getExcuseImage } from "@/lib/helpers/excuse-helper";
import { getLevelById } from "@/lib/utils/experiencesData";
import { hasLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { interpolateTemplate } from "@/lib/helpers/interpolateTemplate";
import { pathForLocale } from "@/lib/i18n/pathForLocale";
import { JsonLd } from "@/components/seo/JsonLd";
import { buildWebPageSchema, schemaPageName } from "@/lib/seo/schemas";
import { canonicalUrl } from "@/lib/seo/urls";

/** Shared by the metadata and the page within one request. */
const loadTripper = cache(getTripperBySlug);

// Helper function to get duration and activity ranges based on level
function getLevelInfo(level: string | null) {
  const levelData = level ? getLevelById(undefined, level) : undefined;
  if (!levelData) {
    return { duration: "2-3 días", activities: "1-2 actividades" };
  }

  // Duration based on maxNights
  let duration = "";
  if (levelData.maxNights <= 2) {
    duration = "1-2 días";
  } else if (levelData.maxNights <= 3) {
    duration = "2-3 días";
  } else if (levelData.maxNights <= 4) {
    duration = "3-4 días";
  } else if (levelData.maxNights <= 5) {
    duration = "4-5 días";
  } else {
    duration = "5+ días";
  }

  // Activities based on level complexity
  let activities = "";
  if (level === "essenza") {
    activities = "1-2 actividades";
  } else if (level === "modo-explora") {
    activities = "2-3 actividades";
  } else if (level === "explora-plus") {
    activities = "3-4 actividades";
  } else if (level === "bivouac") {
    activities = "4-5 actividades";
  } else if (level === "atelier-getaway") {
    activities = "5+ actividades";
  } else {
    activities = "2-3 actividades";
  }

  return { duration, activities };
}

export async function generateMetadata(props: {
  params: Promise<{ locale?: string; tripper: string }>;
}): Promise<Metadata> {
  const params = await props.params;
  const locale = hasLocale(params.locale) ? params.locale : "es";
  const [result, dict] = await Promise.all([
    loadTripper(params.tripper),
    getDictionary(locale),
  ]);

  if (result.status !== "ok") return { title: "Randomtrip" };

  const { tripper } = result;
  const copy = dict.trippers.profileMeta;
  const vars = { name: tripper.name };
  const title = `${interpolateTemplate(copy.packagesTitle, vars)} | Randomtrip`;
  return {
    title,
    description: interpolateTemplate(copy.packagesDescription, vars),
    openGraph: {
      title,
      description: interpolateTemplate(copy.packagesOpenGraphDescription, vars),
      images: [
        {
          url: tripper.avatarUrl || "/images/fallback-profile.jpg",
          width: 1200,
          height: 630,
        },
      ],
    },
  };
}

export default async function Page(props: {
  params: Promise<{ locale: string; tripper: string }>;
}) {
  const params = await props.params;
  const locale = hasLocale(params.locale) ? params.locale : "es";
  // Guard si viene vacío o 'undefined'
  if (!params?.tripper || params.tripper === "undefined") {
    redirect(pathForLocale(locale, "/experiences/by-type/group"));
  }

  // Fetch from database — three-way discriminated result
  const tripperResult = await loadTripper(params.tripper);

  // status !== "ok" lumps not_found and inactive together — bare 404, no
  // unavailable state on this secondary page (out of behavioral scope).
  if (tripperResult.status !== "ok") return notFound();

  const dbTripper = tripperResult.tripper;

  // Fetch tripper experiences organized by type and level
  const tripperExperiencesByType = await getTripperExperiencesByTypeAndLevel(
    dbTripper.id,
  );

  // Get all experiences for display
  const allExperiences = Object.values(tripperExperiencesByType)
    .flatMap((levelExperiences) => Object.values(levelExperiences))
    .flat();

  // Group experiences by type for better organization
  const experiencesByType = Object.entries(tripperExperiencesByType).map(
    ([type, levelExperiences]) => ({
      type,
      experiences: Object.values(levelExperiences).flat(),
      totalExperiences: Object.values(levelExperiences).flat().length,
    }),
  );

  const dict = await getDictionary(locale);
  const packagesVars = { name: dbTripper.name };
  const tripperPath = `/trippers/${dbTripper.tripperSlug}`;
  const pagePath = `/experiences/by-tripper/${dbTripper.tripperSlug}`;
  const pageName = interpolateTemplate(
    dict.trippers.profileMeta.packagesTitle,
    packagesVars,
  );

  return (
    <main className="min-h-screen bg-ground">
      <JsonLd
        schema={buildWebPageSchema({
          breadcrumbs: [
            { name: schemaPageName(dict.trippers.meta.title), path: "/trippers" },
            { name: dbTripper.name, path: tripperPath },
            { name: pageName, path: pagePath },
          ],
          description: interpolateTemplate(
            dict.trippers.profileMeta.packagesDescription,
            packagesVars,
          ),
          homeLabel: dict.structuredData.breadcrumbHome,
          locale,
          mainEntity: {
            "@type": "Person",
            name: dbTripper.name,
            url: canonicalUrl(locale, tripperPath),
          },
          name: pageName,
          path: pagePath,
          type: "CollectionPage",
        })}
      />
      {/* Header */}
      <div className="bg-white border-b">
        <div className="rt-container px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex items-center gap-4 mb-6">
            <Button variant="ghost" size="sm" asChild>
              <Link href={pathForLocale(locale, "/trippers")}>
                <ArrowLeft className="w-4 h-4 mr-2" />
                Volver a Trippers
              </Link>
            </Button>
          </div>

          {/* Tripper Info */}
          <div className="flex flex-col md:flex-row gap-6 items-start md:items-center">
            <div className="relative">
              <Image
                src={dbTripper.avatarUrl || "/images/fallback-profile.jpg"}
                alt={dbTripper.name}
                width={120}
                height={120}
                sizes="120px"
                className="rounded-full object-cover"
              />
            </div>
            <div className="flex-1">
              <h1 className="text-3xl font-bold text-ink mb-2">
                Paquetes de {dbTripper.name}
              </h1>
              <p className="text-gray-600 text-lg mb-4">
                {dbTripper.bio ||
                  "Experto en crear experiencias de viaje únicas y memorables."}
              </p>
              <div className="flex flex-wrap gap-4 text-sm text-gray-500">
                {dbTripper.location && (
                  <div className="flex items-center gap-1">
                    <MapPin className="w-4 h-4" />
                    {dbTripper.location}
                  </div>
                )}
                <div className="flex items-center gap-1">
                  <Users className="w-4 h-4" />
                  {allExperiences.length} experiencias disponibles
                </div>
                <div className="flex items-center gap-1">
                  <Star className="w-4 h-4" />
                  4.9/5 calificación
                </div>
              </div>
            </div>
            <div className="flex gap-2">
              <Button asChild>
                <Link href={pathForLocale(locale, `/trippers/${dbTripper.tripperSlug}`)}>
                  Ver Perfil
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </div>
      {/* Experiences Content */}
      <div className="rt-container px-4 sm:px-6 lg:px-8 py-8">
        {allExperiences.length === 0 ? (
          <div className="text-center py-12">
            <div className="text-gray-400 text-6xl mb-4">📦</div>
            <h3 className="text-xl font-semibold text-ink mb-2">
              No hay experiencias disponibles
            </h3>
            <p className="text-gray-600 mb-6">
              {dbTripper.name} aún no ha creado experiencias de viaje.
            </p>
            <Button asChild>
              <Link href={pathForLocale(locale, "/trippers")}>Explorar otros Trippers</Link>
            </Button>
          </div>
        ) : (
          <div className="space-y-12">
            {experiencesByType.map(
              ({ type, experiences, totalExperiences }) => (
                <div key={type}>
                  <div className="flex items-center justify-between mb-6">
                    <h2 className="text-2xl font-bold text-ink capitalize">
                      {type.replace(/-/g, " ")} Experiences
                    </h2>
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                      {totalExperiences} experiencias
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {experiences.map((pkg) => {
                      const levelInfo = getLevelInfo(pkg.level);
                      const excuseKey = pkg.excuseKey
                        .find((key) => key.trim())
                        ?.trim();
                      return (
                        <div
                          key={pkg.id}
                          className="bg-white rounded-xl border border-gray-200 overflow-hidden transform transition-all duration-300 hover:scale-105 hover:border-primary group relative"
                        >
                          {/* Mystery overlay */}
                          <div className="absolute inset-0 bg-linear-to-br from-black/20 to-black/40 z-10" />

                          <div className="relative h-56 w-full">
                            <Image
                              src={
                                excuseKey
                                  ? getExcuseImage(excuseKey)
                                  : pkg.heroImage ||
                                    "/images/fallback.jpg"
                              }
                              alt="Paquete sorpresa"
                              fill
                              sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw"
                              className="object-cover"
                            />
                          </div>

                          <div className="p-6 relative z-20">
                            {/* Destination hint */}
                            <div className="mb-4">
                              <div className="flex items-center gap-2 text-gray-600">
                                <MapPin className="w-4 h-4" />
                                <span className="text-sm font-medium">
                                  {pkg.destinationCountry}
                                </span>
                              </div>
                            </div>

                            {/* Excuse as title */}
                            <h3 className="text-xl font-bold text-ink mb-2">
                              {excuseKey
                                ? getExcuseTitle(excuseKey)
                                : "Paquete Sorpresa"}
                            </h3>

                            {/* Mystery description */}
                            <p className="text-gray-600 text-sm mb-4">
                              Una experiencia única te espera. El destino y las
                              actividades se revelarán cuando estés listo para
                              la aventura.
                            </p>

                            {/* Level-based info */}
                            <div className="flex items-center gap-2 mb-4 text-xs text-gray-500">
                              <div className="flex items-center gap-1">
                                <div className="w-2 h-2 bg-primary/60 rounded-full" />
                                <span>Duración: {levelInfo.duration}</span>
                              </div>
                              <div className="flex items-center gap-1">
                                <div className="w-2 h-2 bg-primary/60 rounded-full" />
                                <span>Actividades: {levelInfo.activities}</span>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ),
            )}
          </div>
        )}
      </div>
    </main>
  );
}
