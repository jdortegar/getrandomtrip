import { TRIPPER_PROFILE_AFFINITY_EXAMPLES } from "@/lib/constants/TRIPPER_PROFILE_AFFINITY_EXAMPLES";
import { TRIPPER_PROFILE_AFFINITIES } from "@/lib/helpers/tripperProfileEditor";
import type { Locale } from "@/lib/i18n/config";
import type { TripperProfileAffinity } from "@/types/tripper";
import type { TripperProfileArchetype } from "@/types/tripperProfile";

/** How many archetypes the Tripper chooses from. */
const ARCHETYPE_OPTIONS = 3;
const MAX_SUGGESTED_AFFINITIES = 6;
/** Below this, a text shares too little with an affinity's examples to suggest it. */
const AFFINITY_MIN_SCORE = 1.85;

/** Lowercase and without accents, so "Fotografía" and "fotografia" match. */
export function normalizeWords(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}

const ARCHETYPE_THEMES: { archetypes: TripperProfileArchetype[]; words: Record<Locale, RegExp> }[] = [
  {
    archetypes: ["visualChronicler", "imageStoryteller", "creativeObserver"],
    words: { en: /photograph|camera|film|portrait/g, es: /fotograf|camara|filmar|retrato/g },
  },
  {
    archetypes: ["flavorExplorer", "foodChronicler", "tableTraveler"],
    words: { en: /gastronom|cook|market|\btables?\b|\bfood/g, es: /gastronom|cocin|mercado|mesa|comida/g },
  },
  {
    archetypes: ["natureExplorer", "trailWalker", "wildlifeObserver"],
    words: { en: /\btrail|mountain|forest|\bnature|wildlife/g, es: /sender|montana|bosque|naturaleza|fauna/g },
  },
  {
    archetypes: ["culturalExplorer", "urbanChronicler", "storyDiscoverer"],
    words: { en: /histor|museum|\barts?\b|architecture/g, es: /historia|museo|\barte\b|arquitectura/g },
  },
  {
    archetypes: ["independentAdventurer", "intrepidExplorer", "peakHunter"],
    words: { en: /adventur|climb|adrenaline|\btrek/g, es: /aventura|escalada|adrenalina|travesia/g },
  },
];
const GENERAL_ARCHETYPES: TripperProfileArchetype[] = ["curiousTraveler", "pathExplorer", "momentCollector"];

/**
 * Three archetypes for a bio, from the themes it mentions most; none without a
 * bio. The one already chosen always stays among them, so editing the bio
 * never hides or changes the Tripper's choice.
 */
export function suggestArchetypes(
  bio: string,
  locale: Locale,
  chosen: TripperProfileArchetype | null = null,
): TripperProfileArchetype[] {
  const text = normalizeWords(bio);
  if (!text) return chosen ? [chosen] : [];

  const ranked = ARCHETYPE_THEMES.map(({ archetypes, words }) => ({
    archetypes,
    score: text.match(words[locale])?.length ?? 0,
  }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .map(({ archetypes }) => archetypes);
  // The best one of each theme first, then the rest of them.
  const options = [
    ...new Set([...ranked.map((list) => list[0]!), ...ranked.flat(), ...GENERAL_ARCHETYPES]),
  ].slice(0, ARCHETYPE_OPTIONS);
  if (!chosen || options.includes(chosen)) return options;
  return [chosen, ...options].slice(0, ARCHETYPE_OPTIONS);
}

const STOP_WORDS: Record<Locale, Set<string>> = {
  en: new Set(
    "about and another are for from has have into live long like love meeting other place places popular several small taking that the there they this those time travel traveling trip trips very visiting was way when where who with without you your".split(" "),
  ),
  es: new Set(
    "aca ahi algo cada como con cuando donde dos desde entre esa eso este esta hacer hasta lugar lugares los las mas muy para por que quien quienes sin sobre soy sus tengo todo una uno van ver viajar viaje viajes viajando vivo".split(" "),
  ),
};

/** Word beginnings, so "bodega" and "bodegas" count as the same. */
function termsOf(value: string, locale: Locale): Set<string> {
  const words = normalizeWords(value).match(/[a-z]{3,}/g) ?? [];
  return new Set(words.filter((word) => !STOP_WORDS[locale].has(word)).map((word) => word.slice(0, 5)));
}

function buildModel(locale: Locale) {
  const examples = TRIPPER_PROFILE_AFFINITIES.flatMap((affinity) =>
    TRIPPER_PROFILE_AFFINITY_EXAMPLES[affinity][locale].map((phrase) => ({
      affinity,
      terms: termsOf(phrase, locale),
    })),
  );
  const uses = new Map<string, number>();
  for (const { terms } of examples) {
    for (const term of terms) uses.set(term, (uses.get(term) ?? 0) + 1);
  }
  // A word used by few examples says more about the text.
  const weightOf = (term: string) => 1 + Math.log(examples.length / (1 + (uses.get(term) ?? 0)));
  return { examples, weightOf };
}
const MODELS = { en: buildModel("en"), es: buildModel("es") } satisfies Record<Locale, unknown>;

/** Up to six affinities a text talks about, the closest first. */
export function suggestAffinities(text: string, locale: Locale): TripperProfileAffinity[] {
  const terms = termsOf(text, locale);
  const { examples, weightOf } = MODELS[locale];
  const scores = new Map<TripperProfileAffinity, number>();
  for (const { affinity, terms: example } of examples) {
    const shared = [...example].filter((term) => terms.has(term));
    const score = shared.reduce((sum, term) => sum + weightOf(term), 0) / Math.sqrt(example.size);
    if (score >= AFFINITY_MIN_SCORE) scores.set(affinity, Math.max(score, scores.get(affinity) ?? 0));
  }
  return [...scores]
    .sort((a, b) => b[1] - a[1])
    .slice(0, MAX_SUGGESTED_AFFINITIES)
    .map(([affinity]) => affinity);
}
