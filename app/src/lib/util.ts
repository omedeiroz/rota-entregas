export type LL = { lat: number; lng: number };
const R = 6371;
export const rad = (x: number) => (x * Math.PI) / 180;
/** great-circle distance in km */
export const dist = (a: LL, b: LL) => {
  const dl = rad(b.lat - a.lat), dg = rad(b.lng - a.lng);
  const h = Math.sin(dl / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dg / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};
/** rough road distance label from straight-line km */
export const fmtD = (km: number) => {
  const m = km * 1300;
  return m < 1000 ? Math.round(m / 10) * 10 + ' m' : (m / 1000).toFixed(1).replace('.', ',') + ' km';
};
export const ymd = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const parseYmd = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const ddmm = (d: Date) => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
export const hm = (ms: number) => { const m = Math.round(ms / 60000); return m < 60 ? m + ' min' : `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}`; };
export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
