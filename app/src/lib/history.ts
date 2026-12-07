import { ls, K } from './storage';
import { ymd } from './util';
import { stopDone, type Dataset, type Model, type RouteState } from './model';

export type HistEntry = { name: string; date: string; pk: number; pkD: number; st: number; stD: number; t0: number | null; t1: number | null };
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
    t0: ts.length ? Math.min(...ts) : null, t1: ts.length ? Math.max(...ts) : null };
  ls.set(K.hist, H);
}
