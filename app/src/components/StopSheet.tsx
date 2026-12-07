import { useEffect, useState } from 'react';
import { useStore } from '../lib/store';
import { addrDone, gmAddrUrl, gmUrl, stopDone, wzUrl, type Addr } from '../lib/model';
import { dist, fmtD, type LL } from '../lib/util';
import type { Order } from '../lib/order';

export function Warn({ a }: { a: Addr }) {
  if (!a.flag) return null;
  return <span className="wrn">{a.flag} <a target="_blank" rel="noopener" href={gmAddrUrl(a)}>Abrir o endereço escrito no Maps</a></span>;
}

export function StopSheet({ order, start, onZoom }: { order: Order; start: LL | null; onZoom: (p: LL) => void }) {
  const sheet = useStore((s) => s.sheet), setSheet = useStore((s) => s.setSheet);
  const [shown, setShown] = useState(false);
  useEffect(() => { if (sheet) requestAnimationFrame(() => setShown(true)); else setShown(false); }, [sheet]);
  if (!sheet) return null;
  return (
    <>
      <div className="sc-back" onClick={() => setSheet(null)} />
      <div className={'sc' + (shown ? ' on' : '')} role="dialog">
        <button className="scx" aria-label="Fechar" onClick={() => setSheet(null)}>✕</button>
        {sheet.kind === 'stop' ? <StopBody id={sheet.id} ai={sheet.ai} order={order} start={start} />
          : <PickBody keys={sheet.keys} at={sheet.at} order={order} onZoom={onZoom} />}
      </div>
    </>
  );
}

function StopBody({ id, ai, order, start }: { id: string; ai?: number; order: Order; start: LL | null }) {
  const model = useStore((s) => s.model), st = useStore((s) => s.st), me = useStore((s) => s.me);
  const deliver = useStore((s) => s.deliver), undoStop = useStore((s) => s.undoStop), goNow = useStore((s) => s.goNow);
  const s = model.SM.get(id);
  if (!s) return null;
  const d = stopDone(s, st), pos = order.pend.findIndex((x) => x.id === id);
  const far = start && dist(start, s) > 0.005 ? `≈ ${fmtD(dist(start, s))} ${me ? 'de você' : 'da última entrega'}` : '';
  return (
    <div className="pp">
      <div className="pph"><span className={'ppn' + (d ? ' dn' : '')}>{s.lab}</span>
        <div><b>Parada {s.lab}</b>
          <small>{s.pk.length} pacote{s.pk.length > 1 ? 's' : ''}{d ? ' · entregue' : pos === 0 ? ' · é a próxima' : pos > 0 ? ` · ${pos + 1}ª na fila` : ''}{far ? ' · ' + far : ''}</small>
        </div>
      </div>
      <ul>
        {s.ads.map((a, i) => (
          <li key={a.end} className={(i === ai ? 'hl ' : '') + (addrDone(a, st) ? 'ok' : '')}>
            {a.end}<small>{a.bai} · {a.tns.length} pac.</small>
            <Warn a={a} />
            <span className="row"><a className="b" target="_blank" rel="noopener" href={gmUrl(a)}>Maps</a><a className="b" target="_blank" rel="noopener" href={wzUrl(a)}>Waze</a></span>
          </li>
        ))}
      </ul>
      {d ? <button className="wide" onClick={() => undoStop(id)}>Desfazer entrega</button> : <>
        {pos !== 0 && <button className="p wide" onClick={() => goNow(id)}>Ir para esta agora</button>}
        <button className="wide ghost" onClick={() => deliver(id)}>Marcar como entregue</button>
      </>}
    </div>
  );
}

function PickBody({ keys, at, order, onZoom }: { keys: string[]; at: LL; order: Order; onZoom: (p: LL) => void }) {
  const model = useStore((s) => s.model), st = useStore((s) => s.st), setSheet = useStore((s) => s.setSheet);
  const pos = new Map(order.pend.map((s, i) => [s.id, i]));
  const list = keys.map((k) => { const [id, ai] = k.split('|'); return { id, ai: +ai }; })
    .sort((a, b) => (pos.get(a.id) ?? 999) - (pos.get(b.id) ?? 999));
  return (
    <div className="pp">
      <div className="pph"><div><b>{list.length} endereços neste ponto</b><small>Toque no que você quer abrir.</small></div></div>
      <div className="pick">
        {list.map(({ id, ai }) => {
          const s = model.SM.get(id)!, a = s.ads[ai], d = addrDone(a, st);
          return (
            <button key={id + '|' + ai} className="ghost" onClick={() => setSheet({ kind: 'stop', id, ai })}>
              <span className={'ppn' + (d ? ' dn' : '')}>{s.lab}</span>
              <span className="t">{a.end}<small>{d ? 'Entregue' : pos.has(id) ? `${pos.get(id)! + 1}ª na fila` : ''} · {a.tns.length} pac.</small></span>
            </button>
          );
        })}
      </div>
      <button className="wide" onClick={() => { setSheet(null); onZoom(at); }}>Aproximar o mapa aqui</button>
    </div>
  );
}
