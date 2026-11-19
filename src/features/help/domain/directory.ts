import type { LanguageCode } from '@/core/i18n/languages';

export type LineCategory = 'emergency' | 'government' | 'ngo' | 'wellbeing';
export type Hours = '24h' | 'office';

export const NATIONALITIES = ['indonesia', 'philippines', 'myanmar', 'sriLanka', 'india', 'cambodia'] as const;
export type Nationality = (typeof NATIONALITIES)[number];

export interface HelpLine {
  /** i18n key under `lines.<id>` (name + desc). */
  readonly id: string;
  readonly category: LineCategory;
  readonly phone: string;
  readonly hours?: Hours;
  readonly whatsapp?: boolean;
  /** Where the number was verified. */
  readonly source: string;
}

export interface Embassy {
  readonly nationality: Nationality;
  readonly flag: string;
  readonly phone: string;
  readonly source: string;
}

const MOM_MDW_GUIDE = 'https://www.mom.gov.sg/maintenance/-/media/mom/documents/publications/guides/mdw-handy-guide-english-tagalog.pdf';
const MOM_MDW_FAQ = 'https://www.mom.gov.sg/faq/work-permit-for-fdw/i-am-an-mdw-in-distress';

/** Verified Singapore numbers (Nov 2026). Only add a number with an official source. */
export const DIRECTORY: readonly HelpLine[] = [
  { id: 'police', category: 'emergency', phone: '999', hours: '24h', source: MOM_MDW_FAQ },
  { id: 'scdf', category: 'emergency', phone: '995', hours: '24h', source: MOM_MDW_GUIDE },
  { id: 'momMdw', category: 'government', phone: '18003395505', hours: 'office', source: MOM_MDW_FAQ },
  { id: 'momGeneral', category: 'government', phone: '64385122', hours: 'office', source: 'https://www.mom.gov.sg/contact-us/phone' },
  { id: 'cde', category: 'ngo', phone: '18002255233', hours: '24h', source: 'https://mom.gov.sg/passes-and-permits/work-permit-for-foreign-domestic-worker/publications-and-resources/resources' },
  { id: 'fast', category: 'ngo', phone: '18003394357', hours: '24h', source: MOM_MDW_GUIDE },
  { id: 'home', category: 'ngo', phone: '+6597873122', whatsapp: true, source: 'https://www.home.org.sg/' },
  { id: 'sos', category: 'wellbeing', phone: '1767', hours: '24h', source: 'https://www.sos.org.sg/' },
];

export const EMBASSIES: readonly Embassy[] = [
  { nationality: 'indonesia', flag: '🇮🇩', phone: '67377422', source: MOM_MDW_GUIDE },
  { nationality: 'philippines', flag: '🇵🇭', phone: '67373977', source: MOM_MDW_GUIDE },
  { nationality: 'myanmar', flag: '🇲🇲', phone: '67351672', source: MOM_MDW_GUIDE },
  { nationality: 'sriLanka', flag: '🇱🇰', phone: '62544595', source: MOM_MDW_GUIDE },
  { nationality: 'india', flag: '🇮🇳', phone: '67376777', source: MOM_MDW_GUIDE },
  { nationality: 'cambodia', flag: '🇰🇭', phone: '63419785', source: MOM_MDW_GUIDE },
];

export function linesIn(category: LineCategory): HelpLine[] {
  return DIRECTORY.filter((l) => l.category === category);
}

export function embassyFor(nationality: Nationality): Embassy | undefined {
  return EMBASSIES.find((e) => e.nationality === nationality);
}

const BY_LANGUAGE: Partial<Record<LanguageCode, Nationality>> = {
  id: 'indonesia', tl: 'philippines', my: 'myanmar', si: 'sriLanka', hi: 'india', km: 'cambodia',
};

/** Only a best guess (Tamil, Malay or English speakers come from several countries), so the user can change it. */
export function nationalityForLanguage(language: LanguageCode): Nationality | undefined {
  return BY_LANGUAGE[language];
}

export function orderedEmbassies(preferred: Nationality | undefined): Embassy[] {
  if (!preferred) return [...EMBASSIES];
  return [...EMBASSIES].sort((a, b) => Number(b.nationality === preferred) - Number(a.nationality === preferred));
}
