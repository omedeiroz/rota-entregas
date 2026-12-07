import { dist, type LL } from './util';
import { stopDone, type Model, type RouteState, type Stop } from './model';
import { feasible, greedy } from './solver';

export function startPoint(model: Model, st: RouteState, me: LL | null): LL | null {
  return me || (st.last ? model.SM.get(st.last) || null : null);
}
/** pending stops in the order to visit, plus delivered ones */
export function computeOrder(model: Model, st: RouteState, start: LL | null, win: number) {
  const base = model.shopee.map((id) => model.SM.get(id)!);
  let pend = base.filter((s) => !stopDone(s, st));
  const rk = (s: Stop) => model.rank.get(s.id) ?? 0;
  if (st.mode === 'O' && pend.length > 1) {
    const ok = st.opt?.filter((id) => model.SM.has(id) && !stopDone(model.SM.get(id)!, st));
    if (ok && ok.length === pend.length && feasible(ok.map((id) => model.rank.get(id) ?? 0), win)) pend = ok.map((id) => model.SM.get(id)!);
    else {
      // straight-line fallback until the road-based order arrives
      const s0 = start || pend[0];
      const list = start ? pend : pend.slice(1);
      const pts: LL[] = [s0, ...list];
      const seq = greedy(list, rk, (a, b) => dist(pts[a], pts[b]), win);
      pend = start ? seq : [pend[0], ...seq];
    }
  }
  const sk = pend.filter((s) => st.skip.includes(s.id));
  pend = pend.filter((s) => !st.skip.includes(s.id)).concat(sk);
  const pi = pend.findIndex((s) => s.id === st.pin);
  if (pi > 0) pend.unshift(pend.splice(pi, 1)[0]);
  return { pend, done: base.filter((s) => stopDone(s, st)) };
}
export type Order = ReturnType<typeof computeOrder>;
