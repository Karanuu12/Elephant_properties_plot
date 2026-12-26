import { create } from 'zustand';

export type Sheet = null | 'menu' | 'filters' | 'finder' | 'shortlist' | 'compare' | 'plots' | 'enquiry' | 'gallery' | 'info';
export type Lang = 'mr' | 'en';
export type Mode = 'plots' | 'nearby';
export type View = 'above' | 'road' | 'top';
export type PlotMatch = { id: string; tier: number; reasons: string[] };

interface State {
  lang: Lang; setLang: (l: Lang) => void;
  /** The visitor has left the welcome page (or came straight to a plot). */
  entered: boolean; setEntered: (v: boolean) => void;
  /** The 3D scene has loaded. */
  ready: boolean; failed: boolean;
  /** The title is showing: on arrival and after "All plots", until the visitor touches the map. */
  intro: boolean;
  mode: Mode; view: View; homes: boolean; soloHome: boolean; evening: boolean; touring: boolean;
  setMode: (m: Mode) => void; setView: (v: View) => void; setHomes: (v: boolean) => void; setSoloHome: (v: boolean) => void; setEvening: (v: boolean) => void; setTouring: (v: boolean) => void;
  hoveredId: string | null; selectedId: string | null;
  sheet: Sheet; shortlist: string[]; compare: string[];
  /** Plots that stay bright on the map (null = all), and what to call them. */
  filterIds: string[] | null; filterLabel: string; setFilter: (ids: string[] | null, label?: string) => void;
  /** Results of the plot finder, with the reasons for each. */
  matches: PlotMatch[]; setMatches: (r: PlotMatch[]) => void;
  toast: string | null; notify: (msg: string) => void;
  setHovered: (id: string | null) => void;
  select: (id: string | null) => void; setSheet: (s: Sheet) => void;
  toggleShortlist: (id: string) => void; toggleCompare: (id: string) => void;
}
const loadList = (k: string): string[] => { try { const v = JSON.parse(localStorage.getItem(k) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };
const saveList = (k: string, v: string[]) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
let toastTimer: ReturnType<typeof setTimeout> | undefined;
const MAX_COMPARE = 4;

export const useStore = create<State>((set, get) => ({
  lang: 'mr', setLang: (lang) => { try { localStorage.setItem('plotsell-lang', lang); } catch {} document.documentElement.lang = lang; set({ lang }); },
  entered: false, setEntered: (entered) => set({ entered }),
  hoveredId: null, selectedId: null, sheet: null,
  ready: false, failed: false, intro: true, mode: 'plots', view: 'above', homes: false, soloHome: false, evening: false, touring: false,
  setMode: (mode) => set({ mode, selectedId: null, touring: false, intro: mode === 'plots' }),
  setView: (view) => set({ view }), setHomes: (homes) => set({ homes }), setSoloHome: (soloHome) => set({ soloHome }), setEvening: (evening) => set({ evening }),
  setTouring: (touring) => set({ touring, ...(touring ? { intro: false, selectedId: null } : {}) }),
  shortlist: [], compare: [], filterIds: null, filterLabel: '', matches: [], toast: null,
  setFilter: (filterIds, filterLabel = '') => set({ filterIds, filterLabel }),
  setMatches: (matches) => set({ matches }),
  notify: (toast) => { clearTimeout(toastTimer); set({ toast }); toastTimer = setTimeout(() => set({ toast: null }), 3200); },
  setHovered: (id) => { if (get().hoveredId !== id) set({ hoveredId: id }); },
  select: (id) => set({ selectedId: id, view: 'above', soloHome: false, ...(id ? { intro: false, touring: false, entered: true, mode: 'plots' as const } : {}) }),
  setSheet: (sheet) => set({ sheet }),
  toggleShortlist: (id) => { const has = get().shortlist.includes(id), next = has ? get().shortlist.filter((x) => x !== id) : [...get().shortlist, id]; saveList('plotsell-shortlist', next); set({ shortlist: next }); get().notify(has ? say('Removed from saved plots', 'Saved plots मधून काढला') : say('Saved. Find it in the menu.', 'Save झाला. Menu मध्ये पाहा.')); },
  toggleCompare: (id) => {
    const c = get().compare, has = c.includes(id); if (!has && c.length >= MAX_COMPARE) return get().notify(say(`You can compare up to ${MAX_COMPARE} plots`, `एका वेळी ${MAX_COMPARE} plots compare करता येतात`));
    const next = has ? c.filter((x) => x !== id) : [...c, id]; saveList('plotsell-compare', next); set({ compare: next });
    if (!has) get().notify(next.length < 2 ? say('Added. Pick one more plot to compare.', 'Add झाला. Compare साठी अजून एक plot निवडा.') : say(`${next.length} plots to compare`, `Compare साठी ${next.length} plots`));
  },
}));
function say(en: string, mr: string) { return useStore.getState().lang === 'mr' ? mr : en; }
/** The language chosen on an earlier visit. Marathi unless the visitor picked English. */
export function hydrateLang() { try { if (localStorage.getItem('plotsell-lang') === 'en') useStore.getState().setLang('en'); } catch {} }
export function hydrateLists() { useStore.setState({ shortlist: loadList('plotsell-shortlist'), compare: loadList('plotsell-compare') }); }
