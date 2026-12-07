import { useMemo, useState } from 'react';
import { useStore } from '../lib/store';
import { ls, K } from '../lib/storage';
import type { Hist, HistEntry } from '../lib/history';
import { ddmm, hm, ymd } from '../lib/util';
import { DayDetail } from './DayDetail';

const DN = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const DL = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const hhmm = (t: number) => { const d = new Date(t); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const dec = (n: number) => n.toFixed(1).replace('.', ',');

type Day = { d: Date; key: string; routes: HistEntry[]; pk: number; sd: number; ms: number; t0: number | null; t1: number | null };
function weekOf(H: HistEntry[], offset: number): Day[] {
  const now = new Date(), mon = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7) + offset * 7);
  return [...Array(7)].map((_, i) => {
    const d = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + i), key = ymd(d);
    const routes = H.filter((h) => h.date === key);
    const t0s = routes.map((r) => r.t0).filter((x): x is number => !!x), t1s = routes.map((r) => r.t1).filter((x): x is number => !!x);
    return { d, key, routes, pk: routes.reduce((a, h) => a + h.pkD, 0), sd: routes.reduce((a, h) => a + h.stD, 0),
      ms: routes.reduce((a, h) => a + (h.t1 && h.t0 ? h.t1 - h.t0 : 0), 0),
      t0: t0s.length ? Math.min(...t0s) : null, t1: t1s.length ? Math.max(...t1s) : null };
  });
}
const sum = (w: Day[], k: 'pk' | 'sd' | 'ms') => w.reduce((a, d) => a + d[k], 0);

export function HistoryView() {
  const st = useStore((s) => s.st);
  const [wk, setWk] = useState(0);
  const [sel, setSel] = useState<string | null>(null);
  const H = useMemo(() => Object.values(ls.get<Hist>(K.hist) || {}), [st, wk]); // eslint-disable-line
  const days = weekOf(H, wk), prev = weekOf(H, wk - 1);
  const pk = sum(days, 'pk'), sd = sum(days, 'sd'), ms = sum(days, 'ms'), worked = days.filter((d) => d.routes.length).length;
  const pkPrev = sum(prev, 'pk');
  const diff = pkPrev ? Math.round(((pk - pkPrev) / pkPrev) * 100) : null;
  const max = Math.max(1, ...days.map((d) => d.pk));
  const today = ymd(new Date());
  const best = days.reduce<Day | null>((b, d) => (d.pk > (b?.pk || 0) ? d : b), null);
  if (sel) { const r = H.filter((h) => h.date === sel); if (r.length) return <DayDetail date={sel} routes={r} onBack={() => setSel(null)} />; }
  return (
    <div className="hv">
      <div className="wk">
        <button className="ghost" aria-label="Semana anterior" onClick={() => setWk(wk - 1)}>‹</button>
        <div className="wkl"><b>{wk === 0 ? 'Esta semana' : wk === -1 ? 'Semana passada' : `${ddmm(days[0].d)} a ${ddmm(days[6].d)}`}</b>
          {wk >= -1 && <small>{ddmm(days[0].d)} a {ddmm(days[6].d)}</small>}</div>
        <button className="ghost" aria-label="Próxima semana" disabled={wk >= 0} onClick={() => setWk(wk + 1)}>›</button>
      </div>

      <div className="hero">
        <div className="hero-top">
          <div><span className="hero-n">{pk}</span><span className="hero-l">pacotes entregues</span></div>
          {diff != null && <span className={'chip ' + (diff >= 0 ? 'up' : 'down')}>{diff >= 0 ? '▲' : '▼'} {Math.abs(diff)}% vs semana anterior</span>}
        </div>
        <div className="bars" role="img" aria-label="Pacotes por dia da semana">
          {days.map((d) => (
            <div key={d.key} className={'bc' + (d.key === today ? ' today' : '') + (d.pk ? '' : ' zero')}>
              <span className="bv">{d.pk || ''}</span>
              <div className="bt"><i style={{ height: `${(d.pk / max) * 100}%` }} /></div>
              <span className="bl">{DN[d.d.getDay()]}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="tiles">
        <div><b>{sd}</b><span>paradas</span></div>
        <div><b>{ms ? hm(ms) : '–'}</b><span>na rua</span></div>
        <div><b>{ms && sd ? dec(ms / 60000 / sd) : '–'}</b><span>min por parada</span></div>
        <div><b>{worked ? Math.round(pk / worked) : '–'}</b><span>pacotes por dia</span></div>
      </div>

      <h3>Dias trabalhados</h3>
      {worked ? days.filter((d) => d.routes.length).reverse().map((d) => (
        <button className="dayc" key={d.key} onClick={() => setSel(d.key)}>
          <div className="dayh">
            <div><b>{DL[d.d.getDay()]}</b><small>{ddmm(d.d)}{d.key === today ? ' · hoje' : ''}{best && best.key === d.key && worked > 1 ? ' · melhor dia' : ''}</small></div>
            <span className="dayn">{d.pk}<small>pac.</small></span>
          </div>
          <div className="daym">
            <span><b>{d.sd}</b> paradas</span>
            <span><b>{d.t0 && d.t1 ? `${hhmm(d.t0)}–${hhmm(d.t1)}` : '–'}</b> horário</span>
            <span><b>{d.ms ? hm(d.ms) : '–'}</b> na rua</span>
            <span><b>{d.ms && d.sd > 1 ? dec(d.ms / 60000 / d.sd) : '–'}</b> min/parada</span>
          </div>
          {d.routes.some((r) => r.pkD < r.pk) && <div className="dayw">{d.routes.reduce((a, r) => a + r.pk - r.pkD, 0)} pacote(s) da planilha não marcados como entregues</div>}
          <div className="daymore">Ver detalhes do dia ›</div>
        </button>
      )) : <div className="cardx empty" style={{ padding: 24 }}><h2 style={{ fontSize: 18 }}>Nenhuma entrega nesta semana</h2><p className="k" style={{ margin: 0 }}>As entregas marcadas no app aparecem aqui.</p></div>}
    </div>
  );
}
