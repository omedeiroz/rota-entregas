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
          : sheet.kind === 'pick' ? <PickBody keys={sheet.keys} at={sheet.at} order={order} onZoom={onZoom} /> : <WhatsAppBody />}
      </div>
    </>
  );
}

function StopBody({ id, ai, order, start }: { id: string; ai?: number; order: Order; start: LL | null }) {
  const model = useStore((s) => s.model), st = useStore((s) => s.st), me = useStore((s) => s.me);
  const deliver = useStore((s) => s.deliver), undoStop = useStore((s) => s.undoStop), goNow = useStore((s) => s.goNow);
  const deliverAddr = useStore((s) => s.deliverAddr), undoAddr = useStore((s) => s.undoAddr);
  const togglePkg = useStore((s) => s.togglePkg), setSheet = useStore((s) => s.setSheet);
  const s = model.SM.get(id);
  if (!s) return null;
  const d = stopDone(s, st), pos = order.pend.findIndex((x) => x.id === id);
  const fila = d ? ' · entregue' : pos === 0 ? ' · é a próxima' : pos > 0 ? ` · ${pos + 1}ª na fila` : '';
  const farTo = (p: LL) => (start && dist(start, p) > 0.005 ? ` · ≈ ${fmtD(dist(start, p))} ${me ? 'de você' : 'da última entrega'}` : '');

  // a dot was tapped: show only that address, the others of the stop become shortcuts
  if (ai != null && s.ads[ai] && s.ads.length > 1) {
    const a = s.ads[ai], ad = addrDone(a, st);
    const others = s.ads.map((x, i) => [x, i] as const).filter(([, i]) => i !== ai);
    return (
      <div className="pp">
        <div className="pph"><span className={'ppn' + (ad ? ' dn' : '')}>{s.lab}</span>
          <div><b>{a.end}</b><small>Parada {s.lab} · endereço {ai + 1} de {s.ads.length}{fila}{farTo(a)}</small></div>
        </div>
        <p className="k" style={{ margin: '6px 0 0' }}>{a.bai}</p>
        <Warn a={a} />
        <div style={{ margin: '6px 0' }}>{a.tns.map((t) => (
          <label key={t} className={'pk' + (st.dl[t] ? ' d' : '')}><input type="checkbox" checked={!!st.dl[t]} onChange={(e) => togglePkg(t, e.target.checked)} /><span>{t}</span></label>
        ))}</div>
        <div className="row" style={{ marginTop: 0 }}><a className="b p" target="_blank" rel="noopener" href={gmUrl(a)}>Google Maps</a><a className="b" target="_blank" rel="noopener" href={wzUrl(a)}>Waze</a></div>
        {ad ? <button className="wide" onClick={() => undoAddr(id, ai)}>Desfazer este endereço</button>
          : <button className="wide ghost" onClick={() => deliverAddr(id, ai)}>Entregue neste endereço</button>}
        {!d && pos !== 0 && <button className="p wide" onClick={() => goNow(id)}>Ir para a parada {s.lab} agora</button>}
        <h3 style={{ margin: '16px 0 6px' }}>Outros endereços da parada {s.lab}</h3>
        <div className="pick" style={{ marginTop: 0 }}>
          {others.map(([x, i]) => (
            <button key={x.end} className="ghost" onClick={() => setSheet({ kind: 'stop', id, ai: i })}>
              <span className={'ppn' + (addrDone(x, st) ? ' dn' : '')}>{s.lab}</span>
              <span className="t">{x.end}<small>{addrDone(x, st) ? 'Entregue' : `${x.tns.length} pac.`}{x.flag ? ' · ⚠ conferir' : ''}</small></span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="pp">
      <div className="pph"><span className={'ppn' + (d ? ' dn' : '')}>{s.lab}</span>
        <div><b>Parada {s.lab}</b>
          <small>{s.pk.length} pacote{s.pk.length > 1 ? 's' : ''}{fila}{farTo(s)}</small>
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
        <button className="wide ghost" onClick={() => deliver(id)}>Marcar parada como entregue</button>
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

const WA_INTENT = 'intent:#Intent;action=android.intent.action.MAIN;category=android.intent.category.LAUNCHER;package=com.whatsapp;S.browser_fallback_url=https%3A%2F%2Fweb.whatsapp.com;end';
function WhatsAppBody() {
  return (
    <div className="pp">
      <div className="pph"><div><b>Pegar a planilha do WhatsApp</b><small>Um navegador não consegue ler as conversas do WhatsApp sozinho, então a planilha vem por compartilhamento.</small></div></div>
      <ol className="steps">
        <li>Toque em <b>Abrir o WhatsApp</b> aqui embaixo.</li>
        <li>Na conversa, <b>segure a planilha</b> até ela ficar marcada.</li>
        <li>Toque em <b>Compartilhar</b> (a setinha no topo).</li>
        <li>Escolha <b>Rota</b>. O app volta com a planilha carregada.</li>
      </ol>
      <a className="b p wide" href={WA_INTENT}>Abrir o WhatsApp</a>
      <p className="k" style={{ margin: '14px 0 6px' }}>Se a planilha já foi baixada no WhatsApp, dá também pelo seletor de arquivos: ☰ → armazenamento interno → Android → media → com.whatsapp → WhatsApp → Media → <b>WhatsApp Documents</b>.</p>
      <button className="ghost wide" onClick={() => { useStore.getState().setSheet(null); document.getElementById('file')?.click(); }}>Escolher arquivo</button>
    </div>
  );
}
