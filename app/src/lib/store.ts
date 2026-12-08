import { create } from 'zustand';
import { ls, K } from './storage';
import { buildStops, emptyState, stopDone, parseAddr, type Dataset, type GeoCache, type Model, type RouteState } from './model';
import { recordHist } from './history';
import { osrmTable, lookupAddress } from './net';
import { solveAsync } from './solveAsync';
import { dist, type LL } from './util';
import { startPoint } from './order';

export type Tab = 'map' | 'list' | 'hist' | 'set';
export type Sheet = { kind: 'stop'; id: string; ai?: number } | { kind: 'pick'; keys: string[]; at: LL } | { kind: 'wa' } | null;
type Toast = { text: string; undo?: () => void; id: number } | null;

const EMPTY: Dataset = { name: 'nenhuma', rows: [] };
const initialDs = ls.get<Dataset>(K.ds) || EMPTY;
const initialGeo = ls.get<GeoCache>(K.geo) || {};
ls.del('rota-geo');

type S = {
  ds: Dataset; model: Model; st: RouteState; geo: GeoCache;
  me: LL | null; meRoute: LL | null;
  tab: Tab; sheet: Sheet; toast: Toast; line: [number, number][];
  showLine: boolean; autoRe: boolean; nav: 'gm' | 'wz'; win: number;
  lastRe: number; busy: boolean;
  setTab: (t: Tab) => void;
  setSheet: (s: Sheet) => void;
  say: (text: string, undo?: () => void) => void;
  loadDataset: (ds: Dataset) => void;
  setSt: (fn: (st: RouteState) => RouteState) => void;
  deliver: (id: string) => void;
  undoStop: (id: string) => void;
  deliverAddr: (id: string, ai: number) => void;
  undoAddr: (id: string, ai: number) => void;
  togglePkg: (tn: string, on: boolean) => void;
  goNow: (id: string) => void;
  skip: (id: string) => void;
  setMode: (m: 'S' | 'O') => Promise<void>;
  optimize: (quiet?: boolean) => Promise<void>;
  autoRecalc: (why?: string) => Promise<void>;
  setMe: (p: LL) => void;
  setSetting: (k: 'showLine' | 'autoRe' | 'nav' | 'win', v: unknown) => void;
  checkAddresses: () => Promise<void>;
  resetProgress: () => void;
};

const loadSt = (ds: Dataset) => ({ ...emptyState(), ...(ls.get<RouteState>(K.st(ds.name)) || {}) });

export const useStore = create<S>((set, get) => ({
  ds: initialDs, model: buildStops(initialDs, initialGeo), st: loadSt(initialDs), geo: initialGeo,
  me: null, meRoute: null, tab: 'map', sheet: null, toast: null, line: [],
  showLine: ls.get<boolean>(K.line) !== false, autoRe: ls.get<boolean>(K.auto) !== false,
  nav: ls.get<'gm' | 'wz'>(K.nav) || 'gm', win: ls.get<number>(K.win) || 20, lastRe: 0, busy: false,

  setTab: (tab) => set({ tab, sheet: null }),
  setSheet: (sheet) => set({ sheet }),
  say: (text, undo) => set({ toast: { text, undo, id: Date.now() } }),

  loadDataset: (ds) => {
    ls.set(K.ds, ds);
    set({ ds, model: buildStops(ds, get().geo), st: loadSt(ds), sheet: null, tab: 'map' });
  },
  setSt: (fn) => {
    const st = fn(get().st);
    ls.set(K.st(get().ds.name), st);
    set({ st });
    recordHist(get().ds, get().model, st);
  },
  deliver: (id) => {
    const { model, st, setSt, say } = get();
    const s = model.SM.get(id); if (!s) return;
    const snap = st;
    setSt((st) => {
      const dl = { ...st.dl };
      for (const p of s.pk) dl[p.tn] = dl[p.tn] || Date.now();
      return { ...st, dl, last: s.id, skip: st.skip.filter((x) => x !== id), pin: st.pin === id ? null : st.pin };
    });
    set({ sheet: null });
    say(`Parada ${s.lab} entregue.`, () => get().setSt(() => snap));
    get().autoRecalc('Rota recalculada a partir daqui.');
  },
  deliverAddr: (id, ai) => {
    const { model, st, say } = get();
    const s = model.SM.get(id); const a = s?.ads[ai]; if (!s || !a) return;
    const snap = st; let fin = false;
    get().setSt((st) => {
      const dl = { ...st.dl };
      for (const t of a.tns) dl[t] = dl[t] || Date.now();
      const n: RouteState = { ...st, dl };
      if (stopDone(s, n)) { fin = true; n.last = s.id; n.skip = st.skip.filter((x) => x !== id); if (n.pin === id) n.pin = null; }
      return n;
    });
    set({ sheet: null });
    say(fin ? `Parada ${s.lab} entregue.` : `${a.end} entregue.`, () => get().setSt(() => snap));
    if (fin) get().autoRecalc('Rota recalculada a partir daqui.');
  },
  undoAddr: (id, ai) => {
    const s = get().model.SM.get(id); const a = s?.ads[ai]; if (!s || !a) return;
    get().setSt((st) => { const dl = { ...st.dl }; for (const t of a.tns) delete dl[t]; return { ...st, dl, last: st.last === id ? null : st.last }; });
  },
  undoStop: (id) => {
    const s = get().model.SM.get(id); if (!s) return;
    get().setSt((st) => {
      const dl = { ...st.dl };
      for (const p of s.pk) delete dl[p.tn];
      return { ...st, dl, last: st.last === id ? null : st.last };
    });
    set({ sheet: null });
  },
  togglePkg: (tn, on) => {
    const { model } = get();
    const s = model.stops.find((x) => x.pk.some((p) => p.tn === tn));
    let fin = false;
    get().setSt((st) => {
      const n: RouteState = { ...st, dl: { ...st.dl, [tn]: on ? Date.now() : false } };
      if (s && stopDone(s, n)) { fin = true; n.last = s.id; if (n.pin === s.id) n.pin = null; }
      return n;
    });
    if (fin) get().autoRecalc('Rota recalculada a partir daqui.');
  },
  goNow: (id) => {
    const prev = get().st.pin;
    get().setSt((st) => ({ ...st, pin: id, skip: st.skip.filter((x) => x !== id) }));
    const s = get().model.SM.get(id)!;
    set({ sheet: null, tab: 'map' });
    get().say(`Parada ${s.lab} agora é a próxima.`, () => get().setSt((st) => ({ ...st, pin: prev })));
  },
  skip: (id) => get().setSt((st) => ({ ...st, skip: st.skip.filter((x) => x !== id).concat(id), pin: st.pin === id ? null : st.pin })),
  setMode: async (m) => {
    get().setSt((st) => ({ ...st, mode: m }));
    if (m === 'O') await get().optimize();
  },
  optimize: async (quiet) => {
    const { model, st, me, win, say } = get();
    const pend = model.shopee.map((id) => model.SM.get(id)!).filter((s) => !stopDone(s, st));
    if (pend.length < 2) { get().setSt((st) => ({ ...st, opt: null })); return; }
    const sp = startPoint(model, st, me) || pend[0];
    const list = sp === pend[0] ? pend.slice(1) : pend;
    const pts: LL[] = [sp, ...list];
    if (!quiet) say('Calculando melhor rota pelas ruas…');
    try {
      const raw = await osrmTable(pts);
      const D = raw.map((r, a) => r.map((v, b) => v ?? dist(pts[a], pts[b]) * 120));
      // items are list[0..n-1] = matrix rows 1..n; the worker gets the matrix with the start at 0
      const ord = await solveAsync(list.map((s) => model.rank.get(s.id) ?? 0), D, get().win);
      const seq = ord.map((i) => list[i]);
      const opt = (sp === pend[0] ? [pend[0]] : []).concat(seq).map((x) => x.id);
      get().setSt((st) => ({ ...st, opt }));
      if (!quiet) say('Rota otimizada pelas ruas.');
    } catch {
      get().setSt((st) => ({ ...st, opt: null }));
      if (!quiet) say('Sem conexão com o roteador; usando otimização aproximada.');
    }
    void win;
    set({ lastRe: Date.now() });
  },
  autoRecalc: async (why) => {
    const { st, autoRe, busy } = get();
    if (st.mode !== 'O' || !autoRe || busy) return;
    set({ busy: true });
    try { await get().optimize(true); if (why) get().say(why); } finally { set({ busy: false }); }
  },
  setMe: (p) => {
    const { meRoute, me } = get();
    if (me && dist(me, p) < 0.008) return; // ignore GPS jitter under ~8 m
    // the order is recomputed only after a real move, not on every GPS tick
    set(!meRoute || dist(meRoute, p) > 0.08 ? { me: p, meRoute: p } : { me: p });
  },
  setSetting: (k, v) => {
    const key = { showLine: K.line, autoRe: K.auto, nav: K.nav, win: K.win }[k];
    ls.set(key, v);
    set({ [k]: v } as Partial<S>);
    if (k === 'win') { get().setSt((st) => ({ ...st, opt: null })); if (get().st.mode === 'O') void get().optimize(true); }
  },
  checkAddresses: async () => {
    const { model } = get();
    const geo = { ...get().geo };
    const todo = [...new Set(model.stops.flatMap((s) => s.ads.map((a) => a.end)))].filter((e) => !geo[e]);
    for (const e of todo) {
      try { const { street, num } = parseAddr(e); geo[e] = await lookupAddress(street, num); ls.set(K.geo, geo); }
      catch { return; }
      await new Promise((r) => setTimeout(r, 1100));
    }
    if (!todo.length) return;
    const ds = get().ds, model2 = buildStops(ds, geo);
    set({ geo, model: model2 });
    const n = model2.stops.reduce((x, s) => x + s.ads.filter((a) => a.flag).length, 0);
    if (n) get().say(`${n} endereço${n > 1 ? 's' : ''} com borda amarela: confira no local.`);
  },
  resetProgress: () => { get().setSt((st) => ({ ...emptyState(st.mode) })); get().say('Progresso zerado.'); },
}));
