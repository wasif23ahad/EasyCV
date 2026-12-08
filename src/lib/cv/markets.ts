import type { CvStyleOverrides } from "./schema";

export const APPLICATION_MARKET_IDS = ["bd", "us", "ca", "ie", "au", "remote"] as const;
export type ApplicationMarketId = (typeof APPLICATION_MARKET_IDS)[number];

export interface ApplicationMarket {
  id: ApplicationMarketId;
  name: string;
  shortName: string;
  pageSize: "A4" | "Letter";
  description: string;
  photoGuidance: string;
  tips: readonly string[];
  templateIds: readonly string[];
}

/** Practical starting points, not requirements. The vacancy's instructions take priority. */
export const APPLICATION_MARKETS: readonly ApplicationMarket[] = [
  {
    id: "bd", name: "Bangladesh", shortName: "Bangladesh", pageSize: "A4",
    description: "A clear, professional CV for local companies, graduate roles and multinationals.",
    photoGuidance: "Photo optional — add one only when the employer asks.",
    tips: ["Use +880 for your phone number and your city for location.", "Highlight relevant education, projects and measurable work. Follow the vacancy's requested format."],
    templateIds: ["dhaka-professional", "classic-clean", "quartz-framed", "keystone-grid", "remote-portfolio"],
  },
  {
    id: "us", name: "United States", shortName: "USA", pageSize: "Letter",
    description: "An achievement-led resume with a simple reading order and US Letter sizing.",
    photoGuidance: "Leave out your photo, date of birth and marital status.",
    tips: ["Lead with outcomes and relevant skills; keep recent experience first.", "One page is a useful starting point for early careers. Add a second when relevant experience needs it."],
    templateIds: ["us-focus", "monolith-plex", "classic-clean", "quartz-framed", "remote-portfolio"],
  },
  {
    id: "ca", name: "Canada", shortName: "Canada", pageSize: "Letter",
    description: "A focused Canadian resume that makes your experience and transferable skills easy to find.",
    photoGuidance: "Leave out your photo and unnecessary personal details.",
    tips: ["Include relevant experience from Bangladesh and other countries.", "Use one or two focused pages. Keep references on a separate document unless requested."],
    templateIds: ["canada-modern", "classic-clean", "monolith-plex", "alder-serif", "remote-portfolio"],
  },
  {
    id: "ie", name: "Ireland", shortName: "Ireland", pageSize: "A4",
    description: "A concise A4 CV with a short profile, recent experience and clearly grouped skills.",
    photoGuidance: "Keep your CV photo-free; focus on your qualifications.",
    tips: ["Aim for one or two A4 pages for most non-academic applications.", "State work permission only if relevant and accurate. Applying remotely does not imply permission to relocate."],
    templateIds: ["dublin-essential", "classic-clean", "oxford-banner", "academic-minimal", "remote-portfolio"],
  },
  {
    id: "au", name: "Australia", shortName: "Australia", pageSize: "A4",
    description: "A readable A4 resume with a career profile and evidence of your practical impact.",
    photoGuidance: "No photo by default; follow any explicit employer instructions.",
    tips: ["Put recent, relevant work first and include applicable qualifications.", "Use the length your experience needs. Experienced applicants may need more than two pages."],
    templateIds: ["sydney-professional", "classic-clean", "oxford-banner", "keystone-grid", "remote-portfolio"],
  },
  {
    id: "remote", name: "Remote & international", shortName: "Remote", pageSize: "A4",
    description: "Show the work you can do from Bangladesh, with clear project links and distributed-team experience.",
    photoGuidance: "Photo-free by default. Match the hiring company's requested format.",
    tips: ["Keep your real location. Add UTC+06:00 availability only if it reflects your working hours.", "Show collaboration across time zones, written communication and links to relevant work. Use Letter for US or Canadian employers when appropriate."],
    templateIds: ["remote-portfolio", "us-focus", "classic-clean", "quartz-framed", "keystone-grid"],
  },
];

export function getApplicationMarket(id?: string | null): ApplicationMarket | undefined {
  return APPLICATION_MARKETS.find(market => market.id === id);
}

export function getMarketStyleOverrides(id?: string | null): CvStyleOverrides | undefined {
  const market = getApplicationMarket(id);
  return market ? { pageSize: market.pageSize, showPhoto: false, dateFormat: "MMM YYYY" } : undefined;
}
