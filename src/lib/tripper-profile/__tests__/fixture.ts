import { buildEmptyProfileContent } from "@/lib/tripper-profile/content";
import type { TripperProfileContent } from "@/types/tripperProfile";

export const OWNER_ID = "owner_1";
export const image = (name: string) => `/api/upload/${OWNER_ID}/tripper-profile/${name}.webp`;
export const video = (name: string) => `/api/upload/${OWNER_ID}/tripper-profile-video/${name}.mp4`;

/** A profile with every required field, written in Spanish only. */
export function completeContent(): TripperProfileContent {
  const content = buildEmptyProfileContent("es");
  return {
    ...content,
    affinities: [
      { key: "localTables", kind: "listed" },
      { kind: "custom", label: { en: "", es: "Mirada propia" } },
    ],
    archetype: "flavorExplorer",
    bio: {
      ...content.bio,
      body: { en: "", es: "Vivo en Mendoza y me interesan los lugares que se entienden caminando, conversando y comiendo." },
      title: { en: "", es: "Soy de los que vuelven por otra calle." },
    },
    city: "Mendoza",
    countryCode: "AR",
    cover: { url: image("cover"), x: 55, y: 50 },
    headline: { en: "", es: "Creo en los caminos secundarios." },
    name: "Ana",
    portrait: { url: image("portrait"), x: 0, y: 50 },
    travelTypes: [{ imageUrl: "", isSelected: true, type: "paws" }],
  };
}
