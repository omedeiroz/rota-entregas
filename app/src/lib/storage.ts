// Same keys as the previous plain-HTML version, so nothing saved on the phone is lost.
export const ls = {
  get<T>(k: string): T | null { try { const v = localStorage.getItem(k); return v == null ? null : (JSON.parse(v) as T); } catch { return null; } },
  set(k: string, v: unknown) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage full or blocked */ } },
  del(k: string) { try { localStorage.removeItem(k); } catch { /* ignore */ } },
};
export const K = {
  ds: 'rota-ds', st: (name: string) => 'rota-st-' + name, hist: 'rota-hist', geo: 'rota-geo2',
  line: 'rota-line', auto: 'rota-auto', nav: 'rota-nav', win: 'rota-win', justUpd: 'rota-justUpd',
};
