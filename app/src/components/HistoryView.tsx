import { useMemo, useState } from 'react';
import { useStore } from '../lib/store';
import { ls, K } from '../lib/storage';
import type { Hist } from '../lib/history';
import { ddmm, hm, parseYmd, ymd } from '../lib/util';

const DN = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
export function HistoryView() {
  const st = useStore((s) => s.st); // re-render when progress changes
  const [wk, setWk] = useState(0);
  const H = useMemo(() => Object.values(ls.get<Hist>(K.hist) || {}), [st, wk]); // eslint-disable-line
  const now = new Date(), mon = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7) + wk * 7);
  const days = [...Array(7)].map((_, i) => new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + i));
  const inW = H.filter((h) => h.date >= ymd(days[0]) && h.date <= ymd(days[6]));
  const T = { pk: 0, st: 0, ms: 0 };
  const rows = days.map((d) => {
    const r = inW.filter((h) => h.date === ymd(d));
    const pk = r.reduce((a, h) => a + h.pkD, 0), sd = r.reduce((a, h) => a + h.stD, 0), ms = r.reduce((a, h) => a + (h.t1 && h.t0 ? h.t1 - h.t0 : 0), 0);
    T.pk += pk; T.st += sd; T.ms += ms;
    return { d, has: r.length > 0, pk, sd, ms };
  });
  const mpp = (ms: number, n: number) => (ms / 60000 / n).toFixed(1).replace('.', ',');
  return (
    <>
      <div className="wk">
        <button className="ghost" aria-label="Semana anterior" onClick={() => setWk(wk - 1)}>‹</button>
        <b>{wk === 0 ? 'Esta semana · ' : ''}{ddmm(days[0])} a {ddmm(days[6])}</b>
        <button className="ghost" aria-label="Próxima semana" onClick={() => setWk(wk + 1)}>›</button>
      </div>
      <div className="tot">
        <div><b>{T.pk}</b><span>pacotes entregues</span></div>
        <div><b>{T.st}</b><span>paradas</span></div>
        <div><b>{T.ms ? hm(T.ms) : '–'}</b><span>na rua (1ª à última entrega)</span></div>
        <div><b>{T.ms && T.st ? mpp(T.ms, T.st) : '–'}</b><span>minutos por parada</span></div>
      </div>
      <div className="cardx">
        <table className="ht"><thead><tr><th>Dia</th><th>Pacotes</th><th>Paradas</th><th>Horas</th><th>Min/parada</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.d.getTime()} className={r.has ? '' : 'z'}>
              <td>{DN[r.d.getDay()]} {ddmm(r.d)}</td><td>{r.has ? r.pk : '–'}</td><td>{r.has ? r.sd : '–'}</td>
              <td>{r.ms ? hm(r.ms) : '–'}</td><td>{r.ms && r.sd > 1 ? mpp(r.ms, r.sd) : '–'}</td>
            </tr>))}
          </tbody></table>
      </div>
      <h3>Rotas da semana</h3>
      <div className="cardx">
        {inW.length ? inW.sort((a, b) => (a.date < b.date ? -1 : 1)).map((h) => (
          <div className="rl" key={h.name}>{DN[parseYmd(h.date).getDay()]} {ddmm(parseYmd(h.date))}<small>{h.pkD}/{h.pk} pacotes · {h.stD}/{h.st} paradas · {h.name}</small></div>
        )) : <p className="k" style={{ margin: 0 }}>Nenhuma rota nesta semana.</p>}
      </div>
    </>
  );
}
