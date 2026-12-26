import { SITE, centroid, isCommercial, type PlotSide, type Pt } from '@/scene/site';
import plotsRaw from '@/data/plots.json';
import amenitiesRaw from '@/data/amenities.json';
import builderRaw from '@/data/builder.json';

export type Availability = 'available' | 'reserved' | 'sold' | 'not_released' | 'unknown';
export const STATUS_LABEL: Record<Availability, string> = {
  available: 'Available', reserved: 'Booked', sold: 'Sold', not_released: 'Not released', unknown: 'Status to be confirmed',
};

export const BUILDER = builderRaw as any;
export const IS_DEMO_DATA: boolean = plotsRaw.isDemoData;
export const PROJECT = {
  projectId: 'elephant-properties-degaon',
  builderName: BUILDER.name,
  projectName: BUILDER.project.nameShort,
  projectNameFull: BUILDER.project.name,
  whatsappNumber: BUILDER.whatsappNumber,
  phoneDisplay: BUILDER.phoneDisplay,
  northVerified: true, // the client's corner coordinates fix the plan's direction (src/generated/site.json)
  registration: null as null | { label: string; value: string; url?: string },
  sanctionRef: BUILDER.project.sanctionRef,
  amenities: [] as { name: string; status: 'existing' | 'under_development' | 'proposed'; detail?: string }[],
  location: { label: BUILDER.project.location, url: BUILDER.mapsQuery },
};

export interface Plot {
  id: string; areaSqFt: number | null; dimensions: string | null; primaryFacing: string | null; additionalFacings: string[];
  roadWidthFt: number | null; recommended: boolean; commercial: boolean; featuredPriority: number | null;
  plotNumber: number;
  status: Availability;
  cornerPlot: boolean | null;
  ownerSurname?: string | null;
  /** Surveyed area. If staff change the area in square feet, that one is used instead. */
  areaSqM: number;
  /** From the survey drawing. Metres: x = east, y = north. */
  gat: 'C' | 'D'; planNumber: number; poly: Pt[]; front: number; sides: PlotSide[]; centroid: { x: number; y: number };
}
const DATA = new Map(plotsRaw.plots.map((p) => [p.id, p]));
const xy = ([x, y]: Pt) => ({ x, y });
export const PLOTS: Plot[] = SITE.plots.map((g) => {
  const id = `plot-${String(g.n).padStart(3, '0')}`, d = DATA.get(id); if (!d) throw new Error(`${id} is missing from src/data/plots.json`);
  return {
    id, areaSqFt: d.areaSqFt, dimensions: d.dimensions, primaryFacing: d.primaryFacing, additionalFacings: d.additionalFacings, roadWidthFt: d.roadWidthFt, recommended: d.recommended, featuredPriority: d.featuredPriority,
    commercial: isCommercial(g.n), status: d.status as Availability, cornerPlot: d.isCornerPlot,
    areaSqM: g.area, plotNumber: g.n, gat: g.gat, planNumber: g.src, poly: g.poly, front: g.front, sides: g.sides, centroid: xy(centroid(g.poly)),
  };
});
export const COMMERCIAL_COUNT = PLOTS.filter((p) => p.commercial).length;
export const PLOT_BY_ID = new Map(PLOTS.map(p => [p.plotNumber, p]));
export const PLOT_BY_STR_ID = new Map(PLOTS.map(p => [p.id, p]));
export const sqmFromSqFt = (sqft: number) => sqft / 10.7639;
export const formatAreaDual = (sqft: number | null | undefined): string => {
  if (!sqft) return 'Area to be confirmed';
  const m = sqmFromSqFt(sqft);
  const mStr = m.toLocaleString('en-IN', { maximumFractionDigits: m >= 100 ? 0 : 1 });
  return `${sqft.toLocaleString('en-IN')} sq ft (${mStr} sq m)`;
};
export const areaLabel = (p: Plot) => formatAreaDual(p.areaSqFt);
export const squareMetres = (p: Plot) => (!p.areaSqFt || Math.abs(p.areaSqM * 10.7639 - p.areaSqFt) < 2 ? p.areaSqM : sqmFromSqFt(p.areaSqFt)).toFixed(2);

export interface Amenity { id: string; name: string; use?: string; areaSqFt: number | null; areaSqM: number | null; description: string; poly: Pt[]; centroid: { x: number; y: number } }
export const AMENITIES: Amenity[] = (amenitiesRaw as any[]).map((a) => {
  const gat = a.id.endsWith('-c') ? 'C' : 'D', shape = (a.id.startsWith('open') ? SITE.opens : SITE.msebs).find((s) => s.gat === gat)!;
  return { ...a, poly: shape.poly, centroid: xy(centroid(shape.poly)) };
});
export const amenityId = (kind: 'open' | 'mseb', gat: 'C' | 'D') => `${kind === 'open' ? 'open-space' : 'mseb'}-${gat.toLowerCase()}`;
export const AMENITY_BY_ID = new Map(AMENITIES.map(a => [a.id, a]));


/** Distance between two plots or amenities, in metres. */
export const apart = (a: { centroid: { x: number; y: number } }, b: { centroid: { x: number; y: number } }) => Math.hypot(a.centroid.x - b.centroid.x, a.centroid.y - b.centroid.y);
/** Feet first, as buyers here think in feet: "29.5 ft (9.00 m)". */
export const feetAndMetres = (m: number) => `${(m * 3.28084).toFixed(1)} ft (${m.toFixed(2)} m)`;
/** "29.5 × 44.3 ft (9 × 13.5 m)". Sizes typed in by staff are shown as written. */
export const dimensionsText = (p: Plot): string | null => {
  const m = p.dimensions?.match(/^([\d.]+)\s*[x×]\s*([\d.]+)\s*m$/i); if (!m) return p.dimensions?.replace(' x ', ' × ') ?? null;
  return `${[m[1], m[2]].map((v) => (Number(v) * 3.28084).toFixed(1)).join(' × ')} ft (${m[1]} × ${m[2]} m)`;
};
