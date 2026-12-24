/**
 * Active client skin — "Stone and Ink" (quiet luxury).
 * Single source of truth for the visual identity. Colours are mirrored as CSS
 * custom properties in src/app/globals.css and exposed via src/config/project.ts.
 */
export const THEME = {
  id: 'stone-and-ink',
  name: 'Stone and Ink',
  colors: {
    background: '#EEEDE9',       // cool stone / greige
    surface: '#F6F5F2',         // lighter warm stone (sheets, panels)
    textPrimary: '#14181F',     // deep ink navy-charcoal, never pure black
    textSecondary: '#5B6370',   // muted slate, AA on surface
    hairline: '#D9D6CF',        // soft stone grey
    accent: '#9A6B4B',          // muted bronze / clay — ONE accent only
    statusAvailable: '#3E6B4F', // deep sage
    statusReserved: '#826025',  // muted ochre, AA on surface
    statusSold: '#787572',      // stone grey
  },
  radii: {
    control: '2px',             // buttons, inputs, chips
    sheetTop: '12px',           // bottom sheet top corners only
  },
  shadow: {
    sheet: '0 2px 16px rgba(20, 24, 31, 0.06)', // very soft, neutral — floating sheets only
  },
  motion: {
    easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
    fast: 180,
    base: 320,
    slow: 600,
    stagger: 50,
  },
  typography: {
    body: 'Figtree',
    display: 'Newsreader',
    bodyWeights: [400, 500, 600],
    displayWeights: [300, 400],
  },
} as const;

/** The exact facing words stored in the DWG-derived inventory (single letters). */
export const FACING_WORDS: Record<string, string> = {
  N: 'North',
  S: 'South',
  E: 'East',
  W: 'West',
  NE: 'North-East',
  NW: 'North-West',
  SE: 'South-East',
  SW: 'South-West',
};
export const facingWord = (f: string | null | undefined): string | null =>
  f ? (FACING_WORDS[f] ?? f) : null;
