// The surveyed layout (built from the DWGs by scripts/build-site.mjs). Metres: x = east, y = north of `origin`.
import raw from '@/generated/site.json';

export type Pt = [number, number];
export type SideName = 'front' | 'back' | 'left' | 'right';
export interface PlotSide { side: SideName; len: number; road?: number; plot?: number; open?: string; land?: string }
export interface SitePlot { n: number; gat: 'C' | 'D'; src: number; area: number; poly: Pt[]; front: number; sides: PlotSide[] }
export interface SiteData {
  origin: { lat: number; lng: number }; metresPerDegree: { lat: number; lng: number }; rotationDeg: number;
  boundary: Pt[]; plots: SitePlot[];
  roads: { width: number; poly: Pt[]; outside?: boolean }[]; lines: { a: Pt; b: Pt; width: number }[];
  opens: { gat: 'C' | 'D'; area: number; poly: Pt[] }[]; msebs: { gat: 'C' | 'D'; area: number; poly: Pt[] }[];
}
export const SITE = raw as unknown as SiteData;
/** Plots 1 to 4 are commercial (told by the developer): no home is ever shown on them. */
export const isCommercial = (n: number) => n <= 4;

export const centroid = (poly: Pt[]): Pt => {
  let a = 0, x = 0, y = 0;
  poly.forEach(([x1, y1], i) => { const [x2, y2] = poly[(i + 1) % poly.length], c = x1 * y2 - x2 * y1; a += c; x += (x1 + x2) * c; y += (y1 + y2) * c; });
  return [x / (3 * a), y / (3 * a)];
};
export const inPoly = (x: number, y: number, poly: Pt[]) => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
};
/** The front edge of a plot: its midpoint, the direction out to the road, and its length. */
export const frontage = (p: SitePlot) => {
  const a = p.poly[p.front], b = p.poly[(p.front + 1) % p.poly.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return { mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as Pt, out: [(b[1] - a[1]) / len, -(b[0] - a[0]) / len] as Pt, len };
};
export const toLatLng = ([x, y]: Pt) => ({ lat: SITE.origin.lat + y / SITE.metresPerDegree.lat, lng: SITE.origin.lng + x / SITE.metresPerDegree.lng });
export const fromLatLng = (lat: number, lng: number): Pt => [(lng - SITE.origin.lng) * SITE.metresPerDegree.lng, (lat - SITE.origin.lat) * SITE.metresPerDegree.lat];
/** Small seeded random generator, so every visitor sees the same homes and trees. */
export const seeded = (a: number) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
