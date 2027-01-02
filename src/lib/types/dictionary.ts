import type { PromoRejectionReason } from "@/types/payments";
import type { ProfileEditorCatalogSection } from "@/lib/constants/PROFILE_EDITOR_CATALOG";
import type { Locale } from "@/lib/i18n/config";
import type { TripperProfileIssueField } from "@/lib/tripper-profile/progress";
import type { TripperProfileArchetype } from "@/types/tripperProfile";
import type {
  TripperProfileAffinity,
  TripperProfileMediaProvider,
  TripperProfileStatus,
  TripperProfileStepId,
  TripperProfileTravelerType,
} from "@/types/tripper";

export interface DesignSystemSectionDict {
  nav: string;
  title: string;
  description: string;
}

export interface DesignSystemLabeledTextDict {
  label: string;
  value: string;
}

export interface DesignSystemTitledTextDict {
  title: string;
  body: string;
}

export interface DesignSystemEssenceDict {
  foundationsTitle: string;
  positioningTitle: string;
  northStar: DesignSystemLabeledTextDict;
  context: {
    label: string;
    title: string;
    body: string;
    question: string;
  };
  purpose: {
    label: string;
    hint: string;
    title: string;
    body: string;
  };
  vision: {
    label: string;
    hint: string;
    body: string;
  };
  belief: {
    label: string;
    title: string;
    body: string[];
  };
  essence: DesignSystemLabeledTextDict;
  values: {
    label: string;
    items: {
      name: string;
      description: string;
    }[];
  };
  character: {
    label: string;
    items: string[];
  };
  promise: DesignSystemLabeledTextDict;
  valueProposition: DesignSystemLabeledTextDict;
  insight: DesignSystemLabeledTextDict;
  consumer: DesignSystemLabeledTextDict;
}

export interface DesignSystemLogoLockupDict {
  name: string;
  description: string;
  alt: string;
}

export interface DesignSystemLogoDict {
  lockups: {
    original: DesignSystemLogoLockupDict;
    teal: DesignSystemLogoLockupDict;
    sage: DesignSystemLogoLockupDict;
    ochre: DesignSystemLogoLockupDict;
  };
  iso: DesignSystemLogoLockupDict;
  noTagline: DesignSystemLogoLockupDict;
  tagline: DesignSystemLogoLockupDict;
  note: string;
}

export interface DesignSystemSwatchDict {
  name: string;
  /** The Brand Book's three adjectives; empty for colors without them. */
  traits: string;
  usage: string;
}

export type DesignSystemSwatchKey =
  | "offWhite"
  | "mineralSage"
  | "deepTeal"
  | "ochre"
  | "deepTealDark"
  | "sageDark"
  | "canyonClay"
  | "skyDrift"
  | "ink"
  | "surface";

export type DesignSystemRatioKey =
  | "offWhite"
  | "mineralSage"
  | "deepTeal"
  | "ochre";

export interface DesignSystemColorDict {
  intro: DesignSystemTitledTextDict;
  signal: DesignSystemTitledTextDict;
  clipboard: {
    action: string;
    pending: string;
    success: string;
    failure: string;
  };
  rgbLabel: string;
  tiers: {
    core: string;
    dark: string;
    secondary: string;
    ui: string;
  };
  swatches: Record<DesignSystemSwatchKey, DesignSystemSwatchDict>;
  ratio: {
    title: string;
    description: string;
    items: Record<
      DesignSystemRatioKey,
      {
        share: string;
        label: string;
        usage: string;
      }
    >;
  };
  mapping: {
    title: string;
    description: string;
    brand: string;
    palette: string;
    role: string;
    none: string;
  };
}

export interface DesignSystemTypeVoiceDict {
  title: string;
  traits: string;
  purpose: string;
  sample: string;
  font: string;
}

export interface DesignSystemTypeOnImageLinesDict {
  primary: string;
  secondary?: string;
  caption?: string;
}

export interface DesignSystemTypeOnImageRuleDict {
  title: string;
  body: string;
  alt: string;
  works: DesignSystemTypeOnImageLinesDict;
  fails: DesignSystemTypeOnImageLinesDict;
}

export interface DesignSystemTypographyDict {
  intro: DesignSystemTitledTextDict;
  voices: {
    editorial: DesignSystemTypeVoiceDict;
    human: DesignSystemTypeVoiceDict;
    documentary: DesignSystemTypeVoiceDict;
  };
  images: {
    title: string;
    lead: string;
    body: string;
    worksLabel: string;
    failsLabel: string;
    rules: DesignSystemTypeOnImageRuleDict[];
    principles: DesignSystemTitledTextDict;
    decorative: DesignSystemTitledTextDict;
  };
}

export interface DesignSystemPayoffDict {
  label: string;
  text: string;
  purpose: string;
  use: string;
}

export interface DesignSystemVoiceDict {
  intro: DesignSystemTitledTextDict;
  characterLabel: string;
  toneLabel: string;
  worksLabel: string;
  failsLabel: string;
  cards: {
    trait: string;
    description: string;
    voice: string;
    works: string;
    fails: string;
  }[];
  stories: DesignSystemTitledTextDict;
  payoffs: {
    title: string;
    subtitle: string;
    body: string;
    purposeLabel: string;
    useLabel: string;
    items: {
      philosophy: DesignSystemPayoffDict;
      benefit: DesignSystemPayoffDict;
      promise: DesignSystemPayoffDict & { accent: string };
      emotion: DesignSystemPayoffDict;
      differentiator: DesignSystemPayoffDict;
    };
    rule: DesignSystemTitledTextDict;
    signature: {
      label: string;
      words: string;
      accent: string;
      purpose: string;
      use: string;
    };
  };
}

export interface DesignSystemPhotoPrincipleDict {
  title: string;
  body: string;
  alt: string;
}

export interface DesignSystemTripperSampleDict {
  handle: string;
  name: string;
  subtitle: string;
  quote: string;
  alt: string;
}

export interface DesignSystemTripperCollectionDict {
  number: string;
  role: string;
  location: string;
}

export interface DesignSystemPhotographyDict {
  philosophy: {
    title: string;
    lead: string;
    body: string;
    items: DesignSystemPhotoPrincipleDict[];
  };
  treatment: {
    title: string;
    lead: string;
    body: string;
    items: DesignSystemPhotoPrincipleDict[];
  };
  trippers: {
    title: string;
    lead: string;
    body: string;
    examplesLabel: string;
    principlesLabel: string;
    principles: DesignSystemTitledTextDict[];
    note: DesignSystemTitledTextDict;
    sampleNote: string;
    collection: DesignSystemTripperCollectionDict;
    examples: DesignSystemTripperSampleDict[];
  };
}

export interface DesignSystemHeroDict {
  eyebrow: string;
  title: string;
  description: string;
  localOnly: string;
}

/** Copy for the Tripper profile editor component catalog (design-system gallery). */
export interface ProfileEditorCatalogDict {
  flowCta: string;
  publicCta: string;
  publicMetaTitle: string;
  hero: { body: string; eyebrow: string; title: string };
  index: string;
  metaDescription: string;
  metaTitle: string;
  openModal: string;
  panels: {
    aside: string;
    card: string;
    countrySelect: string;
    fieldCounter: string;
    fieldMeta: string;
    fieldMetaOver: string;
    footerFirst: string;
    footerLast: string;
    footerMiddle: string;
    headerBlocked: string;
    headerReady: string;
    imageCover: string;
    imageEmpty: string;
    imagePortrait: string;
    mediaItemCollapsed: string;
    mediaItemExpanded: string;
    mediaItemUpload: string;
    navDone: string;
    navStart: string;
    placeListEmpty: string;
    publicAbout: string;
    publicAtlas: string;
    publicClosing: string;
    publicFaq: string;
    publicHeroFull: string;
    publicHeroMinimal: string;
    publicJourneysAll: string;
    publicJourneysTwo: string;
    publicMediaCarousel: string;
    publicMobileCta: string;
    publicMediaPoster: string;
    publicMediaProfileLink: string;
    publicMediaUpload: string;
    publicStoriesEditorial: string;
    publicStoriesTripper: string;
    publicStrip: string;
    publicSubnav: string;
    reorder: string;
    saveStates: string;
    statuses: string;
    stepAtlas: string;
    stepHeader: string;
    stepIdentity: string;
    stepPerspective: string;
    stepStories: string;
    stepTravelerTypes: string;
    storiesEmpty: string;
    submitModal: string;
  };
  sampleCardBody: string;
  sampleHint: string;
  sections: Record<ProfileEditorCatalogSection, DesignSystemSectionDict>;
}

export interface DesignSystemDict {
  skip: string;
  navigation: string;
  usage: string;
  backToTop: string;
  footer: string;
  agentDocs: string;
  agentDocsBody: string;
  hero: DesignSystemHeroDict;
  componentsHero: DesignSystemHeroDict;
  groups: {
    brand: string;
    components: string;
  };
  sections: {
    essence: DesignSystemSectionDict;
    logo: DesignSystemSectionDict;
    color: DesignSystemSectionDict;
    typography: DesignSystemSectionDict;
    voice: DesignSystemSectionDict;
    photography: DesignSystemSectionDict;
    buttons: DesignSystemSectionDict;
    controls: DesignSystemSectionDict;
    badges: DesignSystemSectionDict;
    headings: DesignSystemSectionDict;
    tabs: DesignSystemSectionDict;
    icons: DesignSystemSectionDict;
    avatar: DesignSystemSectionDict;
    cards: DesignSystemSectionDict;
    journey: DesignSystemSectionDict;
    dashboard: DesignSystemSectionDict;
    layout: DesignSystemSectionDict;
    tables: DesignSystemSectionDict;
  };
  essence: DesignSystemEssenceDict;
  logo: DesignSystemLogoDict;
  color: DesignSystemColorDict;
  typography: DesignSystemTypographyDict;
  voice: DesignSystemVoiceDict;
  photography: DesignSystemPhotographyDict;
  buttons: {
    variants: string;
    sizes: string;
    labels: {
      default: string;
      secondary: string;
      pill: string;
      ghost: string;
      link: string;
      destructive: string;
    };
    sizeLabels: {
      sm: string;
      md: string;
      lg: string;
    };
    disabled: string;
    navigation: string;
    feedback: string;
    hint: string;
    /** ButtonV2 (editorial, prototype "Tablero v2") demo panel. */
    v2: {
      title: string;
      hint: string;
      labels: { primary: string; light: string; outline: string; small: string; icon: string };
    };
  };
  controls: {
    formTitle: string;
    hint: string;
    email: string;
    emailPlaceholder: string;
    notes: string;
    notesPlaceholder: string;
    validate: string;
    error: string;
    success: string;
    localOnly: string;
    states: string;
    readOnly: string;
    readOnlyValue: string;
    counter: string;
    counterHint: string;
    counterValue: string;
    small: string;
    smallHint: string;
    disabled: string;
    disabledValue: string;
    pace: string;
    flexible: string;
    slow: string;
    active: string;
    updates: string;
    travelers: string;
    decrease: string;
    increase: string;
  };
  badges: {
    statusTitle: string;
    statusHint: string;
    chipTitle: string;
    chips: string[];
    selected: string;
    statuses: {
      ACTIVE: string;
      DRAFT: string;
      PENDING_REVIEW: string;
      PENDING_TRIPPER_REVIEW: string;
      INACTIVE: string;
      ARCHIVED: string;
    };
    travelerStatusHint: string;
    commissionStatusHint: string;
    commissionStatuses: {
      CALCULATED: string;
      PAID: string;
      PAYABLE: string;
      PENDING_CALCULATION: string;
      PRIOR_SYSTEM: string;
    };
    travelerStatuses: {
      CONFIRMED: string;
      REVEALED: string;
      COMPLETED: string;
      CANCELLED: string;
      COLLECTING: string;
    };
  };
  headings: {
    page: string;
    section: string;
    sectionLeft: string;
    pageEyebrow: string;
    pageTitle: string;
    pageDescription: string;
    sectionEyebrow: string;
    sectionTitle: string;
    sectionSubtitle: string;
  };
  tabs: {
    inline: string;
    marketing: string;
    overview: string;
    details: string;
    reviews: string;
    selected: string;
  };
  icons: {
    inline: string;
    puck: string;
    hint: string;
  };
  avatar: {
    photo: string;
    fallback: string;
    photoAlt: string;
  };
  cards: {
    body: string;
    experience: string;
    level: string;
    tripper: string;
    tripperCarousel: string;
    travelerType: string;
    blog: string;
    drop: string;
    closing: string;
    tripperName: string;
    travelerTypeTitle: string;
    blogCategory: string;
    blogTitle: string;
    dropLabel: string;
    dropTitle: string;
    testimonial: string;
    testimonialQuote: string;
    testimonialAuthor: string;
    testimonialCountry: string;
    testimonialLink: string;
    featureDuration: string;
    featureDurationValue: string;
  };
  journey: {
    progress: string;
    progressLabel: string;
    dropdowns: string;
    dropdownLabel: string;
    dropdownContent: string;
    dropdownBody: string;
    pills: string;
    pillOrigin: string;
    pillDates: string;
    pillTransport: string;
    pillRemove: string;
    excuse: string;
    excuseTitle: string;
    excuseDescription: string;
    excuseCta: string;
    section: string;
    sectionTitle: string;
    sectionDescription: string;
    sectionAction: string;
    sectionBody: string;
    comingSoon: string;
    completed: string;
    incomplete: string;
    tabBudget: string;
    tabDetails: string;
    tabPreferences: string;
    subOrigin: string;
    subDates: string;
    subFilters: string;
  };
  dashboard: {
    nav: string;
    kpis: string;
    toggle: string;
    profileEditor: string;
    profileEditorBody: string;
    profileEditorCta: string;
  };
  profileEditorCatalog: ProfileEditorCatalogDict;
  profileEditorExample: {
    backLink: string;
    backToComponents: string;
    body: string;
    eyebrow: string;
    metaDescription: string;
    metaTitle: string;
    title: string;
    variantFull: string;
    variantNew: string;
    variants: string;
  };
  layout: {
    eyebrow: string;
    title: string;
    description: string;
    cards: {
      title: string;
      description: string;
    }[];
    spacing: string;
    spacingHint: string;
  };
  tables: {
    all: string;
    caption: string;
    empty: string;
    name: string;
    nights: string;
    status: string;
    search: string;
    searchPlaceholder: string;
    sort: string;
    next: string;
    previous: string;
    pageOf: string;
    toolbar: {
      clearFilters: string;
      count: string;
      loading: string;
      of: string;
    };
    rows: {
      name: string;
      nights: number;
      status: keyof DesignSystemDict["badges"]["statuses"];
    }[];
  };
}

export interface PdfLayoutCopy {
  refShort: string;
  holderShort: string;
  issuedShort: string;
  contactShort: string;
  regionShort: string;
  destinationShort: string;
  restaurantShort: string;
  establishment: string;
  locationShort: string;
  phoneShort: string;
  accessShort: string;
  programShort: string;
  menuTitle: string;
  routeSubtitle: string;
  departureDay: string;
  arrivalDay: string;
  departureFrom: string;
  drivingTotal: string;
  travelTotal: string;
  suggestedActivities: string;
  singleNight: string;
  manyNights: string;
  hotelQrHint: string;
  dinnerQrHint: string;
  activityQrHint: string;
  linkHint: string;
  mapUnavailable: string;
  reservationDetails: string;
  locationContact: string;
  services: string;
  presentation: string;
  dinnerPresentation: string;
  information: string;
  hotelInformation: string;
  terms: string;
  localActivities: string;
  itinerary: string;
  mapTitle: string;
  mapDescription: string;
  mapButton: string;
  farewell: string;
  qr: string;
  qrHint: string;
  voucher: string;
  roadmap: string;
  xsedTagline: string;
  getLost: string;
  experience: string;
  hotelTitle: string;
  dinnerTitle: string;
  activityTitle: string;
  itineraryEyebrow: string;
  xsedTitle: string;
  checkIn: string;
  checkOut: string;
  fromTime: string;
  untilTime: string;
  scheduledDate: string;
  dinnerDate: string;
  dinnerTime: string;
  activityDate: string;
  activityTime: string;
  suggestedTimes: string;
  duration: string;
  nights: string;
  hotelGuidance: string;
  hotelArrival: string;
  hotelRules: string;
  dinnerGuidance: string;
  dinnerTerms: string;
  activityGuidance: string;
  activityTerms: string;
  dinnerFarewell: string;
  activityFarewell: string;
}

export interface XsedRoadmapPdfCopy {
  directions: string;
  addStop: string;
  mapUrl: string;
  note: string;
  title: string;
  origin: string;
  destination: string;
  departureDate: string;
  departureTime: string;
  drivingDuration: string;
  stops: string;
  date: string;
  time: string;
  map: string;
}

export interface ExperienceRoadmapPreviewCopy {
  open: string;
  title: string;
  note: string;
  discard: string;
}

export interface ExperienceRoadmapPdfCopy {
  travelerLabel: string;
  experienceLabel: string;
  addActivity: string;
  heading: string;
  mapUrl: string;
  note: string;
  title: string;
  origin: string;
  destination: string;
  startDate: string;
  endDate: string;
  duration: string;
  activities: string;
  date: string;
  time: string;
  map: string;
}

export interface DinnerVoucherPreviewCopy {
  open: string;
  title: string;
  note: string;
  discard: string;
}

export interface DinnerVoucherPdfCopy {
  addItem: string;
  guests: string;
  restaurantName: string;
  title: string;
  date: string;
  time: string;
  service: string;
  menu: string;
  conditions: string;
  provider: string;
}

export interface ActivityVoucherPreviewCopy {
  open: string;
  title: string;
  note: string;
  discard: string;
}

export interface ActivityVoucherPdfCopy {
  service: string;
  endTime: string;
  addItem: string;
  providerName: string;
  provider: string;
  title: string;
  participants: string;
  date: string;
  time: string;
  program: string;
  recommendations: string;
}

export interface HotelVoucherPreviewCopy {
  open: string;
  title: string;
  note: string;
  close: string;
  discard: string;
  pending: string;
  view: string;
  forbidden: string;
  trip_not_found: string;
  too_large: string;
  invalid: string;
  unavailable: string;
}

export interface HotelVoucherFormCopy {
  groups: {
    metadata: string;
    booking: string;
    provider: string;
    route: string;
    content: string;
  };
  errors: Record<string, string> & { invalid: string };
  add: string;
  remove: string;
  up: string;
  itemTitle: string;
  description: string;
  label: string;
  locale: string;
  english: string;
  spanish: string;
  property: string;
  checkInTime: string;
  checkOutTime: string;
  submit: string;
  invalid: string;
  note: string;
}

export interface HotelVoucherPdfCopy {
  localActivities: string;
  locality: string;
  region: string;
  email: string;
  confirmationUrl: string;
  title: string;
  checkIn: string;
  checkOut: string;
  holder: string;
  guests: string;
  country: string;
  address: string;
  contact: string;
  reference: string;
  issued: string;
  payment: string;
  confirmation: string;
  inclusions: string;
  instructions: string;
  location: string;
  provider: string;
  preview: string;
}

// ============================================================================
// Dictionary type – keep in sync with dictionaries/en.json and es.json
// ============================================================================

export interface LegalDocumentSection {
  listIntro?: string;
  listItems?: string[];
  paragraphs?: string[];
  title: string;
}

export interface LegalDocumentDict {
  contactBlock?: {
    after: string;
    before: string;
    linkLabel: string;
    title: string;
  };
  hero: {
    description: string;
    eyebrow: string;
    title: string;
  };
  meta: {
    description: string;
    openGraphDescription: string;
    openGraphTitle: string;
    title: string;
  };
  sections: LegalDocumentSection[];
}

/**
 * Only the loading/not-found states survive here — the rest of the old
 * composer copy (body, cover, gallery, tags, publish/save labels, …) was
 * retired along with `BlogComposer`/`BlogComposerSidebar`/`BlogRichTextEditor`
 * when the create/edit flows moved to `NewBlogPostShell`
 * (see `TripperBlogFormDict`). `editLoading`/`editNotFound` are still used by
 * `blog/[id]/page.tsx` (fetch loading/error UI) and `TripperBlogPreviewClient`.
 */
export interface TripperBlogComposerDict {
  editLoading: {
    description: string;
    title: string;
  };
  editNotFound: {
    backToList: string;
    descriptionFallback: string;
    title: string;
  };
}

export interface TripperBlogFormDict {
  contentLanguage: {
    label: string;
    es: string;
    en: string;
    hint: string;
    canonicalLabel: string;
    unavailable: string;
  };
  mediaMismatch: {
    title: string;
    missing: string;
    extra: string;
  };
  errors: {
    invalidSourceLocale: string;
    sourceLocaleIncomplete: string;
    sourceTranslationIncomplete: string;
  };
  translate: {
    error: string;
    fromEnglish: string;
    fromSpanish: string;
    hint: string;
    label: string;
    translating: string;
  };
  nav: {
    progress: string;
  };
  saving: string;
  saved: string;
  errorSave: string;
  errorSubmit: string;
  requiredFieldsLabel: string;
  cancel: string;
  submitConfirmTitle: string;
  submitConfirmBody: string;
  editSubmit: string;
  saveChangesConfirmTitle: string;
  saveChangesConfirmBody: string;
  tripperNoteLabel: string;
  tripperNoteOptional: string;
  tripperNotePlaceholder: string;
  tripperNoteHint: string;
  destinations: {
    add: string;
    city: { hint: string; label: string; placeholder: string };
    country: { label: string; placeholder: string };
    duplicate: string;
    hint: string;
    label: string;
    limit: string;
    pickCountry: string;
    remove: string;
  };
  changedFieldsBanner: {
    prefix: string;
    peekShowOriginal: string;
    peekShowSuggestion: string;
    noContent: string;
    all: string;
    locale: { es: string; en: string };
    fields: {
      title: string;
      subtitle: string;
      tagline: string;
      content: string;
      blocks: string;
      faq: string;
      seo: string;
      sourceLocale: string;
      coverUrl: string;
      tags: string;
      travelType: string;
      excuseKey: string;
      destinations: string;
      level: string;
      label: string;
      translations: string;
    };
  };
  review: {
    pendingTitle: string;
    pendingBody: string;
  };
  actionBar: {
    back: string;
    clearAll: string;
    next: string;
    submitForReview: string;
  };
  contentTabs: Array<{
    id: string;
    label: string;
    substeps: Array<{
      description: string;
      id: string;
      title: string;
    }>;
  }>;
  fields: {
    title: string;
    titlePlaceholder: string;
    label: string;
    labelPlaceholder: string;
    subtitle: string;
    subtitlePlaceholder: string;
    coverImage: string;
    coverImageHint: string;
    uploadImage: string;
    uploading: string;
    removeImage: string;
    travelType: string;
    travelTypePlaceholder: string;
    travelTypeHint: string;
    level: string;
    levelNone: string;
    excuseKey: string;
    excuseKeyPlaceholder: string;
    excuseKeyHint: string;
    featureText: string;
    featureTextPlaceholder: string;
    featureAttribution: string;
    featureAttributionPlaceholder: string;
    sectionTitle: string;
    sectionTitlePlaceholder: string;
    sectionDescription: string;
    sectionDescriptionPlaceholder: string;
    sectionLabel: string;
    addSection: string;
    removeSection: string;
    faqQuestion: string;
    faqQuestionPlaceholder: string;
    faqAnswer: string;
    faqAnswerPlaceholder: string;
    faqLabel: string;
    addFaq: string;
    removeFaq: string;
    galleryAlt: string;
    addImage: string;
    removeImageAria: string;
    imageTooLarge: string;
  };
  toasts: {
    titleRequired: string;
    uploadError: string;
    fileTooLarge: string;
    saveError: string;
    saveSuccess: string;
  };
}

export interface TripperBlogsDict {
  bulkActions: {
    cancel: string;
    confirm: string;
    confirmBody: string;
    confirmTitle: string;
    deleteSelected: string;
    partialFailure: string;
  };
  composer: TripperBlogComposerDict;
  description: string;
  emptyState: {
    createFirst: string;
    noMatch: string;
    noPosts: string;
  };
  eyebrow: string;
  filters: {
    allExperiences: string;
    allStatuses: string;
    allTravelTypes: string;
    clearFilters: string;
    count: string;
    of: string;
    searchPlaceholder: string;
  };
  form: TripperBlogFormDict;
  format: {
    article: string;
    mixed: string;
    photo: string;
    video: string;
  };
  newPost: string;
  previewPage: {
    backToEdit: string;
    banner: string;
    emptyBody: string;
    loadError: string;
  };
  status: {
    DRAFT: string;
    PENDING_REVIEW: string;
    PENDING_TRIPPER_REVIEW: string;
    PUBLISHED: string;
  };
  table: {
    actions: string;
    delete: string;
    deleteTitle: string;
    deleteConfirm: string;
    edit: string;
    format: string;
    lockedForDeletion: string;
    post: string;
    publish: string;
    reviewChanges: string;
    selectAll: string;
    selectRow: string;
    status: string;
    unpublish: string;
    updated: string;
    view: string;
    waitingReview: string;
  };
  title: string;
  unpublishConfirm: {
    title: string;
    body: string;
    cancel: string;
    confirm: string;
  };
}

export interface TripperDashboardDict {
  header: {
    title: string;
    description: string;
  };
  roleToast: string;
  pageHeadings: {
    dashboard: { title: string; description: string };
    experiences: { title: string; description: string };
    experiencesNew: { title: string; description: string };
    experiencesEdit: { title: string; description: string };
    earnings: { title: string; description: string };
    reviews: { title: string; description: string };
    blogs: { title: string; description: string };
    notifications: { title: string; description: string };
    newDrop: { title: string; description: string };
    profile: { title: string; description: string };
    settings: { title: string; description: string };
  };
  stats: {
    totalBookings: string;
    payableCommission: string;
    averageRating: string;
    activeExperiences: string;
  };
  recentBookings: {
    eyebrow: string;
    title: string;
    viewAll: string;
    empty: string;
    excuseLabel: string;
  };
  quickActions: {
    title: string;
    dashboard: string;
    experiences: string;
    experiencesSub: string;
    createExperience: string;
    createExperienceSub: string;
    earnings: string;
    earningsSub: string;
    reviews: string;
    reviewsSub: string;
    blogs: string;
    blogsSub: string;
    newPost: string;
    profile: string;
    settings: string;
    settingsSub: string;
    notifications: string;
  };
  keyMetrics: {
    title: string;
    totalClients: string;
    conversionRate: string;
    sectionEyebrow?: string;
    sectionTitle?: string;
  };
  experiences: {
    title: string;
    newExperience: string;
    empty: string;
    emptyCta: string;
    viewAll: string;
  };
  status: {
    confirmed: string;
    revealed: string;
    completed: string;
    pending: string;
  };
  settingsProfile: {
    eyebrow: string;
    heading: string;
    viewToggle: {
      prefix: string;
      traveler: string;
      tripper: string;
    };
    hero: {
      editProfile: string;
      cancel: string;
      save: string;
      saving: string;
      uploadHint: string;
      changePhoto: string;
      dragToReposition: string;
      resetPosition: string;
      nameFallback: string;
      namePlaceholder: string;
      nicknameHint: string;
      locationPlaceholder: string;
      noLocation: string;
      statsExperiences: string;
      statsBookings: string;
      statsRating: string;
      reviewsSuffix: string;
      imageTooLarge: string;
      imageUploadError: string;
    };
    publicPresence: {
      eyebrow: string;
      heading: string;
      bioLabel: string;
      bioPlaceholder: string;
      bioEmpty: string;
      destinationsLabel: string;
      destinationsAddPlaceholder: string;
      socialLinksLabel: string;
      socialLinksEmpty: string;
      socialLinksAdd: string;
      travelerTypesLabel: string;
      travelerTypesHelper: string;
    };
    publicUrl: {
      eyebrow: string;
      heading: string;
      domainPrefix: string;
      slugPlaceholder: string;
      copyLink: string;
      copied: string;
      openLink: string;
      visibilityLabel: string;
      visibilityDisabledHint: string;
      visibilityError: string;
      changeWarning: string;
      slugInvalid: string;
      slugTaken: string;
    };
    account: {
      eyebrow: string;
      heading: string;
      emailLabel: string;
      tierLabel: string;
      commissionLabel: string;
      adminSet: string;
      commissionHelper: string;
      tierWanderer: string;
      tierScout: string;
      tierNavigator: string;
      tierPioneer: string;
      tierLuminary: string;
      tierWandererDescription: string;
      tierScoutDescription: string;
      tierNavigatorDescription: string;
      tierPioneerDescription: string;
      tierLuminaryDescription: string;
    };
  };
}

export interface TravelerDashboardDict {
  home: {
    eyebrow: string;
    heading: string;
    roleToast: string;
  };
  nav: {
    dashboard: string;
    notifications: string;
    reviews: string;
    settings: string;
    trips: string;
  };
  pageHeadings: {
    dashboard: { description: string; title: string };
    notifications: { description: string; title: string };
    reviews: { description: string; title: string };
    settings: { description: string; title: string };
    trips: { description: string; title: string };
  };
  settingsProfile: {
    eyebrow: string;
    heading: string;
  };
  reviews: {
    description: string;
    emptyDescription: string;
    emptyTitle: string;
    eyebrow: string;
    kpis: {
      averageRating: string;
      totalReviewed: string;
    };
    listTitle: string;
    title: string;
  };
  trips: {
    allExperiences: string;
    allTravelTypes: string;
    clearFilters: string;
    description: string;
    emptyFiltered: string;
    errorLoad: string;
    experienceLabel: string;
    eyebrow: string;
    filterAll: string;
    filterCompleted: string;
    filterLabel: string;
    filterUpcoming: string;
    loading: string;
    of: string;
    retry: string;
    searchLabel: string;
    searchPlaceholder: string;
    title: string;
    travelTypeLabel: string;
    tripsCount: string;
    xsedType: string;
  };
}

export interface DashboardDict {
  allTrips: {
    emptyDestination: string;
    from: string;
    paidOn: string;
    title: string;
    totalLabel: string;
    /** Trip length when it is a single night. */
    nightOne: string;
    /** "{{n}} nights" — `n` is the night count (2+). */
    nights: string;
    /** "{{n}} travelers" — `n` is the headcount. */
    travelers: string;
    viewMore: string;
  };
  common: {
    id: string;
    transactions: string;
  };
  financialSummary: {
    completedPayments: string;
    pendingPayments: string;
    title: string;
    totalSpent: string;
  };
  header: {
    description: string;
    helloFallbackName: string;
    helloPrefix: string;
    roleLabels: {
      admin: string;
      traveler: string;
      tripper: string;
    };
  };
  paymentStatus: Record<string, string>;
  quickActions: {
    history: string;
    newTrip: string;
    profile: string;
    title: string;
  };
  recentPayments: {
    amount: string;
    date: string;
    empty: string;
    status: string;
    title: string;
    trip: string;
  };
  stats: {
    averageRating: string;
    totalSpent: string;
    totalTrips: string;
    upcomingTrips: string;
  };
  tripStatus: Record<string, string>;
  /** Viewer's own top-up after a group shrank. `{date}`, `{amount}` are filled in. */
  topUpDue: {
    /** Shown instead of a date for the organizer's remainder. */
    remainderNote: string;
    eyebrow: string;
    title: string;
    message: string;
    deadline: string;
    action: string;
    modalTitle: string;
    modalDescription: string;
    loading: string;
    error: string;
    retry: string;
    paid: string;
    closed: string;
  };
  unpaidTrips: {
    action: string;
    columnActions: string;
    columnAmount: string;
    columnDate: string;
    columnOrigin: string;
    columnTrip: string;
    bookingRefLabel: string;
    deleteAction: string;
    deleteCancel: string;
    deleteConfirm: string;
    deleteFailed: string;
    /** The trip was paid, so it cannot be deleted. */
    deletePaid: string;
    deleteTitle: string;
    deleting: string;
    editAction: string;
    estimatedTripTotal: string;
    experienceSection: string;
    message: string;
    paymentPrefix: string;
    priceEstimateNote: string;
    summaryHeroPriceCaption: string;
    title: string;
    travelTypeSection: string;
    travelTypeTitleSeparator: string;
  };
  upcomingTrips: {
    emptyCta: string;
    emptyMessage: string;
    emptyTitle: string;
    newTrip: string;
    title: string;
    viewDetails: string;
    revealCountdown: string;
    revealDestination: string;
    writeReview: string;
  };
}

export interface TripperReviewsDict {
  title: string;
  eyebrow: string;
  description: string;
  errorLoad: string;
  kpis: {
    averageRating: string;
    detractorsCaption: string;
    nps: string;
    promoters: string;
    totalReviews: string;
  };
  list: {
    title: string;
  };
  filters: {
    allStatuses: string;
    approved: string;
    unapproved: string;
    searchPlaceholder: string;
  };
  status: {
    approved: string;
    pending: string;
  };
  emptyState: {
    description: string;
    title: string;
  };
  sort: {
    ariaAscending: string;
    ariaDescending: string;
    ariaSortBy: string;
    created: string;
    groupLabel: string;
    rating: string;
  };
}

export interface TripperEarningsDict {
  title: string;
  eyebrow: string;
  description: string;
  kpis: {
    calculated: string;
    deduction: string;
    paid: string;
    payable: string;
    pendingCalculation: string;
    priorSystem: string;
  };
  kpiHints: {
    calculated: string;
    deduction: string;
    paid: string;
    payable: string;
    pendingCalculation: string;
    priorSystem: string;
  };
  state: {
    CALCULATED: string;
    PAID: string;
    PAYABLE: string;
    PENDING_CALCULATION: string;
    PRIOR_SYSTEM: string;
  };
  role: {
    LANDING: string;
    LINKED: string;
    REFERRER: string;
    PRIOR_SYSTEM: string;
  };
  list: {
    booking: string;
    commission: string;
    hideDetails: string;
    method: string;
    paidOn: string;
    paidOnDate: string;
    rate: string;
    reference: string;
    showDetails: string;
    title: string;
  };
  method: {
    MERCURY: string;
    STRIPE: string;
  };
  fields: {
    activities: string;
    amountCharged: string;
    extras: string;
    hotel: string;
    margin: string;
    netSales: string;
    passedOnTaxes: string;
    refunds: string;
    stripeFee: string;
    transportation: string;
  };
  notes: {
    adjustment: string;
    calculated: string;
    calculatedCancelled: string;
    deduction: string;
    paid: string;
    pending: string;
    prior: string;
    referrer: string;
  };
  reasons: {
    ALSO_LINKED: string;
    BUYER: string;
    NO_BASE: string;
  };
  emptyState: {
    description: string;
    title: string;
  };
  error: {
    description: string;
    retry: string;
    title: string;
  };
}

export interface TripperExperiencesDict {
  title: string;
  eyebrow: string;
  description: string;
  newExperience: string;
  back: string;
  filters: {
    allTypes: string;
    allStatuses: string;
    allLevels: string;
    clearFilters: string;
    of: string;
    count: string;
    searchPlaceholder: string;
  };
  table: {
    actions: string;
    package: string;
    typeLevel: string;
    status: string;
    price: string;
    updated: string;
    duration: string;
    capacity: string;
    edit: string;
    publish: string;
    unpublish: string;
    delete: string;
    deleteTitle: string;
    /** Interpolated with {{title}} — the experience's name, rendered bold. */
    deleteConfirmMessage: string;
    deleteBlocked: string;
    deleteFailed: string;
    selectAll: string;
    selectRow: string;
  };
  bulkActions: {
    deleteSelected: string;
    confirmTitle: string;
    confirmBody: string;
    cancel: string;
    confirm: string;
    partialFailure: string;
  };
  emptyState: {
    noExperiences: string;
    noMatch: string;
    createFirst: string;
  };
  status: {
    ACTIVE: string;
    DRAFT: string;
    PENDING_REVIEW: string;
    PENDING_TRIPPER_REVIEW: string;
    INACTIVE: string;
    ARCHIVED: string;
  };
  form: {
    createTitle: string;
    editTitle: string;
    createSubmit: string;
    editSubmit: string;
    cancel: string;
    saving: string;
    saved: string;
    errorSave: string;
    errorSubmit: string;
    requiredFieldsLabel: string;
    tripperNoteLabel: string;
    tripperNoteOptional: string;
    tripperNotePlaceholder: string;
    tripperNoteHint: string;
    submitConfirmTitle: string;
    submitConfirmBody: string;
    xsedSetup: {
      submitLabel: string;
      confirmTitle: string;
      confirmBody: string;
    };
    actionBar: {
      back: string;
      previousStep: string;
      clearAll: string;
      next: string;
      saveDraft: string;
      submit: string;
      submitForReview: string;
    };
    review: {
      pendingTitle: string;
      pendingBody: string;
      rejectedTitle: string;
      approvedNoteTitle: string;
      rejectedDismiss: string;
      submitError: string;
    };
    statusBadge: {
      pendingReview: string;
    };
    translate: {
      error: string;
      hint: string;
      label: string;
      toEnglish: string;
      toSpanish: string;
      translating: string;
    };
    changedFieldsBanner: {
      prefix: string;
      peekShowOriginal: string;
      peekShowSuggestion: string;
      noContent: string;
    };
    nav: {
      sections: string;
      progress: string;
    };
    contentTabs: Array<{
      id: string;
      label: string;
      substeps: Array<{
        description: string;
        id: string;
        title: string;
      }>;
    }>;
    sections: {
      basic: string;
      destination: string;
      capacityPricing: string;
      compatibility: string;
      accommodation: string;
      activities: string;
      itinerary: string;
      inclusions: string;
      policies: string;
    };
    fields: {
      title: string;
      titlePlaceholder: string;
      type: string;
      typePlaceholder: string;
      typeHint: string;
      level: string;
      status: string;
      teaser: string;
      teaserHint: string;
      description: string;
      descriptionPlaceholder: string;
      country: string;
      countryPlaceholder: string;
      city: string;
      cityPlaceholder: string;
      excuseKey: string;
      excuseKeyPlaceholder: string;
      excuseKeyHint: string;
      minNights: string;
      minNightsHint: string;
      maxNights: string;
      maxNightsHint: string;
      minPax: string;
      maxPax: string;
      basePrice: string;
      basePriceHint: string;
      displayPrice: string;
      displayPriceHint: string;
      estimatedCost: string;
      season: string;
      seasonPlaceholder: string;
      seasonHint: string;
      pricingDescription: string;
      accommodationType: string;
      transport: string;
      suggestedTransport: string;
      estimatedTravelTime: string;
      climate: string;
      maxTravelTime: string;
      departPref: string;
      arrivePref: string;
      compatibilityHint: string;
      hotelName: string;
      hotelNamePlaceholder: string;
      hotelLink: string;
      hotelLinkPlaceholder: string;
      referredLink: string;
      referredLinkPlaceholder: string;
      hotelStars: string;
      hotelLocation: string;
      hotelDays: string;
      hotelDaysPlaceholder: string;
      starsHint: string;
      addAccommodation: string;
      removeAccommodation: string;
      starsPlaceholder: string;
      starSingular: string;
      starPlural: string;
      hotelCheckIn: string;
      hotelCheckOut: string;
      addHotel: string;
      noHotels: string;
      activityName: string;
      activityNamePlaceholder: string;
      activityDuration: string;
      activityDurationRhythm: string;
      activityDurationPlaceholder: string;
      durationUnitMin: string;
      durationUnitHr: string;
      durationUnitDay: string;
      durationHintMin: string;
      durationHintHr: string;
      durationHintDay: string;
      activityDesc: string;
      activityDescPlaceholder: string;
      activityRisks: string;
      activityRisksPlaceholder: string;
      activityLabel: string;
      addActivity: string;
      addAnotherActivity: string;
      removeActivity: string;
      noActivities: string;
      itineraryTitle: string;
      itineraryTitlePlaceholder: string;
      itineraryDesc: string;
      itineraryDescPlaceholder: string;
      dayLabel: string;
      addDay: string;
      addAnotherDay: string;
      removeDay: string;
      noItinerary: string;
      inclusions: string;
      addInclusion: string;
      exclusions: string;
      addExclusion: string;
      tags: string;
      tagInput: string;
      heroImage: string;
      heroImageHint: string;
      activityImageLabel: string;
      dayImageLabel: string;
      uploadImage: string;
      uploading: string;
      removeImage: string;
      isActive: string;
      isActiveHint: string;
      isFeatured: string;
      isFeaturedHint: string;
      statusLabel: string;
      statusDraft: string;
      statusActive: string;
      createBlogPost: string;
      createBlogPostHint: string;
      // XSED fields
      titleInternal: string;
      slug: string;
      slugHint: string;
      tripDate: string;
      revealAt: string;
      currency: string;
      currencyHint: string;
      minSpots: string;
      maxSpots: string;
      cancellationPolicy: string;
      weatherPolicy: string;
      accessibilityNotes: string;
      safetyNotes: string;
      revealCopy: string;
      preRevealCopy: string;
      packingHints: string;
      whatsappMessageTemplate: string;
      adminNotes: string;
      supplierNotes: string;
    };
  };
}

/** Admin review of submitted Tripper profiles. */
export interface TripperProfileReviewDict {
  archetypes: Record<TripperProfileArchetype, string>;
  backToUser: string;
  cancel: string;
  descriptions: Record<TripperProfileStatus, string>;
  errors: {
    changed: string;
    failed: string;
    notSaved: string;
  };
  header: {
    eyebrow: string;
    subtitle: string;
  };
  notice: {
    changesRequested: string;
    notTripper: string;
    waiting: string;
  };
  publish: {
    body: string;
    bodyPrivate: string;
    confirm: string;
    cta: string;
    done: string;
    donePrivate: string;
    noteLabel: string;
    notePlaceholder: string;
    rightsLabel: string;
    saving: string;
    title: string;
    unsentWarning: string;
  };
  queue: {
    back: string;
    empty: string;
    eyebrow: string;
    headers: { actions: string; submitted: string; tripper: string };
    review: string;
    title: string;
  };
  requestChanges: {
    body: string;
    confirm: string;
    cta: string;
    done: string;
    noteLabel: string;
    notePlaceholder: string;
    saving: string;
    title: string;
  };
  savedByOwner: string;
}

export interface TripperProfilePageDict {
  accessDenied: {
    ctaHome: string;
    description: string;
    title: string;
  };
  unavailable: {
    title: string;
    body: string;
    cta: string;
  };
  card: {
    editProfile: string;
    nameFallback: string;
    noLocation: string;
    tripperBadgePrefix: string;
  };
  details: {
    heroPreviewAlt: string;
    openImage: string;
  };
  experiences: {
    active: string;
    countBlurb: string;
    emptyCta: string;
    emptyTitle: string;
    inactive: string;
    manageCta: string;
    peopleLabel: string;
    viewAll: string;
    nightsLabel: string;
  };
  hero: {
    description: string;
    eyebrow: string;
    title: string;
  };
  meta: {
    description: string;
    openGraphDescription: string;
    openGraphTitle: string;
    title: string;
  };
  modal: {
    availableTypes: string;
    availableTypesPlaceholder: string;
    bio: string;
    bioPlaceholder: string;
    cancel: string;
    closeAria: string;
    commission: string;
    commissionPlaceholder: string;
    destinations: string;
    destinationsPlaceholder: string;
    heroImage: string;
    heroImagePlaceholder: string;
    imageUploadError: string;
    imageTooLarge: string;
    location: string;
    locationPlaceholder: string;
    save: string;
    slug: string;
    slugPlaceholder: string;
    tier: string;
    tierElite: string;
    tierPro: string;
    tierRookie: string;
    tierSelectPlaceholder: string;
    title: string;
    uploadImage: string;
    uploadingImage: string;
  };
  performance: {
    activeExperiences: string;
    averageRating: string;
    hintAfter: string;
    hintBefore: string;
    hintLink: string;
    title: string;
    totalBookings: string;
    totalEarnings: string;
    viewFullDashboard: string;
  };
  quickStats: {
    bookings: string;
    experiences: string;
    rating: string;
    title: string;
  };
  sections: {
    about: string;
    destinations: string;
    experiences: string;
    navigation: string;
    performance: string;
    profileDetails: string;
    quickStats: string;
    travelTypes: string;
  };
  tabs: {
    experiences: string;
    goToDashboard: string;
    overview: string;
    performance: string;
  };
  toasts: {
    error: string;
    success: string;
  };
}

export interface UnauthorizedPageDict {
  cta: {
    dashboard: string;
    home: string;
  };
  description: string;
  meta: {
    description: string;
    openGraphDescription: string;
    openGraphTitle: string;
    title: string;
  };
  title: string;
}

export interface XsedBookDict {
  actionBar: {
    clearAll: string;
    next: string;
    viewCheckout: string;
  };
  hero: {
    brand: string;
    description: string;
    fallbackImage: string;
    label: string;
    progressLabel: string;
    subtitle: string;
    videoSrc: string;
  };
  contentTabs: Array<{
    id: string;
    label: string;
    substeps: Array<{
      description: string;
      id: string;
      title: string;
    }>;
  }>;
  pax: {
    countOne: string;
    countOther: string;
    label: string;
  };
  toasts: {
    connectionError: string;
    excuseRequired: string;
    originRequired: string;
    saveFailed: string;
    sessionLoading: string;
    signInRequired: string;
    travelTypeRequired: string;
  };
  summary: {
    add: string;
    change: string;
    dateLabel: string;
    /** Weekday abbreviations, Sunday first. */
    days: string[];
    excuseEmpty: string;
    excuseLabel: string;
    importantItems: string[];
    importantTitle: string;
    /** Month abbreviations, January first. */
    months: string[];
    originLabel: string;
    peopleLabel: string;
    /** "{count}" template. */
    personOne: string;
    /** "{count}" template. */
    personOther: string;
    pricePerPerson: string;
    productDetail: string;
    productLabel: string;
    title: string;
    total: string;
  };
  travelType: {
    label: string;
    placeholder: string;
    couple: string;
    solo: string;
    family: string;
    group: string;
  };
}

/** Copy the XSED notify form needs; both the hero and the bottom banner provide it. */
export type XsedNotifyFormCopy = Pick<
  XsedPageDict["hero"],
  | "errorMessage"
  | "helper"
  | "inputLabel"
  | "inputPlaceholder"
  | "invalidEmailMessage"
  | "submitAriaLabel"
  | "submitLabel"
  | "submittingLabel"
  | "successMessage"
>;

export interface ExperienceCardDict {
  /** Compact card: collapses the details list. */
  hideDetails: string;
  /** Price footnote fallback when the level has none. */
  perPerson: string;
  /** Accessible label of the selected-state check; also the compact card's CTA once selected. */
  selected: string;
  /** Compact card: opens the collapsed details list. */
  showDetails: string;
}

export interface XsedLevelCardDict {
  /** Badge shown on the top edge of the XSED card. */
  badge: string;
  closingLine: string;
  ctaLabel: string;
  features: Array<{ description: string; title: string }>;
  name: string;
  /** Photo ribbon with the upcoming drop day; `{date}` is e.g. "domingo 1 nov". */
  nextDrop: string;
  priceFootnote: string;
  subtitle: string;
}

export interface XsedPageDict {
  countdown: {
    ctaHref: string;
    ctaLabel: string;
    daysLabel: string;
    hoursLabel: string;
    minLabel: string;
    nextDropLabel: string;
    windowOpenLabel: string;
    windowClosingLabel: string;
    secLabel: string;
    soldLabel: string;
    subtitle: string;
    openSubtitle: string;
    title: string;
    titleHighlight: string;
  };
  hero: {
    dropNumberLabel: string;
    errorMessage: string;
    primaryCta?: { ariaLabel: string; href: string; text: string };
    invalidEmailMessage: string;
    secondaryCta?: { ariaLabel: string; href: string; text: string };
    submittingLabel: string;
    successMessage: string;
    title: string;
    subtitle: string;
    tagline: string;
    availabilityNote: string;
    inputLabel: string;
    inputPlaceholder: string;
    submitLabel: string;
    submitAriaLabel: string;
    helper: string;
    fallbackImage: string;
    videoSrc: string;
  };
  iconText: {
    items: Array<{
      description: string;
      icon: "alert" | "escape" | "rhythm";
      title: string;
    }>;
  };
  meta: {
    description: string;
    openGraphDescription: string;
    openGraphTitle: string;
    title: string;
  };
  faq: {
    description: string;
    eyebrow: string;
    items: Array<{ answer: string; question: string }>;
    title: string;
  };
  xsedHero: {
    backgroundImage: string;
    eyebrow?: string;
    errorMessage: string;
    helper: string;
    inputLabel: string;
    inputPlaceholder: string;
    invalidEmailMessage: string;
    submitAriaLabel: string;
    submitLabel: string;
    submittingLabel: string;
    successMessage: string;
    title: string;
    videoSrc: string;
  };
  dropGrid: {
    ctaHref: string;
    ctaLabel: string;
    description: string;
    eyebrow: string;
    title: string;
    titleHighlight: string;
  };
  testimonials: {
    eyebrow: string;
    subtitle: string;
    title: string;
    viewFullReviewLabel: string;
  };
}

export interface AdminDashboardDict {
  nav: {
    blog: string;
    dashboard: string;
    emailCampaigns: string;
    experiences: string;
    newExperience: string;
    newPost: string;
    notifications: string;
    payments: string;
    reviews: string;
    settings: string;
    tripRequests: string;
    xsed: string;
  };
  pageHeadings: {
    blog: { description: string; title: string };
    blogDetail: { description: string; title: string };
    blogNew: { description: string; title: string };
    emailCampaignContacts: { description: string; title: string };
    emailCampaignSegments: { description: string; title: string };
    emailCampaigns: { description: string; title: string };
    emailCampaignsNew: { description: string; title: string };
    emailCampaignDetail: { description: string; title: string };
    experiences: { description: string; title: string };
    experiencesNew: { description: string; title: string };
    experiencesDetail: { description: string; title: string };
    home: { description: string; title: string };
    notifications: { description: string; title: string };
    packages: { description: string; title: string };
    payments: { description: string; title: string };
    reviews: { description: string; title: string };
    settings: { description: string; title: string };
    socialApprovals: { description: string; title: string };
    tripperProfiles: { description: string; title: string };
    tripRequests: { description: string; title: string };
    xsedNew: { description: string; title: string };
  };
  newExperience: {
    submitLabel: string;
    confirmTitle: string;
    confirmBody: string;
  };
  newBlogPost: {
    submitLabel: string;
    confirmTitle: string;
    confirmBody: string;
  };
  editExperience: {
    confirmTitle: string;
    confirmBody: string;
  };
}

export interface AdminXsedDict {
  list: {
    dropsCount: string;
    newDrop: string;
    filterAllStatuses: string;
    empty: string;
    errorLoad: string;
    confirmDelete: string;
    columns: {
      title: string;
      slug: string;
      status: string;
      destination: string;
      tripDate: string;
      revealAt: string;
      basePrice: string;
      spots: string;
      sold: string;
      cancellation: string;
      weather: string;
      accessibility: string;
      safety: string;
      packingHints: string;
      created: string;
      updated: string;
      actions: string;
    };
    actions: {
      edit: string;
      activate: string;
      deactivate: string;
      archive: string;
      delete: string;
      deleting: string;
    };
  };
  form: {
    eyebrow: string;
    title: string;
    titleEdit: string;
    back: string;
    submit: string;
    submitEdit: string;
    saving: string;
    saved: string;
    saveError: string;
    cancel: string;
    toastCreated: string;
    toastUpdated: string;
    toastError: string;
    nav: {
      progress: string;
    };
    actionBar: {
      clearAll: string;
      next: string;
      viewCheckout: string;
    };
    publish: {
      confirmBody: string;
      confirmTitle: string;
      submitLabel: string;
    };
    save: {
      confirmBody: string;
      confirmTitle: string;
      submitLabel: string;
    };
    contentTabs: Array<{
      id: string;
      label: string;
      substeps: Array<{
        description: string;
        id: string;
        title: string;
      }>;
    }>;
    sections: {
      basic: string;
      location: string;
      dates: string;
      pricing: string;
      guest: string;
      reveal: string;
      internal: string;
      benefits: string;
    };
    fields: {
      titleInternal: string;
      titleInternalPlaceholder: string;
      slug: string;
      slugHint: string;
      heroImage: string;
      uploadImage: string;
      destinationCity: string;
      destinationCityPlaceholder: string;
      destinationCountry: string;
      destinationCountryPlaceholder: string;
      destinationHiddenHint: string;
      tripDate: string;
      revealAt: string;
      currency: string;
      currencyHint: string;
      minSpots: string;
      maxSpots: string;
      inclusions: string;
      addInclusion: string;
      exclusions: string;
      addExclusion: string;
      itinerary: {
        dayLabel: string;
        titleLabel: string;
        titlePlaceholder: string;
        descLabel: string;
        descPlaceholder: string;
        addDay: string;
        removeDay: string;
      };
      accommodation: {
        hotelName: string;
        hotelNamePlaceholder: string;
      };
      activities: {
        name: string;
        dinnerNamePlaceholder: string;
        activityNamePlaceholder: string;
        duration: string;
        durationUnits: {
          min: { label: string; hint: string };
          hr: { label: string; hint: string };
          day: { label: string; hint: string };
        };
        description: string;
        descriptionPlaceholder: string;
        risks: string;
        risksPlaceholder: string;
      };
      sections: {
        title: string;
        titlePlaceholder: string;
        content: string;
        contentPlaceholder: string;
        images: string;
        addImage: string;
        uploading: string;
        removeImageAria: string;
      };
      contact: {
        name: string;
        namePlaceholder: string;
        phone: string;
        phonePlaceholder: string;
        address: string;
        addressPlaceholder: string;
        hour: string;
        hourPlaceholder: string;
      };
    };
  };
  benefits: {
    saveFirst: string;
    add: string;
    empty: string;
    save: string;
    cancel: string;
    delete: string;
    unnamed: string;
    types: { ACCOMMODATION: string; DINNER: string; ACTIVITY: string };
    confirmationStatus: {
      PENDING: string;
      CONFIRMED: string;
      CANCELLED: string;
    };
    fields: {
      type: string;
      name: string;
      sortOrder: string;
      providerName: string;
      address: string;
      city: string;
      state: string;
      googleMapsUrl: string;
      customerVisibleNotes: string;
      internalNotes: string;
      confirmationStatus: string;
      reservationCode: string;
      photos: string;
    };
  };
}

/** Admin email campaigns: campaigns list (comparison view) and contacts. */
export interface EmailCampaignsAdminDict {
  tabs: { campaigns: string; contacts: string; segments: string };
  /** Keyed by `CampaignLocale`. */
  locales: { en: string; es: string };
  campaigns: {
    eyebrow: string;
    heading: string;
    newCampaign: string;
    errorLoad: string;
    notSent: string;
    noPromo: string;
    empty: { title: string; body: string };
    noMatches: string;
    searchPlaceholder: string;
    filters: {
      status: string;
      segment: string;
      allStatuses: string;
      allSegments: string;
    };
    /** `ariaSortBy` interpolates `{field}`. */
    sort: { ariaSortBy: string };
    columns: {
      campaign: string;
      promoCode: string;
      status: string;
      sentAt: string;
      clicks: string;
      conversions: string;
      revenue: string;
      actions: string;
    };
    actions: { view: string; edit: string; delete: string };
    /** `body` interpolates `{name}`. */
    delete: {
      title: string;
      body: string;
      confirm: string;
      deleting: string;
      cancel: string;
    };
    /** Keyed by `CampaignStatus`. */
    status: { DRAFT: string; PARTIAL: string; SENDING: string; SENT: string };
  };
  contacts: {
    eyebrow: string;
    heading: string;
    errorLoad: string;
    empty: string;
    searchPlaceholder: string;
    filters: {
      source: string;
      status: string;
      segment: string;
      allSources: string;
      allStatuses: string;
      allSegments: string;
    };
    columns: {
      email: string;
      name: string;
      source: string;
      segments: string;
      status: string;
      locale: string;
      createdAt: string;
      actions: string;
    };
    /** Keyed by `ContactSource`. */
    source: { FRIENDS_FAMILY: string; WAITLIST: string };
    /** Keyed by `ContactStatus`. */
    status: { BOUNCED: string; SUBSCRIBED: string; UNSUBSCRIBED: string };
    actions: {
      edit: string;
      resubscribe: string;
      resubscribing: string;
      resubscribeError: string;
    };
    /** Edit contact modal (name, language, segments). */
    edit: {
      title: string;
      name: string;
      locale: string;
      segments: string;
      segmentsHint: string;
      cancel: string;
      save: string;
      saving: string;
      saved: string;
      errors: {
        generic: string;
        invalid: string;
        invalidSegment: string;
        notFound: string;
      };
    };
    form: {
      title: string;
      description: string;
      email: string;
      name: string;
      locale: string;
      tags: string;
      tagsPlaceholder: string;
      segments: string;
      segmentsHint: string;
      submit: string;
      submitting: string;
      success: string;
      errors: {
        duplicate: string;
        generic: string;
        invalid: string;
        invalidEmail: string;
        invalidSegment: string;
      };
    };
  };
  segments: {
    eyebrow: string;
    heading: string;
    newSegment: string;
    errorLoad: string;
    empty: { title: string; body: string };
    /** Category label of the seeded, non-deletable segments. */
    systemLabel: string;
    columns: {
      name: string;
      members: string;
      subscribed: string;
      actions: string;
    };
    actions: { edit: string; delete: string };
    feedback: { created: string; saved: string; deleted: string };
    form: {
      createTitle: string;
      editTitle: string;
      systemHint: string;
      name: string;
      description: string;
      cancel: string;
      create: string;
      creating: string;
      save: string;
      saving: string;
      errors: {
        nameRequired: string;
        duplicate: string;
        invalid: string;
        notFound: string;
        generic: string;
      };
    };
    /** `body` interpolates `{name}`. */
    delete: {
      title: string;
      body: string;
      confirm: string;
      deleting: string;
      cancel: string;
      errors: {
        inUse: string;
        system: string;
        notFound: string;
        generic: string;
      };
    };
    /** Segment multi-select chips; `count` interpolates `{name}` and `{count}`. */
    picker: {
      loading: string;
      error: string;
      retry: string;
      empty: string;
      count: string;
    };
  };
  editor: {
    newEyebrow: string;
    newHeading: string;
    editEyebrow: string;
    contentHeading: string;
    audienceHeading: string;
    fields: {
      name: string;
      subject: string;
      preheader: string;
      title: string;
      body: string;
      bodyHint: string;
      ctaLabel: string;
      ctaUrl: string;
      ctaUrlPlaceholder: string;
      locale: string;
      segment: string;
      segmentHint: string;
    };
    create: string;
    creating: string;
    save: string;
    saving: string;
    saved: string;
    /** `tooLong` interpolates `{max}`. */
    validation: {
      required: string;
      tooLong: string;
      ctaUrl: string;
      ctaPair: string;
      segment: string;
      summary: string;
    };
    /** Templates interpolate `{code}`, `{n}`, `{amount}`, `{date}`, `{used}`, `{max}`. */
    promo: {
      label: string;
      placeholder: string;
      hint: string;
      lookup: string;
      lookingUp: string;
      notFound: string;
      inactive: string;
      error: string;
      rulesTitle: string;
      percentOff: string;
      amountOff: string;
      expires: string;
      noExpiry: string;
      uses: string;
      usesUnlimited: string;
      firstTimeOnly: string;
      anyCustomer: string;
      minimum: string;
      noMinimum: string;
    };
    delete: {
      button: string;
      confirmBody: string;
      confirm: string;
      deleting: string;
      cancel: string;
    };
  };
  detail: {
    eyebrow: string;
    errorLoad: string;
    notFound: string;
    backToList: string;
    /** Interpolates `{date}`. */
    sentOn: string;
  };
  preview: {
    heading: string;
    frameTitle: string;
    unsubscribeNote: string;
    testSend: string;
    testSending: string;
    /** Interpolates `{email}`. */
    testSent: string;
  };
  /**
   * `confirmBody` (plural) interpolates `{count}`; `confirmBodyOne` is the single-recipient form.
   * `restrictedNote` interpolates `{count}` and `{total}`; summary templates `{status}`, `{sent}`, `{failed}`, `{total}`.
   */
  send: {
    heading: string;
    description: string;
    sendNow: string;
    retry: string;
    checking: string;
    confirmBody: string;
    confirmBodyOne: string;
    restrictedNote: string;
    retryBody: string;
    emptyAudience: string;
    confirm: string;
    sending: string;
    cancel: string;
    inProgress: string;
    summaryTitle: string;
    summary: string;
  };
  metrics: {
    eyebrow: string;
    heading: string;
    errorLoad: string;
    kpis: {
      sent: string;
      delivered: string;
      opens: string;
      clicks: string;
      conversions: string;
      revenue: string;
      discount: string;
    };
    /** Interpolates `{count}`. */
    rateHint: string;
    /** Interpolates `{shared}`. */
    conversionsHint: string;
    bounced: string;
    failed: string;
    opensNote: string;
    /** Interpolates `{count}`. */
    otherCurrency: string;
  };
  recipients: {
    heading: string;
    empty: string;
    columns: {
      email: string;
      name: string;
      status: string;
      opened: string;
      clicked: string;
      purchased: string;
    };
    yes: string;
    no: string;
    /** Keyed by `CampaignSendStatus`. */
    status: {
      BOUNCED: string;
      DELIVERED: string;
      FAILED: string;
      QUEUED: string;
      SENT: string;
    };
  };
  /** Localized admin campaign API failures. */
  errors: {
    generic: string;
    validation: string;
    notFound: string;
    notEditable: string;
    invalidPromo: string;
    adminEmailMissing: string;
    notSendable: string;
    emptyAudience: string;
  };
}

/** Admin pages that record the payouts made to Trippers. Placeholders use {{name}}; counts use {n}. */
export interface AdminCommissionPayoutsDict {
  eyebrow: string;
  title: string;
  description: string;
  backToPayments: string;
  backToList: string;
  list: {
    count: string;
    errorLoad: string;
    empty: string;
    /** {{count}} and {{amount}}. */
    noAccount: string;
    open: string;
    /** {{name}}. */
    openLabel: string;
    columns: {
      tripper: string;
      payable: string;
      deductions: string;
      balance: string;
      paid: string;
      lastPayout: string;
      actions: string;
    };
  };
  detail: {
    errorLoad: string;
    notFound: string;
    retry: string;
    summary: { payable: string; deductions: string; balance: string };
    carryOver: string;
    nothingToPay: string;
    linesTitle: string;
    linesEmpty: string;
    deductionsHint: string;
    required: string;
    columns: {
      include: string;
      booking: string;
      role: string;
      kind: string;
      commission: string;
      paid: string;
      thisPayout: string;
    };
    kind: { FIRST: string; ADJUSTMENT: string; DEDUCTION: string };
    role: { LANDING: string; LINKED: string; REFERRER: string };
  };
  form: {
    title: string;
    methodLabel: string;
    method: { STRIPE: string; MERCURY: string };
    referenceLabel: string;
    referenceHint: string;
    dateLabel: string;
    totalLabel: string;
    submit: string;
    submitting: string;
    /** {{n}}. */
    selectedCount: string;
    selectedCountOne: string;
  };
  confirm: {
    title: string;
    /** {{total}}, {{tripper}}, {{method}} and {{reference}}. */
    body: string;
    confirm: string;
    cancel: string;
  };
  success: string;
  history: {
    title: string;
    empty: string;
    columns: {
      date: string;
      method: string;
      reference: string;
      total: string;
      recordedBy: string;
      items: string;
    };
    /** {{n}}. */
    items: string;
    itemsOne: string;
  };
  errors: {
    changed: string;
    notPositive: string;
    invalid: string;
    forbidden: string;
    notFound: string;
    saveFailed: string;
  };
}

export interface AdminPagesDict {
  home: {
    eyebrow: string;
    heading: string;
    roleToast: string;
    stats: {
      tripsSold: string;
      earnings: string;
      waitlist: string;
      xsedSignups: string;
    };
    pending: {
      eyebrow: string;
      heading: string;
      experiencesReview: string;
      tripsDestination: string;
      reviewsApproval: string;
      tripperProfilesReview: string;
    };
  };
  payments: {
    eyebrow: string;
    title: string;
    count: string;
    errorLoad: string;
    empty: string;
    /** Link to the Tripper payouts pages. */
    payoutsLink: string;
    columns: {
      paymentId: string;
      traveler: string;
      amount: string;
      status: string;
      provider: string;
      created: string;
    };
  };
  commissionPayouts: AdminCommissionPayoutsDict;
  experiences: {
    eyebrow: string;
    title: string;
    count: string;
    errorLoad: string;
    empty: string;
    emptyPending: string;
    columns: {
      experience: string;
      tripper: string;
      typeLevel: string;
      status: string;
      updated: string;
      actions: string;
    };
    status: {
      ACTIVE: string;
      DRAFT: string;
      INACTIVE: string;
      ARCHIVED: string;
      PENDING_REVIEW: string;
      PENDING_TRIPPER_REVIEW: string;
      featured: string;
      normal: string;
    };
    actions: {
      disable: string;
      enable: string;
      unfeature: string;
      delete: string;
      deleteTitle: string;
      deleteConfirmMessage: string;
      deleteBlocked: string;
      deleteFailed: string;
      feature: string;
      review: string;
      edit: string;
    };
    tabs: {
      all: string;
      pending: string;
    };
    filters: {
      allTypes: string;
      allLevels: string;
      clearFilters: string;
    };
    sort: {
      ariaSortBy: string;
    };
    searchPlaceholder: string;
    selectAll: string;
    selectRow: string;
    lockedForSelection: string;
    bulkActions: {
      archiveSelected: string;
      confirmTitle: string;
      confirmBody: string;
      cancel: string;
      confirm: string;
      partialFailure: string;
    };
    review: {
      title: string;
      infoHeading: string;
      pricingHeading: string;
      pricePlaceholder: string;
      approve: string;
      reject: string;
      noteLabel: string;
      notePlaceholder: string;
      close: string;
      errorApprove: string;
      errorReject: string;
      errorPricing: string;
    };
  };
  blog: {
    eyebrow: string;
    title: string;
    count: string;
    errorLoad: string;
    empty: string;
    emptyPending: string;
    columns: {
      post: string;
      tripper: string;
      level: string;
      travelType: string;
      status: string;
      updated: string;
      actions: string;
    };
    status: {
      DRAFT: string;
      PENDING_REVIEW: string;
      PENDING_TRIPPER_REVIEW: string;
      PUBLISHED: string;
    };
    actions: {
      review: string;
      edit: string;
      delete: string;
      deleteTitle: string;
      deleteConfirm: string;
      lockedForDeletion: string;
    };
    tabs: {
      all: string;
      pending: string;
    };
    filters: {
      allExperiences: string;
      allTravelTypes: string;
      clearFilters: string;
      searchPlaceholder: string;
      of: string;
      count: string;
    };
    bulkActions: {
      deleteSelected: string;
      confirmTitle: string;
      confirmBody: string;
      cancel: string;
      confirm: string;
      partialFailure: string;
    };
    table: {
      selectAll: string;
      selectRow: string;
    };
  };
  reviews: {
    eyebrow: string;
    title: string;
    count: string;
    errorLoad: string;
    empty: string;
    filters: {
      allStatuses: string;
      approved: string;
      unapproved: string;
      searchPlaceholder: string;
    };
    columns: {
      traveler: string;
      review: string;
      rating: string;
      status: string;
      tripper: string;
      tripId: string;
      created: string;
      actions: string;
    };
    status: {
      approved: string;
      pending: string;
      public: string;
      private: string;
    };
    actions: {
      unapprove: string;
      approve: string;
      hide: string;
      publish: string;
      showMore: string;
      showLess: string;
    };
    sort: {
      ariaAscending: string;
      ariaDescending: string;
      ariaSortBy: string;
    };
  };
  emailCampaigns: EmailCampaignsAdminDict;
  waitlist: {
    count: string;
    errorLoad: string;
    empty: string;
    columns: {
      name: string;
      email: string;
      joined: string;
      status: string;
      actions: string;
    };
    actions: {
      delete: string;
      deleting: string;
      invite: string;
      inviting: string;
      resend: string;
    };
    inviteStatus: { invited: string; expired: string };
    selectAll: string;
    selectRow: string;
    alreadyMemberBadge: string;
    bulkActions: {
      inviteSelected: string;
      deleteSelected: string;
      inviteConfirmTitle: string;
      inviteConfirmBody: string;
      deleteConfirmTitle: string;
      deleteConfirmBody: string;
      cancel: string;
      confirm: string;
      partialFailure: string;
    };
  };
  xsedNotifications: {
    count: string;
    errorLoad: string;
    empty: string;
    columns: { email: string; locale: string; joined: string; actions: string };
    actions: { delete: string; deleting: string };
  };
  settings: {
    eyebrow: string;
    heading: string;
    tabs: {
      users: string;
      waitlist: string;
      xsedNotifications: string;
      features: string;
    };
  };
  features: {
    xsedCampaign: {
      dateLabel: string;
      description: string;
      errorSave: string;
      invalidDate: string;
      save: string;
      savedNote: string;
      saving: string;
      title: string;
    };
    siteAccessGate: {
      errorLoad: string;
      errorSave: string;
      maintenanceHint: string;
      savedNote: string;
      stateOff: string;
      stateOn: string;
      toggleDescription: string;
      toggleLabel: string;
    };
    xsedWindowEnforcement: {
      errorLoad: string;
      errorSave: string;
      savedNote: string;
      stateOff: string;
      stateOn: string;
      toggleDescription: string;
      toggleLabel: string;
    };
  };
  tripRequests: {
    eyebrow: string;
    title: string;
    edit: string;
    errorLoad: string;
    empty: string;
    filters: {
      all: string;
      typeLabel: string;
      levelLabel: string;
      searchLabel: string;
      allStatuses: string;
      allTypes: string;
      allLevels: string;
      allPayments: string;
      noPayment: string;
      clearFilters: string;
      loading: string;
      of: string;
      count: string;
      searchPlaceholder: string;
      types: {
        solo: string;
        couple: string;
        family: string;
        group: string;
        honeymoon: string;
        paws: string;
        xsed: string;
      };
      levels: {
        essenza: string;
        "modo-explora": string;
        "explora-plus": string;
        bivouac: string;
        "atelier-getaway": string;
        xsed: string;
      };
    };
    columns: {
      traveler: string;
      origin: string;
      purchaseDate: string;
      tripDate: string;
      typeLevel: string;
      status: string;
      payment: string;
      actions: string;
    };
    sort: { ariaSortBy: string };
  };
}

export interface NotificationsDict {
  pageTitle: string;
  eyebrow: string;
  description: string;
  emptyState: string;
  emptyStateTitle: string;
  markRead: string;
  markAllRead: string;
  unreadBadge: string;
  unreadCount: string;
  actionView: string;
  actionReview: string;
  types: Record<string, string>;
  filters: {
    statusLabel: string;
    all: string;
    unread: string;
    read: string;
    of: string;
    count: string;
  };
  table: {
    selectAll: string;
    selectRow: string;
  };
  bulkActions: {
    deleteSelected: string;
    confirmTitle: string;
    confirmBody: string;
    confirm: string;
    cancel: string;
    partialFailure: string;
  };
  /** Empty-state copy shown when a status filter is active and matches nothing (distinct from the unfiltered `emptyState`). */
  emptyStateFiltered: string;
  /** Copy for the reading pane (split view) — empty/not-found/loading states and its action labels. */
  pane: {
    notFoundTitle: string;
    notFoundBody: string;
    loadError: string;
    /** aria-label for the reading-dialog's close (X) control. */
    closeAriaLabel: string;
    markUnread: string;
    delete: string;
    previous: string;
    next: string;
    deleteConfirmTitle: string;
    deleteConfirmBody: string;
  };
  /** Localized microcopy for pane action failures (mark read/unread, delete). */
  errors: {
    markReadFailed: string;
    markUnreadFailed: string;
    deleteFailed: string;
  };
}

export interface TripReviewDict {
  buttonLabel: string;
  title: string;
  ratingLabel: string;
  feedbackPlaceholder: string;
  submit: string;
  cancel: string;
  success: string;
  emailHintTitle: string;
  emailHint: string;
}

export interface TripItineraryDict {
  title: string;
  backToTrip: string;
  day: string;
  emptyTitle: string;
  emptyDescription: string;
  noExperience: string;
  inclusions: string;
  exclusions: string;
  documentsTitle: string;
  documentsNote: string;
  /** Rendered instead of `documentsNote` when `trip.status === "CANCELLED"` (ADR-6 widening). */
  documentsCancelledNote: string;
  documentsEmpty: string;
  preRevealTitle: string;
  preRevealDescription: string;
  view: string;
  download: string;

  /** Redesigned traveler trip-details surface (design.md ADR-1..ADR-8). Every
   * value here is destination/region-agnostic — only interpolated real trip
   * data may vary per trip (spec: "No Destination-Specific Wording"). */
  hero: {
    eyebrowRevealed: string;
    eyebrowCompleted: string;
    eyebrowCancelled: string;
    /** Shown pre-reveal (`status === "CONFIRMED"`) — never paired with the
     * real destination or photo, which stay hidden until reveal. */
    eyebrowConfirmed: string;
    destinationFallback: string;
    /** Interpolated with {{nights}}. */
    subtitle: string;
    /** Interpolated with {{n}}. */
    travelers: string;
    /** Interpolated with {{n}}. */
    departsInDays: string;
    departsToday: string;
    /** Revealed-hero eyebrow, followed by " / {country}" when known. */
    eyebrowNextStory: string;
    /** Revealed-hero button that scrolls to the trip guide below. */
    explore: string;
    /** Revealed-hero caption, bottom right. */
    firstLook: string;
  };
  essentials: {
    lengthLabel: string;
    /** Interpolated with {{n}}. */
    nightsValue: string;
    /** Interpolated with {{n}}. */
    daysSub: string;
    partyLabel: string;
    /** Interpolated with {{n}}. */
    paxValue: string;
    originLabel: string;
    travelTypeLabel: string;
    /** Keyed by `TripRequest.type`: solo/couple/family/group/honeymoon/paws. */
    travelTypeValues: {
      solo: string;
      couple: string;
      family: string;
      group: string;
      honeymoon: string;
      paws: string;
    };
  };
  itinerary: {
    eyebrow: string;
    heading: string;
    lede: string;
  };
  /* No `privacyNote` key here: the design's i18n plan listed one, but the
   * doc-note banner keeps using the existing flat `documentsNote` /
   * `documentsCancelledNote` (TripDocumentsSection's copy contract is
   * unchanged per design.md's File Changes table and Testing Strategy,
   * which both assert on `documentsCancelledNote`). Adding a second,
   * unused key for the same banner would be dead dictionary content. */
  documents: {
    eyebrow: string;
    heading: string;
    lede: string;
  };
  support: {
    heading: string;
    body: string;
    cta: string;
    messageLabel: string;
    messagePlaceholder: string;
    send: string;
    sending: string;
    cancel: string;
    close: string;
    successTitle: string;
    successBody: string;
    errorGeneric: string;
  };
  footer: {
    /** Interpolated with {{tripId}} and {{date}}. Rendered only when `destinationRevealedAt` exists. */
    line: string;
  };
  /** Prototype guide blocks below the revealed hero (TripGuide). Static copy for now. */
  guide: {
    /** Rendered with `white-space: pre-line`; `\n` breaks lines. */
    titleLead: string;
    titleAccent: string;
    /** Rendered with `white-space: pre-line`; `\n` breaks lines. */
    lead: string;
    body: string;
    /** Photo caption after "{PLACE}, {COUNTRY} / ". */
    photoTagline: string;
    /** Marks guide copy that is still static, not trip data from the database. */
    placeholderTag: string;
    /** Link down to the trip-details strip (`#trip-details`). */
    routeLink: string;
    /** Carousel region label and arrow labels. */
    photosLabel: string;
    photoPrev: string;
    photoNext: string;
  };
  /** Bar under the revealed hero that replays the reveal (TriggerRevealAnimation). */
  revealReplay: {
    line: string;
    action: string;
    /** Link to the full trip-details page (/dashboard/trips/[id]). */
    details: string;
  };
  /** Compass + split-flap reveal gate shown over the hero on every visit (TripBoardReveal). */
  boardReveal: {
    eyebrow: string;
    /** Title before the underlined accent words. Rendered with `white-space: pre-line`. */
    titleLead: string;
    titleAccent: string;
    /** Rendered with `white-space: pre-line`; `\n` breaks lines. */
    body: string;
    cta: string;
    micro: string;
    footer: string;
    stageTagline: string;
    /** Rendered with `white-space: pre-line`; `\n` breaks lines. */
    stageCaption: string;
    orientEyebrow: string;
    orientLine: string;
    boardCaption: string;
    boardCaptionFinal: string;
    skip: string;
    /** Screen-reader status while the sequence plays. */
    statusPlaying: string;
    /** Screen-reader status once revealed. Interpolated with {{destination}}. */
    statusRevealed: string;
  };
}

export interface AdminUserEditPageDict {
  publicProfile: { cta: string; hint: string; label: string };
  eyebrow: string;
  subtitle: string;
  backToUsers: string;
  save: string;
  saving: string;
  cancel: string;
  errorFallback: string;
  rolesPanel: {
    number: string;
    title: string;
    desc: string;
    travelerBase: string;
    travelerBaseHint: string;
    tripper: string;
    admin: string;
    commissionLabel: string;
    commissionPlaceholder: string;
    commissionError: string;
    referralCommissionLabel: string;
    referralCommissionHint: string;
  };
  tripperUrl: {
    label: string;
    placeholder: string;
    hint: string;
    changeWarning: string;
    invalid: string;
    taken: string;
    required: string;
  };
  pricingPanel: {
    number: string;
    title: string;
    desc: string;
    adminOnlyNote: string;
    levelHeader: string;
    notOffered: string;
    inheritPlaceholder: string;
    inheritedHint: string;
    resetCell: string;
    resetAll: string;
    invalidValue: string;
    notOfferedError: string;
    requiresTripperError: string;
  };
  notTripperNotice: {
    title: string;
    caption: string;
  };
  levels: {
    essenza: string;
    explora: string;
    "explora-plus": string;
    bivouac: string;
    atelier: string;
  };
}

export interface AdminBookingCostsDict {
  title: string;
  description: string;
  loading: string;
  loadFailed: string;
  retry: string;
  fields: {
    passedOnTaxes: string;
    transportation: string;
    hotel: string;
    activities: string;
    extras: string;
  };
  amountHint: string;
  internalNotes: string;
  internalNotesHint: string;
  manualFee: string;
  manualFeeHint: string;
  manualFeePendingHint: string;
  save: string;
  saving: string;
  saved: string;
  finalize: string;
  finalizing: string;
  finalizedBy: string;
  finalizedNoName: string;
  finalizedHint: string;
  paidHint: string;
  reopen: string;
  reopening: string;
  reopened: string;
  errors: {
    invalidAmount: string;
    saveFailed: string;
    costsFinal: string;
    commissionPaid: string;
    missingCosts: string;
    feeNotEditable: string;
    conflict: string;
    forbidden: string;
  };
}

export interface AdminBookingResultsDict {
  title: string;
  amountCharged: string;
  refunds: string;
  refundNotRecorded: string;
  netSales: string;
  margin: string;
  notAvailable: string;
  commission: string;
  baseMargin: string;
  baseNetSales: string;
  reasonBuyer: string;
  reasonSameAsLanding: string;
  reasonNoBase: string;
  pendingHint: string;
  states: {
    PENDING_CALCULATION: string;
    CALCULATED: string;
    PAYABLE: string;
  };
}

export interface AdminManualLandingDict {
  title: string;
  description: string;
  loading: string;
  loadFailed: string;
  retry: string;
  notEligible: string;
  setButton: string;
  changeButton: string;
  removeButton: string;
  searchLabel: string;
  searchPlaceholder: string;
  noResults: string;
  /** Interpolated with {{name}}. */
  confirmSetTitle: string;
  /** Interpolated with {{name}} and {{rate}}. */
  confirmSetBody: string;
  confirmRemoveTitle: string;
  confirmRemoveBody: string;
  confirm: string;
  cancel: string;
  saving: string;
  saved: string;
  /** Interpolated with {{name}} and {{date}}. */
  setBy: string;
  /** Interpolated with {{date}}. */
  setByNoName: string;
  lockedHint: string;
  paidHint: string;
  feeByHand: string;
  refundsUnconfirmed: string;
  retryRefunds: string;
  retrying: string;
  refundsStillUnconfirmed: string;
  errors: {
    notPaid: string;
    collecting: string;
    frozenAtPayment: string;
    costsFinal: string;
    commissionPaid: string;
    tripperNotFound: string;
    conflict: string;
    forbidden: string;
    saveFailed: string;
  };
}

export interface AdminTripFulfillmentDict {
  /** Button shown when the trip itself could not be loaded. */
  retryLoad: string;
  commission: {
    eyebrow: string;
    title: string;
    description: string;
    frozenAt: string;
    landingTripper: string;
    linkedTripper: string;
    referrerTripper: string;
    none: string;
    rate: string;
    deletedAccount: string;
    stripeFee: string;
    feePending: string;
    feeUnsupportedCurrency: string;
    notFrozen: string;
    manual: AdminManualLandingDict;
    costs: AdminBookingCostsDict;
    results: AdminBookingResultsDict;
  };
  travelers: {
    eyebrow: string;
    title: string;
    description: string;
    /** Interpolated with {{count}} (expected travelers) and {{complete}}. */
    count: string;
    incomplete: string;
    missingRecords: string;
    extraRecords: string;
    dateOfBirth: string;
    reminder: {
      send: string;
      sending: string;
      dailyNote: string;
      sent: string;
      alreadyComplete: string;
      notEligible: string;
      rosterNeedsReview: string;
      failed: string;
      refreshFailed: string;
    };
    bookingHolder: string;
    adult: string;
    minor: string;
    name: string;
    idDocument: string;
    phone: string;
    email: string;
    notProvided: string;
    phoneNotCollected: string;
    documents: {
      title: string;
      description: string;
      traveler: string;
      nationalities: string;
      visas: string;
      status: string;
      onFile: string;
      missing: string;
      noVisas: string;
      schengenVisa: string;
      /** Interpolated with {{missing}} and {{total}}. */
      missingBadge: string;
      /** Interpolated with {{total}}. */
      completeBadge: string;
      confirm: {
        title: string;
        /** Interpolated with {{missing}} and {{total}}. */
        description: string;
        confirm: string;
        cancel: string;
      };
    };
  };
  eyebrow: string;
  /** Interpolated with {{userName}}. */
  title: string;
  back: string;
  contactTraveler: string;
  tripStatusLabel: string;
  tripTypeLabel: string;
  levelLabel: string;
  paymentLabel: string;
  revealsInLabel: string;
  /** Interpolated with {{days}}. */
  revealsInDays: string;
  /** Interpolated with {{hours}} and {{minutes}}. */
  revealsInHours: string;
  revealsInNow: string;
  revealedOnLabel: string;
  openInEditor: string;
  itineraryReferenceTitle: string;
  /** Interpolated with {{experience}}. */
  itineraryReferenceBadge: string;
  itineraryReferenceBody: string;
  itineraryEmpty: string;
  documentsTitle: string;
  documentsNote: string;
  documentsColumns: {
    document: string;
    country: string;
    uploaded: string;
    actions: string;
  };
  documentsEmpty: string;
  view: string;
  download: string;
  remove: string;
  removeConfirm: string;
  removing: string;
  addDocument: {
    title: string;
    label: string;
    labelPlaceholder: string;
    country: string;
    countryPlaceholder: string;
    countryUnresolved: string;
    file: string;
    fileHint: string;
    submit: string;
    submitting: string;
  };
  save: string;
  discard: string;
  saving: string;
  saved: string;
  contactModal: {
    title: string;
    /** Interpolated with {{userName}}. */
    description: string;
    subjectLabel: string;
    subjectPlaceholder: string;
    bodyLabel: string;
    bodyPlaceholder: string;
    /** Prefilled subject (Decision #4). */
    prefillSubject: string;
    /** Prefilled body. Interpolated with {{userName}}; \n\n separates paragraphs. */
    prefillBody: string;
    send: string;
    sending: string;
    cancel: string;
    close: string;
    successTitle: string;
    /** Interpolated with {{email}}. */
    successBody: string;
  };
  errors: {
    invalid_request: string;
    trip_load_failed: string;
    trip_not_found: string;
    file_too_large: string;
    unsupported_file_type: string;
    invalid_country: string;
    storage_unavailable: string;
    send_failed: string;
    generic: string;
  };
}

export interface TripRevealDict {
  // Page header
  pageTitle: string;
  pageDescription: string;
  // Pre-reveal (CONFIRMED)
  countdownTitle: string;
  countdownSubtitle: string;
  daysLabel: string;
  hoursLabel: string;
  minutesLabel: string;
  secondsLabel: string;
  pendingAssignment: string;
  // Not found / error
  notFoundTitle: string;
  notFoundDescription: string;
  backToDashboard: string;
  // Dashboard card links
  revealCountdown: string;
  revealDestination: string;
}

export interface ReviewFormDict {
  pageTitle: string;
  pageSubtitle: string;
  ratingLabel: string;
  titleLabel: string;
  titlePlaceholder: string;
  contentLabel: string;
  contentPlaceholder: string;
  submitButton: string;
  successTitle: string;
  successMessage: string;
  errorInvalidToken: string;
  errorAlreadySubmitted: string;
  errorGeneric: string;
}

export interface VerifyEmailPageDict {
  verifyingTitle: string;
  verifyingBody: string;
  successTitle: string;
  successBody: string;
  loginCta: string;
  errorTitle: string;
  reasonInvalid: string;
  reasonExpired: string;
  reasonUsed: string;
  reasonMissing: string;
}

/** Public campaign unsubscribe page (`/{locale}/unsubscribe`). */
export interface EmailUnsubscribeDict {
  eyebrow: string;
  title: string;
  body: string;
  confirmCta: string;
  pending: string;
  successTitle: string;
  successBody: string;
  invalidTitle: string;
  invalidBody: string;
  error: string;
  homeCta: string;
}

export interface ResetPasswordPageDict {
  title: string;
  subtitle: string;
  newPasswordLabel: string;
  newPasswordPlaceholder: string;
  confirmPasswordLabel: string;
  confirmPasswordPlaceholder: string;
  submitLabel: string;
  submitting: string;
  policyHint: string;
  mismatch: string;
  weakPassword: string;
  successTitle: string;
  successBody: string;
  loginCta: string;
  errorTitle: string;
  reasonInvalid: string;
  reasonExpired: string;
  reasonUsed: string;
  reasonMissing: string;
}

export interface TripperInviteAcceptDict {
  loadingTitle: string;
  loadingBody: string;
  errorTitle: string;
  reasonInvalid: string;
  reasonExpired: string;
  reasonUsed: string;
  reasonMissing: string;
  loginCta: string;
  grantedTitle: string;
  grantedBody: string;
  registerEyebrow: string;
  registerTitle: string;
  registerSubtitle: string;
  emailLockedNote: string;
  submitLabel: string;
  submitting: string;
  registerSuccessTitle: string;
  registerSuccessBody: string;
  registerErrorGeneric: string;
  /** Opening an account an admin prepared. `{name}` in `subtitle`. */
  activate: {
    eyebrow: string;
    title: string;
    subtitle: string;
    emailNote: string;
    submit: string;
    submitting: string;
    error: string;
    grantedBody: string;
    profileCta: string;
  };
  siteAccess: {
    grantedTitle: string;
    grantedBody: string;
    registerEyebrow: string;
    registerTitle: string;
    registerSubtitle: string;
    registerSuccessBody: string;
  };
}

export interface TripDetailDict {
  backToDashboard: string;
  notFoundTitle: string;
  notFoundDescription: string;
  destinationSorpresa: string;
  detailsTitle: string;
  /** One line per trip status for `TripStatusBar`; same keys as `status`. */
  statusDescriptions: TripDetailDict["status"];
  /** Eyebrow + heading of the "Your trip" setup summary card. */
  setupEyebrow: string;
  setupTitle: string;
  status: {
    DRAFT: string;
    SAVED: string;
    PENDING_PAYMENT: string;
    COLLECTING: string;
    CONFIRMED: string;
    REVEALED: string;
    COMPLETED: string;
    CANCELLED: string;
  };
  destinationRevealedTitle: string;
  viewRevelationAction: string;
  departureFromLabel: string;
  passengersLabel: string;
  datesLabel: string;
  nightsLabel: string;
  /** "{{n}} noches" — night count in the trip-details header. */
  nightsCount: string;
  filtersTitle: string;
  /** Shown when the traveler has no destinations to avoid saved. */
  avoidDestinationsEmpty: string;
  avoidDestinationsLabel: string;
  cityChipLabel: string;
  addonsTitle: string;
  reviewTitle: string;
  costsTitle: string;
  basePriceLabel: string;
  filtersCostLabel: string;
  addonsCostLabel: string;
  totalTripLabel: string;
  perPersonLabel: string;
  estimateNote: string;
  paymentInfoTitle: string;
  /** Payment card action: opens the Stripe receipt (PDF download there). */
  downloadReceipt: string;
  /** Payment card caption: "Pagado el {{date}} con {{provider}}". */
  paidOn: string;
  paymentStatus: {
    APPROVED: string;
    COMPLETED: string;
    PENDING: string;
    FAILED: string;
  };
  amountLabel: string;
  providerLabel: string;
  paymentIdLabel: string;
  dateLabel: string;
  timelineTitle: string;
  tripCreatedLabel: string;
  paymentConfirmedLabel: string;
  timelineDestinationRevealedLabel: string;
  tripCompletedLabel: string;
  timelineDepartureLabel: string;
  /** Timeline step states — the "Next step" tag is visible, the others are screen-reader text. */
  timelineDoneLabel: string;
  timelineCurrentLabel: string;
  timelineUpcomingLabel: string;
  actionsTitle: string;
  viewItineraryAction: string;
  tripInfoTitle: string;
  typeLabel: string;
  /** Keyed by `TripRequest.type`: solo/couple/family/group/honeymoon/paws/xsed. */
  typeValues: {
    solo: string;
    couple: string;
    family: string;
    group: string;
    honeymoon: string;
    paws: string;
    xsed: string;
  };
  levelLabel: string;
  excuseLabel: string;
  refineDetailsLabel: string;
  confirmedHint: string;
  revealedHint: string;
  /** Buyer's own nationalities and visas (their live profile), editable unless the trip is cancelled. */
  buyerDocuments: TripDetailBuyerDocumentsDict;
}

export interface TripDetailBuyerDocumentsDict {
  title: string;
  description: string;
  missingTitle: string;
  missingDescription: string;
  saveAction: string;
  savingAction: string;
  savedToast: string;
}

export interface DestinationAssignmentReminderDict {
  subject: string;
  preview: string;
  eyebrow: string;
  heading: string;
  body: string;
  clientLabel: string;
  tripIdLabel: string;
  deadlineLabel: string;
  urgency: string;
  notificationBody: string;
  cta: string;
}

/** In-app BOOKING_REVEALED notification copy (server-rendered into `Notification` rows). */
export interface TripRevealNotificationDict {
  title: string;
  body: string;
}

export interface TravelerDetailsReminderDict {
  subject: string;
  preview: string;
  eyebrow: string;
  heading: string;
  body: string;
  fillEmpty: string;
  cta: string;
}

export interface InviteTravelersDict {
  eyebrow: string;
  heading: string;
  subtitle: string;
  notifTitle: string;
  deadlineLabel: string;
  deadlineTitle: string;
  progressLabel: string;
  lockedBanner: string;
  supportLinkLabel: string;
  footnote: string;
  travelerLabel: string;
  adultTag: string;
  minorTag: string;
  fullNameLabel: string;
  fullNamePlaceholder: string;
  emailLabel: string;
  emailPlaceholder: string;
  idDocumentLabel: string;
  idDocumentPlaceholder: string;
  idDocumentPendingPlaceholder: string;
  dateOfBirthLabel: string;
  resendInviteAction: string;
  saveAction: string;
  lockedActionTitle: string;
  statusPending: string;
  statusInvited: string;
  statusComplete: string;
  invitedNote: string;
  inviteResentNote: string;
  minorFilledByBuyerNote: string;
  savedNote: string;
  incompleteError: string;
  saveErrorGeneric: string;
  sendInviteErrorGeneric: string;
  /** Buyer roster, adult row without a saved email. */
  inviteBadgeNoEmail: string;
  /** Buyer roster, invite emailed and not yet accepted. `{date}` placeholder. */
  inviteBadgeSent: string;
  /** Buyer roster, companion linked their account. */
  inviteBadgeJoined: string;
  /** Buyer roster, email saved but no invite went out (e.g. the send failed). */
  inviteBadgeNotSent: string;
  /** Companion view of the roster: title, intro, own-row tag and note on others. */
  companionHeading: string;
  companionSubtitle: string;
  companionYouTag: string;
  companionOtherNote: string;
  landingEyebrow: string;
  landingHeading: string;
  landingGreeting: string;
  landingSignupExplainer: string;
  landingSignupCta: string;
  /** Shown instead of the sign-up explainer when the invited address already has an account. */
  landingLoginExplainer: string;
  landingLoginCta: string;
  landingStep2Heading: string;
  landingConsentPrefix: string;
  landingConsentLinkLabel: string;
  landingConsentSuffix: string;
  landingSubmitLabel: string;
  landingSubmitting: string;
  landingRedirecting: string;
  landingSessionExpiredError: string;
  landingSuccessTitle: string;
  landingSuccessBody: string;
  landingErrorTitle: string;
  landingReasonInvalid: string;
  landingReasonExpired: string;
  landingReasonUsed: string;
  landingReasonEnded: string;
  /** `{maskedEmail}` placeholder, e.g. `j***@gmail.com`. */
  landingEmailMismatch: string;
  landingSwitchAccount: string;
  /** `{maskedEmail}` placeholder; shown on the sign-up wall instead of the full address. */
  landingEmailHint: string;
  /** `{maskedEmail}` placeholder; signed in with an unverified email, waiting for the verification link. */
  landingVerifyInbox: string;
  /** Unverified state: button that asks for a new verification email. */
  landingResendCta: string;
  /** Button label while the resend request is in flight. */
  landingResendPending: string;
  /** Resend succeeded. */
  landingResendSent: string;
  /** Resend refused (429): one email per minute. */
  landingResendCooldown: string;
  /** Resend refused (409): the account became verified meanwhile. */
  landingResendAlreadyVerified: string;
  /** Resend failed (server or network). */
  landingResendError: string;
  /** Buyer roster: shown on a joined row whose email is read-only. */
  emailLockedJoinedHint: string;
  landingConsentRequiredError: string;
  landingGenericError: string;
  savingAction: string;
}

/**
 * Site-wide tripper attribution copy (design ADR-8/ADR-9): the carousel's
 * non-offered-type fallback CTA, and the persistent tripper-vs-general
 * experiences banner + toggle. Copy is framed around *which experiences*
 * are shown (tripper-curated vs. Randomtrip's general catalog), never
 * around pricing — the underlying mechanism does affect price overrides,
 * but that's an implementation detail, not something surfaced to the
 * visitor. Kept as its own top-level section (not nested under `trippers`
 * or `journey`) since it's shared across the carousel, the layout-mounted
 * banner, and any future attribution-aware surface.
 */
export interface TripperAttributionDict {
  /** Fallback CTA/description shown on a carousel card for a type the attributed tripper doesn't offer. */
  visitRandomtripExperiences: string;
  /** Banner copy while browsing tripper-curated experiences. Contains a literal "{name}" placeholder. */
  bannerTripperModeMessage: string;
  /** Banner copy after switching to Randomtrip's general experiences. */
  bannerRandomtripModeMessage: string;
  /** Toggle label: tripper-curated experiences -> general Randomtrip experiences. */
  bannerSwitchToRandomtrip: string;
  /** Toggle label: general experiences -> back to the tripper's curated experiences. Contains a literal "{name}" placeholder. */
  bannerSwitchToTripper: string;
  /** Accessible label of the banner's close (dismiss) button. */
  bannerClose: string;
  /** Shown on the toggle while the mode change is in flight. */
  bannerSwitching: string;
}

/**
 * Copy for the generic image editor modal (`ImageEditorModal`) — shared by
 * every call site (tripper hero, avatar) regardless of mask shape, since the
 * upload/crop/zoom/save flow language is identical across both.
 */
/** Shared hint and error copy rendered by ImageUploadTile / ImageUploadTileGroup. */
export interface ImageUploadDict {
  formats: string;
  /** Interpolated with {width} and {height} (px). */
  minSize: string;
  copyright: string;
  tooSmall: string;
}

export interface ImageEditorDict {
  title: string;
  dropHint: string;
  dropHintDivider: string;
  chooseFile: string;
  zoomLabel: string;
  pickAnother: string;
  cancel: string;
  save: string;
  saving: string;
  uploadError: string;
}

/** Companion share checkout (`/checkout/share/[travelerId]`). `{name}` = organizer first name. */
export interface ShareCheckoutDict {
  /** `{max}` = most the companion may owe on top of their share. */
  disclaimer: string;
  disclaimerNoCost: string;
  title: string;
  description: string;
  amountLabel: string;
  deadline: string;
  loading: string;
  errorMessage: string;
  retry: string;
  paidTitle: string;
  paidDescription: string;
  closedTitle: string;
  closedDescription: string;
  toTrips: string;
}

export interface CurrencyDict {
  checkoutDisclaimer: string;
  /** Extra checkout note shown only for ARS. */
  cardTaxesNote: string;
}

/** Copy for the maintenance screen shown while the site gate is on. */
export interface MaintenanceDict {
  eyebrow: string;
  message: string;
  title: string;
}

/** Copy for the Tripper OS profile editor (`/dashboard/tripper/profile`). */
export interface TripperProfileEditorDict {
  aside: {
    reviewNoteBody: string;
    reviewNoteTitle: string;
    tips: Record<TripperProfileStepId, { body: string; title: string }>;
  };
  atlas: {
    addCta: string;
    addMeta: string;
    added: string;
    cancelEdit: string;
    edit: string;
    pickCity: string;
    updateCta: string;
    city: { hint: string; label: string; placeholder: string };
    country: { label: string; placeholder: string };
    countMany: string;
    countOne: string;
    countryOnly: string;
    duplicate: string;
    duplicateCountry: string;
    eyebrow: string;
    lead: string;
    listEmpty: string;
    pickCountry: string;
    title: string;
    countryMany: string;
    countryOne: string;
  };
  common: {
    idealSize: string;
    imageFormats: string;
    moveDown: string;
    moveUp: string;
    pickCountry: string;
    remove: string;
    requiredHint: string;
    uploading: string;
  };
  footer: {
    next: string;
    previous: string;
    review: string;
    stepOf: string;
  };
  header: {
    eyebrow: string;
    previewCta: string;
    submitChangesCta: string;
    submitCta: string;
    submittedCta: string;
    subtitle: string;
    title: string;
  };
  identity: {
    archetype: { empty: string; hint: string; label: string };
    city: { hint: string; label: string; placeholder: string };
    country: { label: string; placeholder: string };
    cover: {
      change: string;
      crop: string;
      hint: string;
      upload: string;
    };
    crop: {
      apply: string;
      cancel: string;
      hint: string;
      instructions: string;
    };
    eyebrow: string;
    headline: { hint: string; label: string };
    lead: string;
    name: { hint: string; label: string };
    portrait: {
      change: string;
      crop: string;
      hint: string;
      upload: string;
    };
    brandName: { hint: string; label: string };
    slug: {
      failed: string;
      invalid: string;
      label: string;
      prefix: string;
      rules: string;
      save: string;
      saved: string;
      saving: string;
      taken: string;
      warning: string;
    };
    title: string;
  };
  issues: {
    fields: Record<TripperProfileIssueField, string>;
    saveTitle: string;
    submitTitle: string;
    tooLong: string;
  };
  language: {
    done: string;
    failed: string;
    hint: string;
    languages: Record<Locale, string>;
    nothing: string;
    original: string;
    sourceLabel: string;
    tabs: string;
    translate: string;
    translateAgain: string;
    translating: string;
    translation: string;
  };
  media: {
    addCta: string;
    addLabel: string;
    eyebrow: string;
    item: {
      collapse: string;
      expand: string;
      invalidUrl: string;
      posterChange: string;
      posterHint: string;
      posterMissing: string;
      replaceVideo: string;
      show: string;
      titleHint: string;
      titleLabel: string;
      untitled: string;
      uploadVideo: string;
      urlHints: Record<TripperProfileMediaProvider, string>;
      urlLabels: Record<TripperProfileMediaProvider, string>;
    };
    itemsEmpty: string;
    itemsFootnote: string;
    itemsIntro: string;
    itemsMeta: string;
    lead: string;
    providers: Record<TripperProfileMediaProvider, string>;
    title: string;
  };
  nav: {
    completeLabel: string;
    completedCount: string;
    completedLabel: string;
    eyebrow: string;
    incompleteLabel: string;
    message: {
      active: string;
      allDone: string;
      missing: string;
      optional: string;
      optionalStep: string;
    };
    optionalLabel: string;
    scopeNote: string;
    steps: Record<TripperProfileStepId, { subtitle: string; title: string }>;
  };
  perspective: {
    affinities: {
      add: string;
      added: string;
      count: string;
      customLabel: string;
      customPlaceholder: string;
      duplicate: string;
      empty: string;
      full: string;
      hint: string;
      label: string;
      meta: string;
      noSuggestions: string;
      onlyChosen: string;
      translationLabel: string;
    };
    affinityOptions: Record<TripperProfileAffinity, string>;
    bioBody: { hint: string; label: string };
    bioLead: { hint: string; label: string };
    bioMore: {
      hint: string;
      label: string;
      note: string;
      toggle: string;
    };
    bioTitle: { hint: string; label: string };
    eyebrow: string;
    lead: string;
    title: string;
  };
  preview: {
    badge: string;
    desktop: string;
    devices: string;
    expand: string;
    heading: string;
    mobile: string;
    open: string;
    subtitle: string;
    title: string;
  };
  review: {
    noteFooter: string;
    noteTitle: string;
    lockedBody: string;
    lockedTitle: string;
    publishedChanges: string;
    withdraw: string;
  };
  status: {
    descriptions: Record<TripperProfileStatus, string>;
    labels: Record<TripperProfileStatus, string>;
    notSavedYet: string;
    saveDraft: string;
    saved: string;
    savedByRandomtrip: string;
    saving: string;
    unapprovedChanges: string;
    unsaved: string;
  };
  stories: {
    emptyBody: string;
    emptyCta: string;
    emptyTitle: string;
    eyebrow: string;
    finalBody: string;
    finalCta: string;
    finalEyebrow: string;
    finalTitle: string;
    growNoteBody: string;
    growNoteTitle: string;
    lead: string;
    maxReached: string;
    meta: string;
    next: string;
    noResults: string;
    orderTitle: string;
    pageInfo: string;
    previous: string;
    searchLabel: string;
    searchPlaceholder: string;
    title: string;
  };
  submitModal: {
    body: string;
    cancel: string;
    confirmLabel: string;
    eyebrow: string;
    submit: string;
    submitting: string;
    title: string;
  };
  toasts: {
    draftSaved: string;
    fileTooLarge: string;
    invalidFileType: string;
    saveConflict: string;
    saveFailed: string;
    saveInvalid: string;
    saveLocked: string;
    submitFailed: string;
    submitted: string;
    uploadFailed: string;
    withdrawFailed: string;
  };
  travelerTypes: {
    eyebrow: string;
    image: { change: string; hint: string };
    lead: string;
    title: string;
    types: Record<
      TripperProfileTravelerType,
      { label: string; product: string; tagline: string }
    >;
  };
}

/** Copy for the public Tripper profile (`/trippers/[slug]`, redesigned sections). */
export interface TripperPublicProfileDict {
  about: {
    affinitiesLabel: string;
    eyebrow: string;
  };
  atlas: {
    articles: string;
    aside: string;
    atlasEyebrow: string;
    countMany: string;
    countOne: string;
    countryMany: string;
    /** `{{country}}: {{places}}`, with the places already counted. */
    countryMarker: string;
    countryOne: string;
    credit: string;
    disclaimer: string;
    mapHint: string;
    empty: string;
    eyebrow: string;
    mapLabel: string;
    placeMany: string;
    placeOne: string;
    placesHint: string;
    readArticle: string;
    title: string;
    wholeCountry: string;
    zoomIn: string;
    zoomOut: string;
    zoomReset: string;
  };
  closing: { cta: string; eyebrow: string; payoff: string; title: string };
  faq: {
    aside: string;
    eyebrow: string;
    items: { answer: string; question: string }[];
    title: string;
  };
  hero: {
    aboutLink: string;
    collection: string;
    /** Description of the cover photo; takes {{name}}. */
    coverAlt: string;
    cta: string;
    eyebrow: string;
    portraitAlt: string;
  };
  journeys: {
    aside: string;
    /** Before "Randomtrip", on a type the Tripper has no active experience for. */
    byRandomtrip: string;
    byTripper: string;
    /** In place of the action, on a type the site has not launched yet. */
    comingSoon: string;
    ctas: Record<TripperProfileTravelerType, string>;
    /** Takes {{name}}, the full name. */
    eyebrow: string;
    taglines: Record<TripperProfileTravelerType, string>;
    /** Takes {{name}}, the first name. */
    title: string;
  };
  media: {
    aside: string;
    eyebrow: string;
    openProfile: string;
    original: string;
    play: string;
    playerTitle: string;
    providers: Record<TripperProfileMediaProvider, string>;
    stop: string;
    title: string;
  };
  stories: {
    aside: string;
    byline: string;
    editorialAside: string;
    editorialEyebrow: string;
    editorialTitle: string;
    eyebrow: string;
    minutes: string;
    read: string;
    title: string;
  };
  strip: { atlasLink: string; atlasText: string; label: string; promise: string; promiseTitle: string };
  mobileCta: { cta: string; text: string };
  subnav: {
    closeMenu: string;
    cta: string;
    label: string;
    links: { about: string; atlas: string; journeys: string; stories: string };
    menu: string;
    navLabel: string;
  };
}

/** Title + description for a page's `<title>`, meta description and share previews. */
export interface PageMetaCopy {
  description: string;
  title: string;
}

/** Pages whose metadata comes from `dict.pageMeta` via `staticPageMetadata`. */
export type PageMetaKey =
  "login" | "resetPassword" | "verifyEmail" | "accessInvite" | "travelerInvite" | "review" | "unsubscribe" | "xsedBook" | "checkout" | "shareCheckout" | "tripDestination" | "blogPreview" | "account" | "brandBook" | "uiComponents" | "sentryExample";

/** Copy used only inside JSON-LD structured data. */
export interface StructuredDataDict {
  breadcrumbHome: string;
}

export interface TripperProposalsDict {
  tripper: {
    title: string;
    description: string;
    loading: string;
    empty: string;
    error: string;
    retry: string;
    propose: string;
    proposing: string;
    unnamed: string;
    states: Record<"available" | "pending" | "approved" | "rejected", string>;
    refusals: Record<
      | "not_tripper"
      | "not_referred"
      | "already_tripper"
      | "already_pending"
      | "generic",
      string
    >;
  };
  admin: {
    tab: string;
    title: string;
    description: string;
    loading: string;
    empty: string;
    error: string;
    retry: string;
    /** Contains the `{name}` placeholder. */
    proposedBy: string;
    unknownProposer: string;
    unnamed: string;
    approve: string;
    reject: string;
    resend: string;
    working: string;
    inviteFailed: string;
    errors: Record<
      | "already_decided"
      | "already_tripper"
      | "not_found"
      | "not_approved"
      | "referrer_required"
      | "email_failed"
      | "generic",
      string
    >;
  };
}

export interface MarketingDictionary {
  pageMeta: Record<PageMetaKey, PageMetaCopy>;
  structuredData: StructuredDataDict;
  socialImport: import("./SocialImportCopy").SocialImportCopy;
  tripTransport: {
    ownCar: string;
  };
  designSystem: DesignSystemDict;
  pdfLayout: PdfLayoutCopy;
  analyticsConsent: {
    title: string;
    description: string;
    accept: string;
    reject: string;
    preferences: string;
    close: string;
  };
  experienceRoadmapPreview: ExperienceRoadmapPreviewCopy;
  xsedRoadmapPreview: ExperienceRoadmapPreviewCopy;
  documentPreview: {
    loading: string;
    loadingPage: string;
    error: string;
    retry: string;
    previous: string;
    next: string;
    page: string;
  };
  documentActions: {
    creating: string;
    loading: string;
    opening: string;
    reloading: string;
    saving: string;
    savePreview: string;
    attaching: string;
    replacing: string;
    deleting: string;
    refreshing: string;
  };
  documentDraftDelivery: {
    memoryNotice: string;
    storage_authorization: string;
    preview: string;
    saveFirst: string;
    attach: string;
    replace: string;
    confirmReplace: string;
    view: string;
    draft: string;
    attached: string;
    unpublished: string;
    reset: string;
    resetConfirm: string;
    attach_in_progress: string;
    attach_request_expired: string;
    attach_request_mismatch: string;
    replacement_required: string;
    replacement_mismatch: string;
    preview_conflict: string;
    attachment_missing: string;
    unavailable: string;
  };
  documentDraftPanel: {
    generate: string;
    sourceNote: string;
    delete: string;
    deleteConfirm: string;
    title: string;
    load: string;
    template: string;
    provider: string;
    none: string;
    create: string;
    pending: string;
    conflict: string;
    reload: string;
    error: string;
    saved: string;
  };
  documentWorkflow: {
    sourceLoading: string;
    sourceError: string;
    sourceNote: string;
    linkedDrafts: string;
    newDocument: string;
    privateDrafts: string;
    draftsNote: string;
    attachedDocuments: string;
    uploadExisting: string;
    chooseTemplate: string;
    editDocument: string;
    reviewDocument: string;
    savePreview: string;
    backToEditing: string;
    moreActions: string;
    emptyDrafts: string;
    refreshError: string;
    retry: string;
    metadata: string;
    booking: string;
    provider: string;
    route: string;
    content: string;
  };
  documentDraftEditor: {
    save: string;
    close: string;
    discard: string;
    note: string;
  };
  dinnerVoucherPreview: DinnerVoucherPreviewCopy;
  activityVoucherPreview: ActivityVoucherPreviewCopy;
  hotelVoucherPreview: HotelVoucherPreviewCopy;
  hotelVoucherForm: HotelVoucherFormCopy;
  xsedRoadmapPdf: XsedRoadmapPdfCopy;
  experienceRoadmapPdf: ExperienceRoadmapPdfCopy;
  dinnerVoucherPdf: DinnerVoucherPdfCopy;
  activityVoucherPdf: ActivityVoucherPdfCopy;
  hotelVoucherPdf: HotelVoucherPdfCopy;
  sentryExample: {
    title: string;
    description: string;
    browserButton: string;
    serverButton: string;
    issuesLink: string;
    status: {
      idle: string;
      running: string;
      browserDisabled: string;
      browserAttempted: string;
      browserFailed: string;
      serverDisabled: string;
      serverAttempted: string;
      serverFailed: string;
    };
  };
  errorFallback: {
    title: string;
    description: string;
    retry: string;
  };
  nav: {
    ariaLabelBitacoras: string;
    ariaLabelContact: string;
    ariaLabelExperiences: string;
    ariaLabelInspiration: string;
    ariaLabelLogo: string;
    ariaLabelNosotros: string;
    ariaLabelTripbuddy: string;
    ariaLabelTrippers: string;
    ariaLabelXsed: string;
    closeMenu: string;
    labelBitacoras: string;
    labelContact: string;
    labelExperiences: string;
    labelInspiration: string;
    labelNosotros: string;
    labelTrippers: string;
    labelTripbuddy: string;
    labelXsed: string;
    menuLabel: string;
    openMenu: string;
    selectLanguage: string;
    signIn: string;
    whatsApp: string;
  };
  navbarProfile: {
    adminDashboard: string;
    ariaOpenProfileMenu: string;
    dashboard: string;
    editProfile: string;
    newDrop: string;
    signOut: string;
    tripperOs: string;
  };
  common: {
    tableFilters: {
      all: string;
      clearFilters: string;
      count: string;
      errorLoad: string;
      experience: string;
      loading: string;
      of: string;
      retry: string;
      searchLabel: string;
      searchName: string;
      searchTitle: string;
      status: string;
      type: string;
    };
    siteName: string;
    pagination: {
      previous: string;
      next: string;
      /** Interpolated with {page} and {totalPages}. */
      pageOf: string;
    };
    backToTop: string;
    imageUpload: ImageUploadDict;
  };
  imageEditor: ImageEditorDict;
  adminXsed: AdminXsedDict;
  adminPages: AdminPagesDict;
  adminExperienceReview: {
    back: string;
    approve: string;
    reject: string;
    confirmReject: string;
    cancel: string;
    noteLabel: string;
    notePlaceholder: string;
    noteOptional: string;
    noteRequired: string;
    tripperNoteLabel: string;
    notifTitle: string;
    notifBody: string;
    priceSection: string;
    editExperience: string;
    sendToTripper: string;
    discardChanges: string;
    lockedBannerTitle: string;
    lockedBannerBody: string;
    approveConfirmTitle: string;
    approveConfirmBody: string;
    approveNotePlaceholder: string;
    rejectConfirmTitle: string;
    rejectConfirmBody: string;
    sendConfirmTitle: string;
    sendConfirmBody: string;
    sendNotePlaceholder: string;
    errorApprove: string;
    errorReject: string;
    errorStartEdit: string;
    errorLocked: string;
    errorSendToTripper: string;
    errorDiscard: string;
  };
  tripperExperienceReviewCopy: {
    approve: string;
    reject: string;
    errorApprove: string;
    errorReject: string;
  };
  adminBlogReview: {
    back: string;
    approve: string;
    reject: string;
    confirmReject: string;
    cancel: string;
    noteLabel: string;
    notePlaceholder: string;
    noteOptional: string;
    noteRequired: string;
    tripperNoteLabel: string;
    editPost: string;
    sendToTripper: string;
    discardChanges: string;
    lockedBannerTitle: string;
    lockedBannerBody: string;
    approveConfirmTitle: string;
    approveConfirmBody: string;
    approveNotePlaceholder: string;
    rejectConfirmTitle: string;
    rejectConfirmBody: string;
    sendConfirmTitle: string;
    sendConfirmBody: string;
    sendNotePlaceholder: string;
    errorApprove: string;
    errorReject: string;
    errorStartEdit: string;
    errorLocked: string;
    errorSendToTripper: string;
    errorDiscard: string;
  };
  tripperBlogReviewCopy: {
    approve: string;
    reject: string;
    noteLabel: string;
    errorApprove: string;
    errorReject: string;
  };
  experienceCard: ExperienceCardDict;
  xsedLevelCard: XsedLevelCardDict;
  xsedPage: XsedPageDict;
  xsedUnavailable: {
    heading: string;
    subheading: string;
    notifyLabel: string;
    backLabel: string;
  };
  xsedBook: XsedBookDict;
  xsedDropsPage: {
    description: string;
    /** Sentence-case `<title>` copy; the visible hero title stays all caps. */
    meta: { title: string };
    filterDate: string;
    filterOrderBy: string;
    loadMore: string;
    title: string;
    titleHighlight: string;
  };
  auth: {
    close: string;
    continueWithGoogle: string;
    createAccount: string;
    createAccountSubtitle: string;
    email: string;
    emailPlaceholder: string;
    emailTaken: string;
    fillAllFields: string;
    invalidCredentials: string;
    invalidEmail: string;
    loginFailed: string;
    loginSubtitle: string;
    nameLabel: string;
    namePlaceholder: string;
    nameRequired: string;
    orContinueWith: string;
    password: string;
    passwordMinLength: string;
    signIn: string;
    signUp: string;
    noAccount: string;
    haveAccount: string;
    loading: string;
    forgotPasswordSubject: string;
    forgotPasswordBody: string;
    notVerifiedTitle: string;
    notVerifiedBody: string;
    resendVerification: string;
    verificationResent: string;
    resending: string;
    registerCheckInbox: string;
    forgotSending: string;
    forgotSentGeneric: string;
    passwordPolicyHint: string;
    forgotPasswordLink: string;
    keepLoggedIn: string;
    referredByLabel: string;
    referredByPlaceholder: string;
    referredByNoneOption: string;
    referredByRequired: string;
  };
  verifyEmailPage: VerifyEmailPageDict;
  emailUnsubscribe: EmailUnsubscribeDict;
  resetPasswordPage: ResetPasswordPageDict;
  tripperInviteAccept: TripperInviteAcceptDict;
  home: {
    geoWelcome: {
      /** Toast shown by visitor country; `{country}` is replaced with the localized name. */
      message: string;
      /** Second line when the country's currency isn't USD; `{currency}` is the ISO code. */
      currencyNote: string;
    };
    hero: {
      accent: string;
      branding: { repeatText?: string; text: string };
      fallbackImage: string;
      primaryCta: { ariaLabel: string; href: string; text: string };
      scrollText: string;
      subtitle: string;
      title: string;
      videoSrc: string;
    };
    trustSignal: {
      sectionAriaLabel: string;
      curated: { description: string; title: string };
      trippers: { description: string; title: string };
      effortless: { description: string; title: string };
      discovery: { description: string; title: string };
    };
    homeInfo: {
      benefitsSteps: Array<{
        description: string;
        imageAlt: string;
        imageSrc: string;
        title: string;
      }>;
      ctaScrollTarget: string;
      ctaText: string;
      eyebrow: string;
      howItWorksSteps: Array<{
        description: string;
        imageAlt: string;
        imageSrc: string;
        title: string;
      }>;
      sectionAriaLabel: string;
      tabBenefitsLabel: string;
      tabHowLabel: string;
      title: string;
    };
    exploration: {
      buttonTrippers: string;
      comingSoonText: string;
      eyebrow: string;
      subtitle: string;
      tabs: Array<{
        disabled?: boolean;
        href?: string;
        id: string;
        label: string;
      }>;
      title: string;
      travelerTypes: Array<{ description: string; key: string; title: string }>;
      trippersHref: string;
      xsedIntro: {
        backgroundImage: string;
        ctaHref: string;
        ctaLabel: string;
        description: string;
        eyebrow: string;
        title: string;
      };
    };
    blog: {
      carouselSlideAriaLabel: string;
      eyebrow: string;
      subtitle: string;
      title: string;
      viewAll: { href: string; subtitle: string; title: string };
    };
    testimonials: {
      eyebrow: string;
      subtitle: string;
      title: string;
      viewFullReviewLabel: string;
    };
    partners: {
      title: string;
    };
    xsedHero: {
      backgroundImage: string;
      eyebrow: string;
      errorMessage: string;
      helper: string;
      inputLabel: string;
      inputPlaceholder: string;
      invalidEmailMessage: string;
      submitAriaLabel: string;
      submitLabel: string;
      submittingLabel: string;
      successMessage: string;
      title: string;
      videoSrc: string;
    };
    meta: {
      description: string;
      title: string;
    };
  };
  experiences: {
    /** Sentence-case `<title>` copy; the visible hero title stays all caps. */
    meta: { title: string };
    hero: {
      /** Handwritten (human-voice) line shown above the subtitle. */
      accent: string;
      branding: { repeatText?: string; text: string };
      fallbackImage: string;
      primaryCta: { ariaLabel: string; href: string; text: string };
      scrollText: string;
      subtitle: string;
      title: string;
      videoSrc: string;
    };
    travelTypeEyebrow: string;
    travelTypeSubtitle: string;
    travelTypeTabs: {
      couple: string;
      family: string;
      group: string;
      honeymoon: string;
      paws: string;
      solo: string;
    };
    travelTypeTitle: string;
  };
  trippers: {
    hero: {
      description: string;
      subtitle: string;
      title: string;
      videoSrc: string;
    };
    grid: {
      searchCardCta: string;
      searchCardDescription: string;
      searchCardTitle: string;
    };
    searchModal: {
      title: string;
      description: string;
      closeLabel: string;
      searchLabel: string;
      searchPlaceholder: string;
      noMatches: string;
      typeToSearch: string;
      viewProfile: string;
    };
    blogTeaser: {
      eyebrow: string;
      heading: string;
      viewAllButton: string;
    };
    meta: {
      description: string;
      title: string;
    };
    /** Public tripper profile/packages metadata; each value contains a literal "{{name}}" placeholder. */
    profileMeta: {
      description: string;
      packagesDescription: string;
      packagesOpenGraphDescription: string;
      packagesTitle: string;
    };
    /** Shared "tripper unavailable" copy — used by both the profile page and the journey flow. */
    unavailable: {
      ctaLabel: string;
      /** Contains a literal "{name}" placeholder interpolated at render time. */
      description: string;
      title: string;
    };
  };
  blogPage: {
    detail: {
      travel: string;
      breadcrumb: string;
      emptyBody: string;
      moreEyebrow: string;
      moreTitle: string;
      moreSubtitle: string;
      moreByTravelType: {
        couple: { eyebrow: string; subtitle: string; title: string };
        group: { eyebrow: string; subtitle: string; title: string };
        solo: { eyebrow: string; subtitle: string; title: string };
      };
      viewAll: string;
      exploreMore: string;
      testimonials: string;
      notFound: string;
      back: string;
    };
    backToProfile: string;
    emptySubtitle: string;
    emptyTitle: string;
    filters: {
      allOption: string;
      excuseLabel: string;
      excuseSubtitle: string;
      levelLabel: string;
      levelSubtitle: string;
      travelTypeLabel: string;
      travelTypeSubtitle: string;
      tripperLabel: string;
      tripperSubtitle: string;
    };
    heroDescription: string;
    heroTitleByTripper: string;
    heroTitleDefault: string;
    loadMore: string;
    /** Sentence-case `<title>` copy; the visible hero title stays all caps. */
    meta: { title: string };
    seenAll: string;
    share: {
      ariaLabel: string;
      linkCopied: string;
    };
  };
  packagesByType: {
    blogEyebrow: string;
    inspirationBanner: {
      buttonText: string;
      eyebrow: string;
      labelText: string;
      title: string;
    };
  };
  journey: {
    travelerTypeSubtitles: {
      solo: string;
      couple: string;
      group: string;
      family: string;
      honeymoon: string;
      paws: string;
    };
    completionLabels: {
      completed: string;
      incomplete: string;
    };
    /** Localized addon copy keyed by addon id. When present, overrides catalog title/descriptions. */
    addons?: Record<
      string,
      {
        category: string;
        longDescription: string;
        shortDescription: string;
        title: string;
      }
    >;
    contentTabs: Array<{
      id: string;
      label: string;
      substeps: Array<{
        description: string;
        id: string;
        title: string;
      }>;
    }>;
    hero: {
      description: string;
      subtitle: string;
      title: string;
    };
    mainContent: {
      addonsComingSoon: string;
      back: string;
      clearAll: string;
      completeBudgetAndExcuse: string;
      completeBudgetFirst: string;
      completeOriginFirst: string;
      customTripNoExcuseMessage: string;
      excuseLabel: string;
      excusePlaceholder: string;
      excuseCardCta: string;
      excuseStepDescription: string;
      experienceLabel: string;
      experiencePlaceholder: string;
      experienceStepDescription: string;
      selectTravelTypeFirst: string;
      noTripperExperiences: string;
      noLevelsAvailable: string;
      browseGeneralExperiences: string;
      extrasTabDescription: string;
      extrasTabTitle: string;
      next: string;
      processingCheckout: string;
      refineDetailsLabel: string;
      refineDetailsPlaceholder: string;
      refineDetailsOneSelected: string;
      refineDetailsCountSelected: string;
      refineDetailsStepDescription: string;
      photoCreditUnsplash: string;
      travelTypeLabel: string;
      travelTypePlaceholder: string;
      viewCheckout: string;
      /** Last-step button label for guests: it opens sign-in, not payment. */
      viewCheckoutGuest: string;
      viewSummary?: string;
    };
    detailsStep: {
      cityLabel: string;
      cityPlaceholder: string;
      countryLabel: string;
      countryPlaceholder: string;
      /** Hint under an origin field holding text that wasn't picked from the suggestions. */
      originPickFromList: string;
      datesLabel: string;
      datesPlaceholder: string;
      datesPicker?: {
        availableFromHint: string;
        clearAll: string;
        confirmDates: string;
        daysLabel: string;
        nightsLabel: string;
      };
      monthNames: string[];
      originLabel: string;
      originPlaceholder: string;
      paxLabel?: string;
      pax?: {
        adultsLabel: string;
        minorsLabel: string;
        petsLabel: string;
        ariaDecreaseAdults: string;
        ariaIncreaseAdults: string;
        ariaDecreaseMinors: string;
        ariaIncreaseMinors: string;
        ariaDecreasePets: string;
        ariaIncreasePets: string;
        adultsOne: string;
        adultsMany: string;
        minorsOne: string;
        minorsMany: string;
        petsOne: string;
        petsMany: string;
        breakdownSeparator: string;
      };
      transportLabel: string;
      transportPlaceholder: string;
      transportSelector: {
        anyLabel: string;
        ariaRankedTemplate: string;
        ariaUnrankedTemplate: string;
        help: string;
        hintOrder: string;
        hintTransfers: string;
        optionLabels: Record<string, string>;
        reset: string;
        statusDone: string;
        statusNextTemplate: string;
      };
    };
    preferencesStep: {
      addonsClearButton: string;
      addonsEmptyMessage: string;
      addonsHint: string;
      addonsLabel: string;
      addonsPlaceholder: string;
      addonsSaveButton: string;
      filterOptions: {
        accommodationType: {
          label: string;
          options: Array<{ key: string; label: string; tooltip?: string }>;
        };
        arrivePref: {
          label: string;
          options: Array<{ key: string; label: string }>;
        };
        climate: {
          label: string;
          options: Array<{ key: string; label: string }>;
        };
        departPref: {
          label: string;
          options: Array<{ key: string; label: string }>;
        };
        maxTravelTime: {
          label: string;
          options: Array<{ key: string; label: string }>;
        };
        transport: {
          label: string;
          options: Array<{ key: string; label: string }>;
        };
      };
      filtersLabel: string;
      filtersForm: {
        arrivePrefLabel: string;
        avoidGridButton: string;
        avoidGridEmpty: string;
        avoidGridLoading: string;
        avoidHint: string;
        avoidLabel: string;
        avoidSearchModal: {
          addButton: string;
          cancelButton: string;
          saveDestinationsButton: string;
          searchPlaceholder: string;
          selectedCountTemplate: string;
          selectedDestinationsHeading: string;
          title: string;
        };
        clearButton: string;
        climateLabel: string;
        departPrefLabel: string;
        filterOptions: {
          accommodationType: {
            label: string;
            options: Array<{ key: string; label: string; tooltip?: string }>;
          };
          arrivePref: {
            label: string;
            options: Array<{ key: string; label: string }>;
          };
          climate: {
            label: string;
            options: Array<{ key: string; label: string }>;
          };
          departPref: {
            label: string;
            options: Array<{ key: string; label: string }>;
          };
          maxTravelTime: {
            label: string;
            options: Array<{ key: string; label: string }>;
          };
          transport: {
            label: string;
            options: Array<{ key: string; label: string }>;
          };
        };
        importantNote1: string;
        importantNote2: string;
        importantNote3: string;
        importantNote4: string;
        importantTitle: string;
        maxTravelTimeLabel: string;
        saveFiltersButton: string;
      };
      filtersSummaryAccommodation: string;
      filtersSummaryArrive: string;
      filtersSummaryClimate: string;
      filtersSummaryDefault: string;
      filtersSummaryDepart: string;
      filtersSummaryTime: string;
    };
    excuses: Array<{
      key: string;
      title: string;
      description: string;
    }>;
    /** Localized label/desc for each excuse's refine-detail options. Keyed by travelType then excuse key. */
    refineDetailOptions?: Record<
      string,
      Record<string, Array<{ key: string; label: string; desc: string }>>
    >;
    summary: {
      add: string;
      addonRemoveAria: string;
      addonsSection: string;
      addonsSectionCount: string;
      change: string;
      dateRangeTemplate: string;
      datesSection: string;
      detailRemoveAria: string;
      detailsSection: string;
      edit: string;
      emptyValue: string;
      experiencePerPerson: string;
      experienceSection: string;
      excuseSection: string;
      favoriteAmongTravelers: string;
      filterLabelAccommodation: string;
      filterLabelArrive: string;
      filterLabelAvoid: string;
      filterLabelClimate: string;
      filterLabelDepart: string;
      filterLabelTime: string;
      filterRemoveAria: string;
      filtersSection: string;
      filtersSectionCount: string;
      importantNote1: string;
      importantNote2: string;
      importantNote3: string;
      importantNote4: string;
      importantTitle: string;
      xsedImportantNote1: string;
      xsedImportantNote2: string;
      xsedImportantNote3: string;
      xsedImportantNote4: string;
      xsedImportantTitle: string;
      monthsShort: string[];
      noAddons: string;
      noDetails: string;
      noFilters: string;
      originSection: string;
      perPerson: string;
      totalUsd: string;
      travelTypeSection: string;
      transportSection: string;
      title: string;
    };
    checkout: {
      backToEdit: string;
      continueToPayment: string;
      paymentTitle: string;
      paymentMode: {
        title: string;
        description: string;
        totalOption: string;
        individualOption: string;
        emailsTitle: string;
        emailsHint: string;
        emailLabel: string;
        calculate: string;
        calculating: string;
        yourShareLabel: string;
        companionShareLabel: string;
        /** Under the organizer's share when one minor travels; their share is the organizer's. */
        minorsIncludedOne: string;
        /** Same, for several minors; `{n}` = how many. */
        minorsIncludedOther: string;
        disclaimer: string;
        disclaimerRequired: string;
        emailsInvalid: string;
        calculateFirst: string;
      };
      paymentBack: string;
      paymentSubmit: string;
      paymentProcessing: string;
      paymentLoading: string;
      paymentLoadError: string;
      reviewTripDates: string;
      paymentRetry: string;
      paymentFailed: string;
      freeNote: string;
      freeConfirm: string;
      freeProcessing: string;
      freeConfirmFailed: string;
      contactCityLabel: string;
      contactCountryLabel: string;
      contactCountryPlaceholder: string;
      contactEmailHelper: string;
      contactEmailLabel: string;
      contactIdDocumentLabel: string;
      contactNameLabel: string;
      contactPhoneLabel: string;
      contactStateLabel: string;
      contactStreetLabel: string;
      contactTitle: string;
      contactZipCodeLabel: string;
      travelDocumentsTitle: string;
      travelDocumentsDescription: string;
      errors: {
        invalidDates: string;
        connectionTryAgain: string;
        originRequired: string;
        sessionLoading: string;
        signInToCheckout: string;
        saveTripFailed: string;
        idDocumentRequired: string;
        loadTripFailed: string;
        loadTripsFailed: string;
        nationalitiesRequired: string;
        noTripFound: string;
        noTripToContinue: string;
        noValidSession: string;
        saveTravelDocumentsFailed: string;
        saveUserFailed: string;
        updateTripFailed: string;
        promo: Record<PromoRejectionReason, string>;
      };
      addonsPerPersonLabel: string;
      filterFeeLabel: string;
      filterFeeLine: string;
      filterFeeLineFirstFree: string;
      filterFeeLineNone: string;
      filterFeePaxLine: string;
      formDescription: string;
      formTitle: string;
      itemsDescription: string;
      itemsTitle: string;
      loginToContinue: string;
      payButton: string;
      payProcessingButton: string;
      paxLabel: string;
      paxSelectAria: string;
      perPersonSectionTitle: string;
      processingPayment: string;
      summaryHeroPriceCaption: string;
      subtotalLabel: string;
      subtotalPerPersonLabel: string;
      promoTriggerTitle: string;
      promoTriggerHint: string;
      promoTitle: string;
      promoPlaceholder: string;
      promoApply: string;
      promoClose: string;
      promoRemove: string;
      totalLabel: string;
      travelDetailsTitle: string;
      travelersAdultsMany: string;
      travelersAdultsOne: string;
      travelersBreakdownSeparator: string;
      travelersMany: string;
      travelersMinorsMany: string;
      travelersMinorsOne: string;
      travelersModalAriaDecreaseAdults: string;
      travelersModalAriaDecreaseMinors: string;
      travelersModalAriaDecreaseRooms: string;
      travelersModalAdults: string;
      travelersModalDone: string;
      travelersModalMinors: string;
      travelersModalRooms: string;
      travelersModalSaving: string;
      travelersModalAriaIncreaseAdults: string;
      travelersModalAriaIncreaseMinors: string;
      travelersModalAriaIncreaseRooms: string;
      travelersOne: string;
      travelersRoomsMany: string;
      travelersRoomsOne: string;
      travelersTileTitle: string;
      travelTypeTitleSeparator: string;
      volverButton: string;
    };
    userBadge: {
      levelLabel: string;
      levels: {
        adventurer: string;
        beginner: string;
        explorer: string;
        nomad: string;
        randomtripper: string;
      };
    };
    tripperBadge: {
      curatedBy: string;
      byTripper: string;
      /** Shown on a carousel card in place of the tripper badge when the attributed tripper doesn't offer this type/level — it's still bookable, just priced/fulfilled by Randomtrip directly. */
      byRandomtrip: string;
      /** Badge on the featured level card. */
      mostChosen: string;
    };
    userNamePlaceholder: string;
    meta: {
      description: string;
      title: string;
      /** Share title when `?travelType=` is known; `{type}` is the localized type label. */
      typeTitle: string;
    };
  };
  confirmation: {
    hero: {
      description: string;
      subtitle: string;
      title: string;
    };
    page: {
      resultTitle: string;
      resultDescription: string;
      verifyingTitle: string;
      pendingTitle: string;
      pendingDescription: string;
      verificationError: string;
      missingPayment: string;
      checkPaymentStatus: string;
      paymentNotCompleted: string;

      body: string;
      ctaBackToJourney: string;
      ctaHome: string;
      ctaMyTrips: string;
      ctaReveal: string;
      departingFromLabel: string;
      errorTitle: string;
      experienceCaptionLabel: string;
      revealCountdownLabel: string;
      revealedLabel: string;
      saveTravelersAction: string;
      savingTravelersAction: string;
      totalPaidLabel: string;
      messageApproved: string;
      messageGeneric: string;
      messagePending: string;
      metaDescription: string;
      retry: string;
      title: string;
      calendarEventDescription: string;
      receiptLink: string;
      xsedBody: string;
      xsedExperienceLabel: string;
      xsedPerPerson: string;
      xsedReferenceLabel: string;
      xsedTitle: string;
      xsedTripTypeLabel: string;
    };
  };
  paymentFailure: {
    body: string;
    ctaBackToJourney: string;
    ctaHome: string;
    ctaMyTrips: string;
    ctaTryAgain: string;
    metaDescription: string;
    subtitle: string;
    title: string;
  };
  paymentPending: {
    body: string;
    ctaBackToJourney: string;
    ctaHome: string;
    ctaMyTrips: string;
    metaDescription: string;
    subtitle: string;
    title: string;
  };
  footer: {
    ariaFacebook: string;
    ariaInstagram: string;
    ariaLinkedin: string;
    ariaTwitter: string;
    contact: string;
    contactTitle: string;
    cookiePolicy: string;
    copyright: string;
    entityAddress: string;
    entityNotice: string;
    faq: string;
    group: string;
    family: string;
    honeymoon: string;
    howItWorks: string;
    inspiration: string;
    legalTitle: string;
    about: string;
    paws: string;
    privacyPolicy: string;
    quickLinksTitle: string;
    refundPolicy: string;
    solo: string;
    couple: string;
    support: string;
    tagline: string;
    termsOfService: string;
    travelersTitle: string;
  };
  emailSignatures: {
    copiedToast: string;
    copyButton: string;
    copyErrorToast: string;
    copyOption1AriaLabel: string;
    copyOption2AriaLabel: string;
    hero: {
      description: string;
      eyebrow: string;
      title: string;
    };
    introParagraphs: string[];
    meta: {
      description: string;
      openGraphDescription: string;
      openGraphTitle: string;
      title: string;
    };
    option1Description: string;
    option1Title: string;
    option2Description: string;
    option2Title: string;
    previewHeading: string;
  };
  legalCookies: LegalDocumentDict;
  faqPage: {
    hero: {
      description: string;
      eyebrow: string;
      title: string;
    };
    meta: {
      description: string;
      openGraphDescription: string;
      openGraphTitle: string;
      title: string;
    };
    block: {
      description: string;
      eyebrow: string;
      items: Array<{ answer: string; question: string }>;
      title: string;
    };
  };
  legalPrivacy: LegalDocumentDict;
  legalRefund: LegalDocumentDict;
  legalTerms: LegalDocumentDict;
  aboutUs: {
    cta: {
      buttonAriaLabel: string;
      buttonText: string;
      subtitle: string;
      title: string;
    };
    curators: {
      eyebrow: string;
      items: Array<{
        bio: string;
        img: string;
        linkedin?: string;
        name: string;
        role: string;
        tagline?: string;
      }>;
      linkedinAriaLabel: string;
      sectionTitle: string;
      subtitle: string;
    };
    faq: {
      description: string;
      eyebrow: string;
      items: Array<{ answer: string; question: string }>;
      title: string;
    };
    founder: {
      imageAlt: string;
      p1: string;
      p2: string;
      sectionTitle: string;
    };
    hero: {
      eyebrow: string;
      fallbackImage: string;
      primaryCta: { ariaLabel: string; href: string; text: string };
      subtitle: string;
      title: string;
      videoSrc?: string;
    };
    meta: {
      description: string;
      openGraphDescription: string;
      openGraphTitle: string;
      title: string;
    };
    philosophy: {
      imageAlt: string;
      p1: string;
      p2: string;
      pills: string[];
      sectionTitle: string;
    };
    steps: {
      eyebrow: string;
      items: Array<{ description: string; key: string; title: string }>;
      sectionTitle: string;
      stepLabel: string;
    };
    trust: {
      backgroundImage: string;
      ctaAriaLabel: string;
      ctaLabel: string;
      headline: string;
      items: Array<{ title: string; description: string }>;
      subtitle: string;
    };
    presentTrippers: {
      ctaHref: string;
      ctaLabel: string;
      eyebrow: string;
      subtitle: string;
      title: string;
    };
    valueProps: {
      items: Array<{ copy: string; title: string }>;
      sectionTitle: string;
    };
  };
  contactPage: {
    contact: {
      email: string;
      heading: string;
      socialsHeading: string;
      socials: {
        facebook: string;
        instagram: string;
        linkedin: string;
        x: string;
      };
    };
    form: {
      attachment: string;
      attachmentHint: string;
      attachmentTooLarge: string;
      email: string;
      interest: string;
      interestOptions: {
        cancellation: string;
        collaboration: string;
        other: string;
        partnerships: string;
        trips: string;
      };
      message: string;
      name: string;
      removeAttachment: string;
      success: {
        description: string;
        title: string;
      };
      submit: string;
    };
    hero: {
      description: string;
      title: string;
    };
    intro: {
      p1: string;
      p2: string;
      p3: string;
      p4: string;
      title: string;
    };
    meta: {
      description: string;
      openGraphDescription: string;
      openGraphTitle: string;
      title: string;
    };
  };
  notFound: {
    contactUs: string;
    exploreSections: string;
    goHome: string;
    linkCouple: string;
    linkFamily: string;
    linkSolo: string;
    linkTrippers: string;
    metaDescription: string;
    metaTitle: string;
    needHelp: string;
    subtitle: string;
    tipLabel: string;
    tipText: string;
    title: string;
    viewPackages: string;
  };
  maintenance: MaintenanceDict;
  profile: {
    actionsAria: string;
    buttons: {
      cancel: string;
      editDetails: string;
      editProfile: string;
      modalCancel: string;
      modalSave: string;
      saveChanges: string;
      tripperProfile: string;
    };
    comingSoon: string;
    comingSoonDescription: string;
    /** Self-service account deactivation, in the Security tab. Soft-delete:
     * no data is destroyed, logging back in restores the account. */
    dangerZone: {
      title: string;
      hint: string;
      deleteButton: string;
      confirmTitle: string;
      cancel: string;
      confirming: string;
      error: string;
      blockedTitle: string;
      blockedActiveTrips: string;
      blockedOwnedExperiences: string;
      blockedAdmin: string;
    };
    header: {
      badgeActiveTraveler: string;
      badgeAdmin: string;
      badgeTripper: string;
      emailFallback: string;
      userFallback: string;
    };
    hero: {
      subtitle: string;
      title: string;
    };
    labels: {
      addressSection: string;
      avgRating: string;
      city: string;
      country: string;
      dislikes: string;
      email: string;
      interests: string;
      memberSince: string;
      tripperSince: string;
      name: string;
      phone: string;
      state: string;
      street: string;
      totalTrips: string;
      travelerType: string;
      zipCode: string;
      idNumber: string;
      issuingCountry: string;
      expiryDate: string;
      passportNumber: string;
      approvedVisas: string;
      approvedVisasHelper: string;
      noVisas: string;
      searchVisa: string;
      selectVisas: string;
      /** Label for the `SCHENGEN` visa zone code. */
      schengenVisa: string;
      nationalitiesHelper: string;
      noNationalities: string;
      selectNationalities: string;
      searchCountry: string;
      noCountryResults: string;
      /** Remove-chip aria label; `{country}` is replaced with the country name. */
      removeCountry: string;
    };
    modal: {
      confirmPassword: string;
      currentPassword: string;
      dislikes: string;
      dislikesPlaceholder: string;
      emailPlaceholder: string;
      interests: string;
      interestsPlaceholder: string;
      namePlaceholder: string;
      newPassword: string;
      passwordPlaceholder: string;
      tabPersonal: string;
      tabPreferences: string;
      tabSecurity: string;
      title: string;
      travelerType: string;
    };
    nav: {
      summary: string;
      personal: string;
      travelDocs: string;
      preferences: string;
      payments: string;
      security: string;
      tripperProfile: string;
      tripperOs: string;
    };
    personalSectionTitle: string;
    preferencesSectionTitle: string;
    tagList: {
      addAriaLabel: string;
      removeAriaLabel: string;
    };
    sections: {
      summary: string;
      travelDocs: string;
      payments: string;
      security: string;
      tripperProfile: string;
      tripperOs: string;
      nationalId: string;
      passport: string;
      nationalities: string;
    };
    toasts: {
      nameRequired: string;
      passwordError: string;
      passwordMinLength: string;
      passwordUpdated: string;
      passwordsMismatch: string;
      personalError: string;
      personalUpdated: string;
      preferencesError: string;
      preferencesUpdated: string;
      profileUpdated: string;
      saveError: string;
      avatarUploadError: string;
      avatarUploadSuccess: string;
      avatarFileTooLarge: string;
    };
    travelerTypes: {
      couple: string;
      family: string;
      group: string;
      honeymoon: string;
      paws: string;
      selectPlaceholder: string;
      solo: string;
    };
    tripperSections: {
      publicProfileCta: string;
      publicProfileDescription: string;
      tripperOsCta: string;
      tripperOsDescription: string;
    };
  };
  adminUsers: {
    editPage: AdminUserEditPageDict;
    actions: string;
    edit: string;
    editing: string;
    empty: string;
    errorFallback: string;
    headers: {
      actions: string;
      commission: string;
      joined: string;
      roles: string;
      status: string;
      tripperSlug: string;
      user: string;
    };
    modal: {
      admin: string;
      cancel: string;
      travelerBase: string;
      commissionError: string;
      commissionLabel: string;
      commissionPlaceholder: string;
      confirmDelete: string;
      delete: string;
      deleteError: string;
      deleting: string;
      errorFallback: string;
      roleSection: string;
      saveChanges: string;
      saving: string;
      tripper: string;
    };
    roles: {
      ADMIN: string;
      TRAVELER: string;
      TRIPPER: string;
    };
    usersCount: string;
    createTripper: {
      cta: string;
      title: string;
      description: string;
      nameLabel: string;
      emailLabel: string;
      submit: string;
      submitting: string;
      cancel: string;
      /** Keyed by the error the API answers with. */
      errors: { generic: string; invalid_email: string; invalid_name: string; user_exists: string };
    };
    invite: {
      activate: string;
      inviteTripper: string;
      inviting: string;
      resend: string;
    };
    inviteStatus: { notSent: string; invited: string; expired: string };
    searchPlaceholder: string;
    selectAll: string;
    selectRow: string;
    lockedForSelectionSelf: string;
    bulkActions: {
      deleteSelected: string;
      confirmTitle: string;
      confirmBody: string;
      typeToConfirmLabel: string;
      typeToConfirmPlaceholder: string;
      cancel: string;
      confirm: string;
      partialFailure: string;
    };
  };
  adminTripEditModal: {
    cancel: string;
    deleteCancel: string;
    deleteConfirm: string;
    deleteDeleting: string;
    deleteError: string;
    deleteHint: string;
    deleteTrip: string;
    description: string;
    destinationDerivedNote: string;
    destinationHelp: string;
    destinationLabel: string;
    destinationPlaceholder: string;
    details: {
      addons: string;
      avoidDestinations: string;
      dates: string;
      excuse: string;
      nightsPax: string;
      /** Value of the add-ons and avoided destinations rows when empty. */
      none: string;
      origin: string;
      payment: string;
      refineDetails: string;
      transport: string;
    };
    experienceLabel: string;
    experiencePlaceholder: string;
    experienceSectionTitle: string;
    noTripperNotice: string;
    revealPreview: {
      action: string;
      close: string;
      description: string;
      replay: string;
      title: string;
      unsaved: string;
    };
    saveChanges: string;
    saving: string;
    sectionDanger: string;
    sectionManageTrip: string;
    sectionSummary: string;
    statusLabel: string;
    title: string;
    tripStatus: {
      CANCELLED: string;
      COMPLETED: string;
      CONFIRMED: string;
      DRAFT: string;
      PENDING_PAYMENT: string;
      COLLECTING: string;
      REVEALED: string;
      SAVED: string;
    };
  };
  tripperBlogs: TripperBlogsDict;
  adminTripFulfillment: AdminTripFulfillmentDict;
  dashboard: DashboardDict;
  adminDashboard: AdminDashboardDict;
  travelerDashboard: TravelerDashboardDict;
  tripperProposals: TripperProposalsDict;
  tripperDashboard: TripperDashboardDict;
  tripperProfilePage: TripperProfilePageDict;
  tripperProfileEditor: TripperProfileEditorDict;
  tripperProfileReview: TripperProfileReviewDict;
  tripperPublicProfile: TripperPublicProfileDict;
  tripperExperiences: TripperExperiencesDict;
  tripperEarnings: TripperEarningsDict;
  tripperReviews: TripperReviewsDict;
  unauthorized: UnauthorizedPageDict;
  notifications: NotificationsDict;
  tripReview: TripReviewDict;
  tripItinerary: TripItineraryDict;
  tripReveal: TripRevealDict;
  reviewForm: ReviewFormDict;
  inviteTravelers: InviteTravelersDict;
  shareCheckout: ShareCheckoutDict;
  destinationAssignmentReminder: DestinationAssignmentReminderDict;
  tripRevealNotification: TripRevealNotificationDict;
  travelerDetailsReminder: TravelerDetailsReminderDict;
  manualTravelerDetailsReminder: TravelerDetailsReminderDict;
  tripDetail: TripDetailDict;
  tripperAttribution: TripperAttributionDict;
  currency: CurrencyDict;
}
