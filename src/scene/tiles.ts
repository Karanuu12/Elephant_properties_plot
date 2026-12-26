// Where the ground imagery comes from.
// With NEXT_PUBLIC_GOOGLE_MAPS_KEY set: live Google satellite tiles (Map Tiles API). Google's terms do not allow saving
// its imagery into the site, so tiles are always requested live. Without a key: Esri World Imagery.
export interface Bounds { north: number; south: number; east: number; west: number }
export interface TileSource { name: 'google' | 'esri'; maxZoom: number; url(z: number, x: number, y: number): string; credit(b: Bounds, zoom: number): Promise<string> }

const ESRI: TileSource = {
  name: 'esri', maxZoom: 19,
  url: (z, x, y) => `https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`,
  credit: async () => 'Imagery © Esri, Maxar, Earthstar Geographics',
};

export async function openTileSource(): Promise<TileSource> {
  const key = process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY;
  if (!key) return ESRI;
  try {
    const res = await fetch(`https://tile.googleapis.com/v1/createSession?key=${key}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mapType: 'satellite', language: 'en-US', region: 'IN' }),
    });
    if (!res.ok) throw new Error(`Google Map Tiles API answered ${res.status}`);
    const { session } = await res.json();
    const auth = `session=${session}&key=${key}`;
    return {
      name: 'google', maxZoom: 20,
      url: (z, x, y) => `https://tile.googleapis.com/v1/2dtiles/${z}/${x}/${y}?${auth}`,
      credit: async (b, zoom) => {
        const r = await fetch(`https://tile.googleapis.com/tile/v1/viewport?${auth}&zoom=${zoom}&north=${b.north}&south=${b.south}&east=${b.east}&west=${b.west}`);
        return r.ok ? ((await r.json()).copyright ?? '') : '';
      },
    };
  } catch (e) {
    console.warn('Google satellite imagery is unavailable, using Esri instead.', e);
    return ESRI;
  }
}
