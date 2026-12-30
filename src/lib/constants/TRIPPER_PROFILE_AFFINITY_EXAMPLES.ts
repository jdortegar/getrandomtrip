import type { Locale } from "@/lib/i18n/config";
import type { TripperProfileAffinity } from "@/types/tripper";

/** Phrases that talk about each affinity. A text that shares words with them gets it suggested. */
export const TRIPPER_PROFILE_AFFINITY_EXAMPLES: Record<
  TripperProfileAffinity,
  Record<Locale, string[]>
> = {
  backRoads: {
    en: ["back roads and alternative routes", "leaving the itinerary to take another street", "off the usual route", "hidden corners away from the tourist circuit"],
    es: ["caminos secundarios y rutas alternativas", "desviarse del itinerario y tomar otra calle", "salir de la ruta habitual", "rincones escondidos fuera del circuito turístico"],
  },
  cityLife: {
    en: ["neighborhoods and city streets", "wandering the urban center", "corner cafes and squares", "nightlife and public transport"],
    es: ["barrios y calles de la ciudad", "recorrer el centro urbano", "cafés de barrio y plazas", "vida nocturna y transporte público"],
  },
  designCulture: {
    en: ["design architecture and heritage", "visiting museums and art galleries", "discovering crafts in workshops", "looking at buildings and architectural styles"],
    es: ["diseño arquitectura y patrimonio", "visitar museos y galerías de arte", "descubrir artesanías en talleres", "mirar edificios y estilos arquitectónicos"],
  },
  hikesTrails: {
    en: ["walking marked trails", "long walks and strolls on foot", "exploring places by walking", "hiking and treks on foot"],
    es: ["caminar por senderos señalizados", "paseos a pie y caminatas largas", "explorar lugares caminando", "senderismo y travesías a pie"],
  },
  historyTradition: {
    en: ["history and traditions of small towns", "visiting ruins and archaeological sites", "customs from generation to generation", "memory of a place"],
    es: ["historia y tradiciones de los pueblos", "visitar ruinas y sitios arqueológicos", "costumbres de generación en generación", "memoria de un lugar"],
  },
  localEncounters: {
    en: ["chatting with local people", "meeting neighbors and hosts", "sharing anecdotes with local communities", "listening to stories from those who live there"],
    es: ["conversar con gente del lugar", "conocer vecinos y anfitriones", "compartir anécdotas con comunidades locales", "escuchar historias de quienes viven ahí"],
  },
  localTables: {
    en: ["long meals and home cooking", "gastronomy and farmers markets", "traditional food in family restaurants", "discovering regional flavors at fairs", "sitting at the table with a traditional dish"],
    es: ["sobremesas y cocina casera", "gastronomía y mercados de productores", "comida típica en restaurantes familiares", "descubrir sabores regionales en ferias", "sentarse a la mesa con un plato tradicional"],
  },
  musicFestivals: {
    en: ["live music and concerts", "going to festivals and gigs", "dancing to popular rhythms", "listening to bands and musicians"],
    es: ["música en vivo y conciertos", "ir a festivales y recitales", "bailar con ritmos populares", "escuchar bandas y músicos"],
  },
  natureMountains: {
    en: ["mountains and ranges", "native forests and nature reserves", "watching wildlife and flora", "looking at landscapes from snowy peaks"],
    es: ["montañas y cordilleras", "bosques nativos y reservas naturales", "observar flora y fauna silvestre", "mirar paisajes desde cumbres nevadas"],
  },
  outdoorAdventure: {
    en: ["kayaking and rafting on rivers", "climbing and adventure trekking", "camping and mountain biking", "rowing on lakes and sleeping in a tent"],
    es: ["kayak y rafting en ríos", "escalada y trekking de aventura", "camping y bicicleta de montaña", "remar en lagos y dormir en carpa"],
  },
  responsibleTravel: {
    en: ["sustainable tourism", "environmental conservation projects", "ecotourism and a smaller carbon footprint", "protecting biodiversity and reducing waste"],
    es: ["turismo sostenible y sustentable", "proyectos de conservación ambiental", "ecoturismo y reducir la huella de carbono", "proteger la biodiversidad y reducir residuos"],
  },
  roadTrips: {
    en: ["road trip in a motorhome or camper", "driving highways and stopping in small towns", "traveling by van on scenic routes", "driving with improvised stops"],
    es: ["road trip en motorhome o camper", "manejar por carreteras y parar en pueblos", "viajar en camioneta por rutas panorámicas", "conducir con paradas improvisadas"],
  },
  seaCoast: {
    en: ["beaches and islands by the sea", "learning to surf in the ocean", "swimming and diving among reefs", "coastal towns and hidden coves"],
    es: ["playas e islas frente al mar", "aprender surf en el océano", "nadar y bucear entre arrecifes", "pueblos costeros y calas escondidas"],
  },
  slowTravel: {
    en: ["traveling slowly without rushing", "forgetting to check the clock", "exploring slowly with time to improvise", "taking breaks and staying several days"],
    es: ["viajar sin prisa ni apuro", "dejar de mirar el reloj", "recorrer despacio con tiempo para improvisar", "hacer pausas y quedarse varios días"],
  },
  travelPhotography: {
    en: ["travel photography and portraits", "carrying a camera to photograph landscapes", "capturing images of the dawn light", "filming and recording videos"],
    es: ["fotografía de viajes y retratos", "llevar la cámara para fotografiar paisajes", "capturar imágenes de la luz del amanecer", "filmar y grabar videos"],
  },
  wellnessPause: {
    en: ["yoga and meditation retreat", "relaxing at a thermal water spa", "rest and wellness in silence", "disconnecting to recover energy"],
    es: ["retiro de yoga y meditación", "relajarse en un spa de aguas termales", "descanso y bienestar en silencio", "desconectar para recuperar energía"],
  },
  winesWineries: {
    en: ["visiting wineries and vineyards", "tasting wines and meeting winemakers", "grape harvest and malbec", "tastings and wine producers"],
    es: ["visitar bodegas y viñedos", "degustar vinos y conocer enólogos", "vendimia cosecha de uvas y malbec", "catas y productores de vino"],
  },
};
