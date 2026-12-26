import type { Translate } from '@/lib/i18n';

/** Facings are stored as compass letters, taken from the survey drawing. */
export const FACING_WORDS: Record<string, string> = { N: 'North', S: 'South', E: 'East', W: 'West', NE: 'North-East', NW: 'North-West', SE: 'South-East', SW: 'South-West' };
const MARATHI: Record<string, string> = { North: 'उत्तर', South: 'दक्षिण', East: 'पूर्व', West: 'पश्चिम', 'North-East': 'ईशान्य', 'North-West': 'वायव्य', 'South-East': 'आग्नेय', 'South-West': 'नैऋत्य' };
export const facingWord = (f: string | null | undefined): string | null => (f ? (FACING_WORDS[f] ?? f) : null);
/** "East", or "पूर्व (East)". */
export const facingName = (f: string | null | undefined, t: Translate): string | null => { const w = facingWord(f); return w && t(w, MARATHI[w] ? `${MARATHI[w]} (${w})` : w); };
/** "East facing", or "पूर्वमुखी (East)". */
export const facingPhrase = (f: string | null | undefined, t: Translate): string | null => { const w = facingWord(f); return w && t(`${w} facing`, MARATHI[w] ? `${MARATHI[w]}मुखी (${w})` : `${w} facing`); };
