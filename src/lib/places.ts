import nearby from '@/data/nearby.json';
import { SITE } from '@/scene/site';

export type PlaceKind = 'school' | 'health' | 'shop' | 'temple' | 'travel' | 'place';
export interface Place { name: string; lat: number; lng: number; kind: PlaceKind; km: number }
/** Named places around the site, nearest first. Distances are in a straight line. */
export const PLACES: Place[] = (nearby.places as Omit<Place, 'km'>[]).map((p) => ({
  ...p, km: Math.hypot((p.lat - SITE.origin.lat) * SITE.metresPerDegree.lat, (p.lng - SITE.origin.lng) * SITE.metresPerDegree.lng) / 1000,
})).sort((a, b) => a.km - b.km);
export const directionsTo = (p: Place) => `https://www.google.com/maps/dir/?api=1&origin=${SITE.origin.lat},${SITE.origin.lng}&destination=${p.lat},${p.lng}`;
