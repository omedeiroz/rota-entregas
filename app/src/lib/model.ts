import { dist, type LL } from './util';

export type Row = [number, string, string, string, number, number]; // stop, tn, address, bairro, lat, lng
export type Dataset = { name: string; rows: Row[]; imp?: number };
export type Pkg = { tn: string; end: string; bai: string; lat: number; lng: number };
export type Addr = { end: string; bai: string; lat: number; lng: number; olat: number; olng: number; tns: string[]; flag: string };
export type Stop = { id: string; lab: string; pk: Pkg[]; ads: Addr[]; lat: number; lng: number };
export type Geo = { lat?: number; lng?: number; lvl: 'num' | 'rua' | 'x'; bb?: number[]; road?: string };
export type GeoCache = Record<string, Geo>;
export type RouteState = {
  mode: 'S' | 'O';
  dl: Record<string, number | false | true>; // delivered timestamp per package code
  skip: string[];
  opt: string[] | null;
  pin?: string | null;
  last?: string | null;
};
export const emptyState = (mode: 'S' | 'O' = 'S'): RouteState => ({ mode, dl: {}, skip: [], opt: null, pin: null, last: null });

export const parseAddr = (e: string) => {
  const parts = e.split(',').map((x) => x.trim());
  return { street: parts[0], num: (parts.slice(1).join(' ').match(/\d+/) || [''])[0] };
};
const normSt = (x: string) => String(x || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/^(rua|r\.|avenida|av\.?|travessa|tv\.?|praca|alameda|estrada|rodovia|largo)\s+/, '').replace(/\s+/g, ' ').trim();

/** The Shopee point is always kept; the address lookup only adds a warning. */
function addrFlag(a: Addr, g: Geo | undefined): string {
  if (!g || g.lvl === 'x' || !g.road || g.lat == null || g.lng == null) return '';
  const s1 = normSt(parseAddr(a.end).street), s2 = normSt(g.road);
  if (!(s1 && s2 && (s1 === s2 || s1.includes(s2) || s2.includes(s1)))) return ''; // geocoder found another street
  const o = { lat: a.olat, lng: a.olng }, d = dist(o, g as LL) * 1000;
  if (d > 5000) return '';
  if (g.lvl === 'num' && d > 150) return `O ponto da Shopee está a ${Math.round(d)} m do número escrito. Confira no local.`;
  if (g.lvl === 'rua' && g.bb) {
    const [s, n, w, e] = g.bb, m = 0.0012;
    if (o.lat < s - m || o.lat > n + m || o.lng < w - m || o.lng > e + m) return 'O ponto da Shopee parece estar fora desta rua. Confira no local.';
  }
  return '';
}

export function buildStops(ds: Dataset, geo: GeoCache) {
  const by = new Map<string, Stop>();
  for (const [s, tn, end, bai, lat, lng] of ds.rows) {
    const k = s ? String(s) : 'E';
    if (!by.has(k)) by.set(k, { id: k, lab: s ? String(s) : '+', pk: [], ads: [], lat: 0, lng: 0 });
    by.get(k)!.pk.push({ tn, end, bai, lat, lng });
  }
  const stops = [...by.values()];
  for (const s of stops) {
    const g = new Map<string, Addr>();
    for (const p of s.pk) {
      if (!g.has(p.end)) g.set(p.end, { end: p.end, bai: p.bai, lat: p.lat, lng: p.lng, olat: p.lat, olng: p.lng, tns: [], flag: '' });
      g.get(p.end)!.tns.push(p.tn);
    }
    s.ads = [...g.values()];
    for (const a of s.ads) a.flag = addrFlag(a, geo[a.end]);
    s.lat = s.ads.reduce((x, a) => x + a.lat, 0) / s.ads.length;
    s.lng = s.ads.reduce((x, a) => x + a.lng, 0) / s.ads.length;
  }
  const SM = new Map(stops.map((s) => [s.id, s]));
  // Shopee order; a package without stop number goes where it adds the least distance
  const sh = stops.filter((s) => s.id !== 'E').sort((a, b) => +a.id - +b.id);
  const ex = SM.get('E');
  if (ex) {
    let bi = 0, bc = Infinity;
    for (let i = 0; i <= sh.length; i++) {
      const a = sh[i - 1], b = sh[i];
      const c = (a ? dist(a, ex) : 0) + (b ? dist(ex, b) : 0) - (a && b ? dist(a, b) : 0);
      if (c < bc) { bc = c; bi = i; }
    }
    sh.splice(bi, 0, ex);
  }
  const shopee = sh.map((s) => s.id);
  // rank = Shopee stop number, used for the "maximum jump" rule
  const rank = new Map<string, number>();
  shopee.forEach((id, i) => rank.set(id, id === 'E' ? (i > 0 ? +shopee[i - 1] : 0) : +id));
  return { stops, SM, shopee, rank };
}
export type Model = ReturnType<typeof buildStops>;

export const addrDone = (a: Addr, st: RouteState) => a.tns.every((t) => st.dl[t]);
export const stopDone = (s: Stop, st: RouteState) => s.pk.every((p) => st.dl[p.tn]);
export const firstOpenAddr = (s: Stop, st: RouteState) => s.ads.find((a) => !addrDone(a, st)) || s.ads[0];

const fullAddr = (a: Addr) => `${a.end}, ${a.bai}, Juiz de Fora - MG`;
export const gmUrl = (p: LL) => `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}&travelmode=driving`;
export const gmAddrUrl = (a: Addr) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(fullAddr(a))}&travelmode=driving`;
export const wzUrl = (p: LL) => `https://waze.com/ul?ll=${p.lat},${p.lng}&navigate=yes`;
