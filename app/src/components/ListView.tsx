import { useState } from 'react';
import { useStore } from '../lib/store';
import { firstOpenAddr, gmUrl, wzUrl, type Stop } from '../lib/model';
import { dist, fmtD, type LL } from '../lib/util';
import type { Order } from '../lib/order';
import { Warn } from './StopSheet';
import { EmptyLoad } from './MiniCard';

export function ListView({ order, start, onShowOnMap }: { order: Order; start: LL | null; onShowOnMap: (id: string) => void }) {
  const st = useStore((s) => s.st), ds = useStore((s) => s.ds), win = useStore((s) => s.win), me = useStore((s) => s.me);
  const setMode = useStore((s) => s.setMode), deliver = useStore((s) => s.deliver), skip = useStore((s) => s.skip);
  const togglePkg = useStore((s) => s.togglePkg), goNow = useStore((s) => s.goNow), undoStop = useStore((s) => s.undoStop);
  const setSt = useStore((s) => s.setSt);
  const [q, setQ] = useState('');
  if (!ds.rows.length) return <div className="cardx"><EmptyLoad /></div>;
  const s = order.pend[0];
  let km = 0; const P: LL[] = (start ? [start] : []).concat(order.pend);
  for (let i = 1; i < P.length; i++) km += dist(P[i - 1], P[i]);
  const next10 = order.pend.slice(0, 10).map((x) => firstOpenAddr(x, st));
  const gm10 = next10.length ? `https://www.google.com/maps/dir/?api=1&destination=${next10[next10.length - 1].lat},${next10[next10.length - 1].lng}${next10.length > 1 ? '&waypoints=' + encodeURIComponent(next10.slice(0, -1).map((a) => `${a.lat},${a.lng}`).join('|')) : ''}&travelmode=driving` : '';
  const ql = q.trim().toLowerCase();
  const match = (x: Stop) => !ql || x.ads.some((a) => a.end.toLowerCase().includes(ql) || a.tns.some((t) => t.toLowerCase().includes(ql)));
  const pend = order.pend.map((x, i) => [x, i] as const).filter(([x]) => match(x)).slice(s && !ql ? 1 : 0);
  const done = order.done.filter(match);
  return (
    <>
      <div className="seg">
        <button className={st.mode === 'S' ? 'on' : ''} onClick={() => setMode('S')}>Ordem Shopee</button>
        <button className={st.mode === 'O' ? 'on' : ''} onClick={() => setMode('O')}>Otimizada</button>
      </div>
      {!s ? <div className="cardx"><div className="done-all">Todas as entregas feitas.</div></div> : (
        <div className="cardx nx">
          {st.pin === s.id ? <div className="pinbar"><span>Você escolheu ir nesta agora</span><button onClick={() => setSt((x) => ({ ...x, pin: null }))}>Voltar à ordem</button></div>
            : <span className="lab">PRÓXIMA PARADA</span>}
          <h2>Parada {s.lab} · {s.pk.length} pacote{s.pk.length > 1 ? 's' : ''}</h2>
          {start && dist(start, s) > 0.005 && <span className="k">≈ {fmtD(dist(start, s))} {me ? 'de você' : 'da última entrega'}</span>}
          {s.ads.map((a) => (
            <div className="ad" key={a.end}>
              <b>{a.end}</b><span className="k">{a.bai}</span><Warn a={a} />
              {a.tns.map((t) => (
                <label key={t} className={'pk' + (st.dl[t] ? ' d' : '')}>
                  <input type="checkbox" checked={!!st.dl[t]} onChange={(e) => togglePkg(t, e.target.checked)} /><span>{t}</span>
                </label>
              ))}
              <div className="row"><a className="b p" target="_blank" rel="noopener" href={gmUrl(a)}>Google Maps</a><a className="b" target="_blank" rel="noopener" href={wzUrl(a)}>Waze</a></div>
            </div>
          ))}
          <div className="row"><button className="p" onClick={() => deliver(s.id)}>Parada entregue</button><button onClick={() => skip(s.id)}>Pular p/ o fim</button><button onClick={() => onShowOnMap(s.id)}>Ver no mapa</button></div>
        </div>
      )}
      {gm10 && <a className="b ghost wide" style={{ margin: '0 0 4px' }} href={gm10} target="_blank" rel="noopener">Próximas {next10.length} paradas no Google Maps</a>}
      <p className="k" style={{ margin: '6px 4px 4px' }}>
        {st.mode === 'O' ? `${st.opt ? 'Ordem otimizada pelas ruas' : 'Ordem otimizada aproximada'}, sem pular mais de ${win} números${me ? ', a partir de onde você está' : ''}.` : 'Seguindo a sequência da Shopee.'}
      </p>
      {order.pend.length > 0 && <p className="k" style={{ margin: '0 4px 12px' }}>≈ {(km * 1.3).toFixed(1).replace('.', ',')} km restantes</p>}
      <input className="srch" type="search" placeholder="Buscar rua ou código BR…" value={q} onChange={(e) => setQ(e.target.value)} />
      <h3>Próximas ({order.pend.length})</h3>
      <div className="cardx">
        {pend.length ? pend.map(([x, i]) => <Item key={x.id} x={x} label={`${i + 1}ª na fila`} btn={<button onClick={() => goNow(x.id)}>Ir agora</button>} />) : <p className="k" style={{ margin: 0 }}>Nada aqui.</p>}
      </div>
      <h3>Entregues ({order.done.length})</h3>
      <div className="cardx">
        {done.length ? done.map((x) => <Item key={x.id} x={x} done label="Entregue" btn={<button onClick={() => undoStop(x.id)}>Desfazer</button>} />) : <p className="k" style={{ margin: 0 }}>Nenhuma ainda.</p>}
      </div>
    </>
  );
}
function Item({ x, label, btn, done }: { x: Stop; label: string; btn: JSX.Element; done?: boolean }) {
  return (
    <div className={'it' + (done ? ' d' : '')}>
      <div className="ppn">{x.lab}</div>
      <div className="t">{x.ads.map((a) => <div key={a.end}>{a.end}</div>)}<small>{label} · {x.pk.length} pac. · {x.ads[0].bai}</small></div>
      {btn}
    </div>
  );
}
