'use client';
import { PLOTS, PLOT_BY_STR_ID, type Plot } from '@/config/project';
import type { PlotChange } from '@/server/api';

const BUILT = new Map(PLOTS.map((p) => [p.id, { ...p }]));

/** Shows staff changes on top of the plot list built into the site. Plots that are not mentioned go back to that list. */
export function applyChanges(changes: PlotChange[]) {
  const by = new Map(changes.map((c) => [c.id, c]));
  for (const [id, built] of BUILT) {
    const p = PLOT_BY_STR_ID.get(id)!, { facing, ...c } = by.get(id) ?? ({} as Partial<PlotChange>); p.ownerSurname = null;
    Object.assign(p, built, Object.fromEntries(Object.entries(c).filter(([, v]) => v !== undefined)) as Partial<Plot>, facing !== undefined ? { primaryFacing: facing } : {});
  }
  window.dispatchEvent(new Event('plots-updated'));
}

let loading: Promise<void> | null = null, at = 0;
/** One request a minute at most, however many pages are opened. */
export function loadChanges(): Promise<void> {
  if (loading && Date.now() - at < 60_000) return loading;
  at = Date.now();
  return (loading = fetch('/api/plots').then(async (r) => { if (r.ok) applyChanges((await r.json()).changes); }).catch(() => { /* offline: the built-in list stays */ }));
}
