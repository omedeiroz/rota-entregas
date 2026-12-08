import { useStore } from '../lib/store';
import { firstOpenAddr, gmUrl, wzUrl } from '../lib/model';
import { dist, fmtD, type LL } from '../lib/util';
import type { Order } from '../lib/order';
import { IconCheck, IconNav } from './Icons';

export function MiniCard({ order, start }: { order: Order; start: LL | null }) {
  const st = useStore((s) => s.st), ds = useStore((s) => s.ds), nav = useStore((s) => s.nav);
  const deliver = useStore((s) => s.deliver), setSheet = useStore((s) => s.setSheet);
  if (!ds.rows.length) return <div className="mini"><EmptyLoad /></div>;
  const s = order.pend[0];
  if (!s) return <div className="mini"><div className="done-all" style={{ margin: '4px 0', flex: 1 }}>Todas as entregas feitas.</div></div>;
  const a = firstOpenAddr(s, st), more = s.ads.length - 1;
  return (
    <div className="mini">
      <div className="mh" onClick={() => setSheet({ kind: 'stop', id: s.id })}>
        <span className="ppn nx">{s.lab}</span>
        <div className="mt">
          <b>{a.end}</b>
          <small>{a.flag ? '⚠ conferir · ' : ''}{more > 0 ? `+${more} end. · ` : ''}{s.pk.length} pac.{start && dist(start, s) > 0.005 ? ' · ' + fmtD(dist(start, s)) : ''}</small>
        </div>
      </div>
      <a className="ic p" target="_blank" rel="noopener" href={nav === 'wz' ? wzUrl(a) : gmUrl(a)} aria-label="Navegar"><IconNav /></a>
      <button className="ic" aria-label="Marcar entregue" onClick={() => deliver(s.id)}><IconCheck /></button>
    </div>
  );
}
export function EmptyLoad() {
  return (
    <div className="empty" style={{ flex: 1 }}>
      <h2>Carregue a planilha do dia</h2>
      <p className="k">Escolha o arquivo .xlsx que a Shopee manda. Os endereços ficam só neste celular.</p>
      <button className="p wide" onClick={() => useStore.getState().setSheet({ kind: 'wa' })}>Pegar do WhatsApp</button>
      <button className="ghost wide" onClick={() => document.getElementById('file')?.click()}>Escolher arquivo</button>
    </div>
  );
}
