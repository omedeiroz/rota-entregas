import { ls, K } from './storage';
import { ymd } from './util';
import { stopDone, type Dataset, type Model, type RouteState } from './model';

// per stop: [stop label, time finished (last package), packages, delivered, lat, lng, first address, addresses]
export type HistStop = [string, number, number, number, number, number, string, number];
export type HistEntry = { name: string; date: string; pk: number; pkD: number; st: number; stD: number; t0: number | null; t1: number | null; stops?: HistStop[] };
export type Hist = Record<string, HistEntry>;

function routeDate(ds: Dataset, st: RouteState) {
  const m = ds.name.match(/(\d{2})-(\d{2})-(\d{4})/);
  if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  const ts = Object.values(st.dl).filter((v): v is number => typeof v === 'number').sort((a, b) => a - b)[0] || ds.imp;
  return ymd(ts ? new Date(ts) : new Date());
}
export function recordHist(ds: Dataset, model: Model, st: RouteState) {
  if (!ds.rows.length) return;
  const ts = Object.values(st.dl).filter((v): v is number => typeof v === 'number');
  const H = ls.get<Hist>(K.hist) || {};
  H[ds.name] = { name: ds.name, date: routeDate(ds, st), pk: ds.rows.length, pkD: ds.rows.filter((r) => st.dl[r[1]]).length,
    st: model.stops.length, stD: model.stops.filter((s) => stopDone(s, st)).length,
    t0: ts.length ? Math.min(...ts) : null, t1: ts.length ? Math.max(...ts) : null,
    stops: model.stops.flatMap((s): HistStop[] => {
      const t = s.pk.map((p) => st.dl[p.tn]).filter((v): v is number => typeof v === 'number');
      if (!t.length) return [];
      const r5 = (x: number) => Math.round(x * 1e5) / 1e5;
      return [[s.lab, Math.max(...t), s.pk.length, t.length, r5(s.lat), r5(s.lng), s.ads[0].end, s.ads.length]];
    }).sort((a, b) => a[1] - b[1]) };
  ls.set(K.hist, H);
}
