export const industries = {
  "b2b-manufacturing": "B2B manufacturing",
  skincare: "Beauty & skincare",
  "construction-roofing": "Construction & roofing",
  "debt-recovery": "Debt recovery",
  fashion: "Fashion & accessories",
  fitness: "Fitness",
  hospitality: "Hospitality & architecture",
  jewelry: "Jewelry",
  "luxury-travel": "Luxury travel",
  "mental-health": "Mental health & wellness",
  "real-estate": "Real estate",
  "sales-training": "Sales training",
} as const;

export type Industry = keyof typeof industries;

type PortfolioProject = {
  slug: string;
  title: string;
  industry: Industry;
  desc: string;
  alt: string;
  previewVideo?: string;
};

export const portfolioProjects: PortfolioProject[] = [
  {
    slug: "kiro-thermal-house",
    title: "KIRO Thermal House",
    industry: "hospitality",
    desc: "Scroll through five 4K multi-plane 2.5D parallax scenes of a Pacific cedar bathhouse, complete with physical wipe transitions and an interactive soaking reservation dialog.",
    alt: "KIRO Thermal House 2.5D parallax cover showing the monumental KIRO title tucked behind volcanic basalt stone above a mist-framed charred-cedar bathhouse",
    previewVideo: "/works/kiro-thermal-house-preview.mp4",
  },
  {
    slug: "amberlune",
    title: "AMBERLUNE",
    industry: "skincare",
    desc: "See how Golden Drop Serum looks on skin, compare the 30 mL bottle to a lip balm, and try the demo shopping bag.",
    alt: "Amberlune homepage with a golden serum drop suspended from a glass pipette beside the evening skincare headline",
    previewVideo: "/works/amberlune-preview.mp4",
  },
  {
    slug: "golden-hour-realty",
    title: "Golden Hour Realty",
    industry: "real-estate",
    desc: "Walk through four 2K architectural rooms of The Glass House with sliding entry doors, a private tour brief, valuation range, and a seven-slide buyer guide.",
    alt: "Golden Hour Realty architectural cover showing the Golden Hour title behind the flat roofline of The Glass House above a twilight reflecting pool",
    previewVideo: "/works/golden-hour-realty-preview.mp4",
  },
  {
    slug: "sivrenne",
    title: "SIVRENNE",
    industry: "jewelry",
    desc: "See how the Fold pendant sits with three necklines, take a closer look at the cuff and studs, and build a sample jewelry order.",
    alt: "SIVRENNE storefront introducing the Fold collection of silver jewelry",
    previewVideo: "/works/sivrenne-preview.mp4",
  },
  {
    slug: "isolara",
    title: "ISOLARA Private Journeys",
    industry: "luxury-travel",
    desc: "Plan a coastal stay around local food, time on the water, or scenic drives. Download the day-by-day itinerary to share with a travel advisor.",
    alt: "ISOLARA travel studio homepage showing a white villa above a turquoise bay",
    previewVideo: "/works/isolara-preview.mp4",
  },
  {
    slug: "slatewell-roofing",
    title: "Slatewell Roofing",
    industry: "construction-roofing",
    desc: "Compare one home's roof before and after replacement, watch the project film, and build a sample inspection request.",
    alt: "Slatewell Roofing homepage with the roof inspection film beside the headline",
  },
  {
    slug: "verane",
    title: "VERANE",
    industry: "fashion",
    desc: "I kept all four Cara colors on one product page so shoppers can compare finishes and check their selection in the bag.",
    alt: "VERANE storefront showing the cognac Cara handbag on a marble café table",
  },
  {
    slug: "sales-pro-impact",
    title: "Sales Pro Impact",
    industry: "sales-training",
    desc: "Explore the Territory Reset workbook and watch Tom Hagen coach equipment sales teams through territory planning and account prioritization.",
    alt: "Sales Pro Impact homepage showing the “Your number needs a plan” headline beside a territory planning worksheet",
  },
  {
    slug: "equilibrium-debt-recovery",
    title: "Equilibrium Debt Recovery",
    industry: "debt-recovery",
    desc: "Explore an independent website concept that helps businesses find the right recovery service for an unpaid invoice or rent arrears.",
    alt: "Equilibrium homepage concept with an unpaid-invoice enquiry and Alan Mills’s signed portrait",
  },
  {
    slug: "voltloop",
    title: "VOLTLOOP",
    industry: "fitness",
    desc: "Watch the resistance bands in action, preview a two-minute workout, and set your own work and rest intervals.",
    alt: "VOLTLOOP storefront showing three fabric resistance bands and their black carry pouch",
  },
  {
    slug: "quiet-harbor-therapy",
    title: "Quiet Harbor Therapy",
    industry: "mental-health",
    desc: "Explore what to ask before a first therapy visit, watch the illustrated harbor film, and save a personal list of questions for an introductory call.",
    alt: "Quiet Harbor Therapy homepage with a watercolor boat, dock, and distant lighthouse",
  },
  {
    slug: "corvane-precision",
    title: "CORVANE PRECISION",
    industry: "b2b-manufacturing",
    desc: "I put the machining film beside a sample quote brief so buyers can see how the part is made before describing their own.",
    alt: "CORVANE PRECISION homepage showing an end mill cutting an aluminum part",
  },
];

type EmailProject = {
  slug: string;
  title: string;
  label: string;
  desc: string;
  alt: string;
};

// Concept brands made for email design samples; each email's footer says so.
export const emailProjects: EmailProject[] = [
  {
    slug: "email-northvale",
    title: "Northvale Knit Co.",
    label: "Fashion · Product drop",
    desc: "A new-drop email for a knitwear brand: a photo-led hero, three colorways with prices, and a product list that stays compact on a phone.",
    alt: "Northvale email with three folded wool crewnecks stacked on an oak bench by a misty window",
  },
  {
    slug: "email-lumacoat",
    title: "Lumacoat",
    label: "Car care · Seasonal campaign",
    desc: "A winter campaign for a ceramic sealant: water beading on paint, three application steps, and a product block with an add-to-cart link.",
    alt: "Lumacoat email with water beads on frosted navy car paint above the headline Winter is hard on your paint",
  },
  {
    slug: "email-sivrenne-launch",
    title: "SIVRENNE Collection Launch",
    label: "Jewelry · Launch campaign",
    desc: "A collection launch for silver jewelry: a full-width opening photo, then the pendant, cuff and studs, each with its price and a link to the piece.",
    alt: "SIVRENNE launch email with the silver Fold pendant lying on deep blue silk",
  },
  {
    slug: "email-sivrenne-checkout",
    title: "SIVRENNE Saved Bag",
    label: "Jewelry · Abandoned checkout flow",
    desc: "A checkout reminder that shows the item left behind with its price, a button back to the bag, and a photo of how the pendant sits when worn.",
    alt: "SIVRENNE email asking Still thinking it over, Maya? above the saved Fold Pendant and its price",
  },
  {
    slug: "email-sivrenne-mothers-day",
    title: "SIVRENNE Mother’s Day",
    label: "Jewelry · Seasonal campaign",
    desc: "A gift guide with three pieces from $95 to $185, an order-by date, and a way for subscribers to skip Mother’s Day emails.",
    alt: "SIVRENNE Mother's Day email with a woman in a navy shirt wearing the silver Fold cuff",
  },
  {
    slug: "email-verane-back-in-stock",
    title: "VERANE Back in Stock",
    label: "Fashion · Back in stock flow",
    desc: "A restock alert for the Cara handbag in Oxblood, with one main button and an animated look at the other three colors.",
    alt: "VERANE email with a woman in a burgundy shirt holding the oxblood Cara handbag tied with a cream scarf",
  },
  {
    slug: "email-amberlune-first-drop",
    title: "AMBERLUNE First Drop",
    label: "Skincare · Post-purchase flow",
    desc: "A how-to email sent while the order is on its way: two steps for applying the serum, a link to the routine film, and a patch test reminder.",
    alt: "AMBERLUNE email with a golden serum drop falling from a glass dropper",
  },
];

export const FIGMA_DESIGN_SYSTEM_URL =
  "https://www.figma.com/design/l39XazvsHtEt2loyluEIeq?node-id=1-3";

type FigmaProject = {
  slug: string;
  title: string;
  label: string;
  desc: string;
  alt: string;
  href: string;
};

export const figmaProjects: FigmaProject[] = [
  {
    slug: "figma-solera-pdp",
    title: "Solera Botanicals Product Page",
    label: "E-Commerce · Desktop, Tablet & Mobile",
    desc: "Responsive skincare product page in Figma Auto Layout with bottle size options, subscription savings toggle, trust rows, and branded bottle photography.",
    alt: "Solera Botanicals Desktop product page in Figma showing the labeled Barrier Repair Serum bottle beside size options and an Add to Bag button",
    href: "https://www.figma.com/design/l39XazvsHtEt2loyluEIeq?node-id=2-2",
  },
  {
    slug: "figma-solera-signup",
    title: "Solera Botanicals Klaviyo Signup",
    label: "Klaviyo Webform · Desktop, Tablet & Mobile",
    desc: "Two-step email and SMS discount popup designed in Figma for Klaviyo opt-in campaigns with clear consent copy and overhead product flatlay art.",
    alt: "Solera Botanicals Klaviyo signup modal in Figma pairing the branded serum flatlay with email and mobile inputs",
    href: "https://www.figma.com/design/l39XazvsHtEt2loyluEIeq?node-id=2-169",
  },
  {
    slug: "figma-solera-email",
    title: "Solera Botanicals Welcome Email",
    label: "Klaviyo Flow · Desktop, Tablet & Mobile",
    desc: "Responsive 600px and mobile welcome email layout featuring a branded three-bottle banner, SOLERA15 discount code bar, and evening routine guide.",
    alt: "Solera Botanicals Klaviyo welcome email in Figma showing three branded bottles, welcome headline, and SOLERA15 discount callout",
    href: "https://www.figma.com/design/l39XazvsHtEt2loyluEIeq?node-id=2-238",
  },
  {
    slug: "figma-lumea-booking",
    title: "Lumea Aesthetics Booking Form",
    label: "Medspa Lead Gen · Desktop, Tablet & Mobile",
    desc: "Consultation booking landing page built for clinic conversions with segmented treatment focus controls, two-column scheduling form, and clinician proof.",
    alt: "Lumea Aesthetics medspa booking page in Figma with a consultation suite photo beside the private appointment form",
    href: "https://www.figma.com/design/l39XazvsHtEt2loyluEIeq?node-id=3-56",
  },
  {
    slug: "figma-crestline-solar",
    title: "Crestline Solar Quote Form",
    label: "Home Services · Desktop, Tablet & Mobile",
    desc: "Multi-step residential solar quote webform with electric bill tier selector, property inputs, and high-contrast marine navy and amber visual hierarchy.",
    alt: "Crestline Solar quote form in Figma showing a coastal solar home hero above a monthly electric bill estimator",
    href: "https://www.figma.com/design/l39XazvsHtEt2loyluEIeq?node-id=3-235",
  },
  {
    slug: "figma-pulsegrid-trial",
    title: "PulseGrid SaaS Trial Signup",
    label: "B2B SaaS · Desktop, Tablet & Mobile",
    desc: "B2B trial onboarding page pairing a 3D workspace visual and platform capability breakdown with a clean team-size selector and signup card.",
    alt: "PulseGrid SaaS trial signup page in Figma showing translucent 3D glass prisms beside a 14-day free trial form",
    href: "https://www.figma.com/design/l39XazvsHtEt2loyluEIeq?node-id=3-391",
  },
];
