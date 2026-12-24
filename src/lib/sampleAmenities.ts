// Sample nearby-amenity highlights for the prototype panel: Temple is always included (marked important),
// plus 2–3 others chosen deterministically per plot (stable across reloads). Replace with verified per-plot data later.
export interface SampleAmenity { label: string; emoji: string; important?: boolean }
export const AMENITY_POOL: SampleAmenity[] = [
  { label: 'Gym', emoji: '🏋️' },
  { label: 'Kids Park', emoji: '🛝' },
  { label: 'Parking', emoji: '🅿️' },
  { label: 'Swimming Pool', emoji: '🏊' },
  { label: 'Main Gate', emoji: '🚪' },
];
export const TEMPLE: SampleAmenity = { label: 'Mandir / Temple', emoji: '🛕', important: true };

const mulberry32 = (a: number) => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

/** Sample dimensions whose product ≈ the plot's PDF area (seeded per plot). E.g. 1,001 sq ft → "30 × 33.5 ft". */
export function sampleDimensionsForPlot(plotNumber: number, areaSqFt: number | null | undefined): string | null {
  // Real dimensions come from the DWG (src/data/plots.json). Never estimate.
  void plotNumber; void areaSqFt;
  return null;
}

export function sampleAmenitiesForPlot(plotNumber: number): SampleAmenity[] {
  // Elephant DWGs list no temple/gym/pool amenities — do not invent nearby highlights.
  void plotNumber;
  return [];
}
