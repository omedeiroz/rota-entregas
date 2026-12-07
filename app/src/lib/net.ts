import type { LL } from './util';
import type { Geo } from './model';
const OSRM = 'https://router.project-osrm.org';
const coords = (pts: LL[]) => pts.map((p) => `${p.lng.toFixed(6)},${p.lat.toFixed(6)}`).join(';');

/** travel time matrix (seconds) by car */
export async function osrmTable(pts: LL[]): Promise<(number | null)[][]> {
  const j = await (await fetch(`${OSRM}/table/v1/driving/${coords(pts)}?annotations=duration`)).json();
  if (j.code !== 'Ok') throw new Error('osrm');
  return j.durations;
}
/** road geometry through the points, as [lat,lng] pairs */
export async function osrmRoute(pts: LL[]): Promise<[number, number][]> {
  const j = await (await fetch(`${OSRM}/route/v1/driving/${coords(pts)}?overview=full&geometries=geojson`)).json();
  if (j.code !== 'Ok') throw new Error('osrm');
  return j.routes[0].geometry.coordinates.map(([x, y]: [number, number]) => [y, x]);
}
/** OpenStreetMap address lookup (max 1 request per second by their rules) */
export async function lookupAddress(street: string, num: string): Promise<Geo> {
  const q = new URLSearchParams({ street: `${num} ${street}`.trim(), city: 'Juiz de Fora', state: 'Minas Gerais', country: 'Brasil',
    format: 'jsonv2', addressdetails: '1', limit: '1', 'accept-language': 'pt-BR' });
  const r = await (await fetch('https://nominatim.openstreetmap.org/search?' + q)).json();
  if (!r[0]) return { lvl: 'x' };
  const x = r[0], hn: string | undefined = x.address?.house_number;
  return { lat: +x.lat, lng: +x.lon, lvl: hn && num && hn.replace(/\D/g, '') === num ? 'num' : 'rua',
    bb: x.boundingbox.map(Number), road: x.address?.road || x.address?.pedestrian || x.address?.footway || '' };
}
