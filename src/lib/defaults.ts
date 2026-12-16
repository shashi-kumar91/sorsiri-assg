import type {
  BrandMemory,
  BrandMode,
  Draft,
  Market,
  OutputFormat,
  Tone,
  WorkflowTemplate,
  WorkspaceBrief,
} from "./types";

export const FORMAT_META: Record<
  OutputFormat,
  { label: string; shortLabel: string; platform: "LinkedIn" | "X"; description: string; limit: number | null }
> = {
  linkedin: {
    label: "LinkedIn post",
    shortLabel: "LinkedIn",
    platform: "LinkedIn",
    description: "Structured narrative post with hook, paragraphs, and hashtags.",
    limit: 3000,
  },
  x: {
    label: "X post",
    shortLabel: "X",
    platform: "X",
    description: "Concise, sharp statement calibrated for a 280-character budget.",
    limit: 280,
  },
  website: {
    label: "Website section",
    shortLabel: "Website",
    platform: "LinkedIn",
    description: "Editorial hero headline, positioning lead, proof, and CTA.",
    limit: null,
  },
  hiring: {
    label: "Hiring note",
    shortLabel: "Hiring",
    platform: "LinkedIn",
    description: "Founder-led role announcement grounded in company story.",
    limit: null,
  },
};

export const MARKET_LIST: Market[] = ["Global", "India", "United Kingdom", "United States", "UAE"];

export const MARKET_SHORT: Record<Market, string> = {
  Global: "Global",
  India: "India",
  "United Kingdom": "UK",
  "United States": "US",
  UAE: "UAE",
};

export const TONE_LIST: Tone[] = ["Professional", "Conversational", "Thoughtful", "Bold"];

export const FORMAT_LIST: OutputFormat[] = ["linkedin", "x", "website", "hiring"];

export const MARKET_ANGLES: Record<Market, { line: string; short: string; cue: string; tags: string[] }> = {
  Global: {
    line: "For teams working across borders, the principle stays the same: keep human context attached to every piece of work.",
    short: "Built for teams operating across borders.",
    cue: "Cross-border clarity, neutral international phrasing, shared brand truth.",
    tags: ["#GlobalFirst", "#BrandStrategy"],
  },
  India: {
    line: "For Indian founders building for the world, that means global ambition without losing the nuance of your home market.",
    short: "Built in India for founders with global ambition.",
    cue: "Direct, ambitious, founder-grounded; respects India-to-global nuance.",
    tags: ["#IndianStartups", "#GlobalFirst"],
  },
  "United Kingdom": {
    line: "For UK teams, that means measured, considered communication that respects local nuance and avoids inflated claims.",
    short: "For UK teams that value clarity over noise.",
    cue: "Understated, precise, British-friendly restraint with zero hype.",
    tags: ["#UKBusiness", "#BrandStrategy"],
  },
  "United States": {
    line: "For US teams, that means a sharper narrative and faster iteration without handing your voice over to sameness.",
    short: "For US teams that want speed without sameness.",
    cue: "Outcome-led, crisp, decisive, clear positioning upfront.",
    tags: ["#Startups", "#BrandMemory"],
  },
  UAE: {
    line: "For teams across the UAE, that means one cohesive brand system that speaks thoughtfully across diverse cultures and channels.",
    short: "For UAE teams building across cultures.",
    cue: "Polished, cosmopolitan, relationship-aware, executive tone.",
    tags: ["#UAE", "#GlobalFirst"],
  },
};

export function getDefaultBrand(mode: BrandMode, nowIso = new Date().toISOString()): BrandMemory {
  if (mode === "presence") {
    return {
      mode: "presence",
      name: "Wishva Shah",
      role: "Founder & CEO, Sorsiri",
      description: "Brand strategist helping global-first founders communicate clearly and consistently.",
      positioning: "I turn founder knowledge into a clear, culturally aware brand system.",
      audience: "Founders and early-stage operators",
      voice: "Warm, direct and grounded in real experience",
      personality: "Thoughtful",
      products: "Presence OS, brand strategy and founder content systems",
      offers: "A 7-day freemium to discover your voice and build your brand playbook",
      markets: ["India", "United Kingdom"],
      wordsUse: ["founder voice", "context", "clarity", "momentum"],
      wordsAvoid: ["game-changing", "revolutionary", "10x", "synergy"],
      stories:
        "Fifteen years across branding, marketing and community; repeatedly watching teams lose context between briefs and tools.",
      proofPoints:
        "15+ years in brand and marketing; experience across 100+ countries through global rewards work.",
      updatedBy: "user",
      lastUpdatedFields: [],
      updatedAt: nowIso,
    };
  }

  return {
    mode: "global",
    name: "Sorsiri",
    role: "AI brand and content workspace",
    description:
      "Sorsiri remembers a company’s voice, context and offers so teams can create consistent content across platforms and markets.",
    positioning: "Human-fed, AI-powered brand intelligence that keeps context attached to every output.",
    audience: "Global-first founders and lean marketing teams",
    voice: "Clear, assured and culturally aware—never generic AI copy",
    personality: "Professional",
    products: "Presence OS for individuals and Global OS for businesses",
    offers: "A 7-day freemium, then flexible plans for personal or business brand systems",
    markets: ["India", "United Kingdom", "United States"],
    wordsUse: ["brand memory", "founder context", "market-aware", "human judgment"],
    wordsAvoid: ["one-click magic", "generic", "revolutionary", "fully automated"],
    stories:
      "Sorsiri began after its founder repeatedly moved the same brand context between briefs, documents and disconnected AI tools.",
    proofPoints:
      "Built by a team with 15+ years in branding and experience launching products across global markets.",
    updatedBy: "user",
    lastUpdatedFields: [],
    updatedAt: nowIso,
  };
}

export const FOUNDER_DRAFT: Draft = {
  title: "Your best ideas should not disappear between meetings.",
  body: `A founder’s clearest thinking often happens in the middle of the work.

In a customer call. A product decision. A lesson that only makes sense after you have lived it.

Presence OS gives those moments somewhere to go. It keeps the context, finds the idea worth sharing, and helps shape it into a post that still sounds like your founder voice.

Not more content for the sake of it. More clarity and momentum from your actual thinking.`,
  hashtags: ["#FounderBrand", "#BuildInPublic", "#Sorsiri"],
};

export const LAUNCH_DRAFT: Draft = {
  title: "Your brand context should travel with the work.",
  body: `We built Sorsiri around a simple frustration: every new channel, market and AI tool seemed to ask for the same brand briefing all over again.

Global OS changes that. Your positioning, audience, offers and voice live inside one shared brand memory. Every draft begins from those agreed facts, stays market-aware, and leaves room for human judgment.

One source of truth. More consistent execution. Less time repeating yourself.`,
  hashtags: ["#BrandIntelligence", "#GlobalOS", "#Sorsiri"],
};

export const MARKET_DRAFT: Draft = {
  title: "One brand, adapted with care.",
  body: "Going global should not flatten your message. Global OS keeps your brand memory intact while adapting each idea for the market and reader in front of it. Built for UK teams that value clarity over noise.",
  hashtags: ["#GlobalFirst", "#UKBusiness"],
};

export const HIRING_DRAFT: Draft = {
  title: "Help us build Sorsiri—with context, not chaos.",
  body: `We are looking for a thoughtful builder who cares deeply about how people actually work with AI.

Sorsiri began after our founder repeatedly moved the same brand context between briefs, documents and disconnected tools. You will work directly with the founders on real product, engineering and UX problems from day one.

We value clear thinking, careful execution and human judgment on both sides of the screen.

If this sounds like your kind of craft, share something you have built and why you made the trade-offs you did.`,
  hashtags: ["#Hiring", "#Engineering", "#Sorsiri"],
};

export const WORKFLOW_TEMPLATES: WorkflowTemplate[] = [
  {
    id: "global-launch",
    name: "Global OS launch",
    shortName: "Brand launch",
    category: "Global OS · LinkedIn",
    description: "Announce a product or release grounded in positioning, offers, and live brand memory.",
    outcome: "LinkedIn post · Global · Professional",
    prompt: "Create a professional LinkedIn post about launching Global OS for global-first founders.",
    mode: "global",
    workspace: {
      topic: "Launching Global OS for global-first founders",
      audience: "Global-first founders and lean marketing teams",
      tone: "Professional",
      platform: "LinkedIn",
      outputFormat: "linkedin",
      market: "Global",
      draft: LAUNCH_DRAFT,
    },
  },
  {
    id: "founder-pov",
    name: "Founder point of view",
    shortName: "Founder POV",
    category: "Presence OS · LinkedIn",
    description: "Turn a lived lesson from a customer call or product decision into an authentic founder post.",
    outcome: "LinkedIn post · India · Thoughtful",
    prompt: "Write a thoughtful LinkedIn post about turning everyday founder lessons into useful content.",
    mode: "presence",
    workspace: {
      topic: "Turning everyday founder lessons into useful content",
      audience: "Founders and early-stage operators",
      tone: "Thoughtful",
      platform: "LinkedIn",
      outputFormat: "linkedin",
      market: "India",
      draft: FOUNDER_DRAFT,
    },
  },
  {
    id: "market-adaptation",
    name: "Multi-market adaptation",
    shortName: "Market variant",
    category: "Global OS · X",
    description: "Adapt one approved brand idea for a specific regional audience without losing the core thesis.",
    outcome: "X post · United Kingdom · Conversational",
    prompt: "Write a concise X post for the UK about adapting one brand idea for different global markets.",
    mode: "global",
    workspace: {
      topic: "Adapting one brand idea for different global markets",
      audience: "Global-first founders",
      tone: "Conversational",
      platform: "X",
      outputFormat: "x",
      market: "United Kingdom",
      draft: MARKET_DRAFT,
    },
  },
  {
    id: "hiring-note",
    name: "Founder-led hiring note",
    shortName: "Hiring note",
    category: "Global OS · Hiring",
    description: "Draft a calm, high-signal role announcement anchored in the company’s origin story.",
    outcome: "Hiring note · India · Thoughtful",
    prompt: "Draft a thoughtful hiring note for a Software Development Intern joining the founders in India.",
    mode: "global",
    workspace: {
      topic: "Hiring a Software Development Intern to work directly with the founders",
      audience: "Product-minded software engineers and builders",
      tone: "Thoughtful",
      platform: "LinkedIn",
      outputFormat: "hiring",
      market: "India",
      draft: HIRING_DRAFT,
    },
  },
];

export function createBlankWorkspace(brand: BrandMemory): WorkspaceBrief {
  return {
    topic: "",
    audience: brand.audience,
    tone: brand.personality || "Professional",
    platform: "LinkedIn",
    outputFormat: "linkedin",
    market: brand.markets[0] ?? "Global",
    draft: { title: "", body: "", hashtags: [] },
    status: "idle",
    selectedOutputId: null,
    draftUpdatedBy: "user",
    lastUpdatedFields: [],
  };
}

export const MEMORY_FIELD_LABELS: Record<string, string> = {
  name: "Brand name",
  role: "Role / category",
  description: "Description",
  positioning: "Positioning",
  audience: "Target audience",
  voice: "Brand voice",
  personality: "Default tone",
  products: "Products & services",
  offers: "Offers",
  stories: "Origin story",
  proofPoints: "Proof points",
  wordsUse: "Words to use",
  wordsAvoid: "Words to avoid",
  markets: "Target markets",
};
