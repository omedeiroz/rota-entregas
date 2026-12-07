import { useStore } from '../lib/store';
import type { Order } from '../lib/order';

export function Header({ order }: { order: Order }) {
  const ds = useStore((s) => s.ds), st = useStore((s) => s.st), model = useStore((s) => s.model);
  const tot = ds.rows.length, dn = ds.rows.filter((r) => st.dl[r[1]]).length;
  const m = ds.name.match(/(\d{2})-(\d{2})-\d{4}/);
  return (
    <header>
      <div className="hrow">
        <h1>{m ? `Rota de ${m[1]}/${m[2]}` : 'Rota de hoje'}</h1>
        <span className="hs">{order.done.length}/{model.stops.length} paradas · {dn}/{tot} pacotes</span>
      </div>
      <div className="bar"><i style={{ width: (tot ? (dn / tot) * 100 : 0) + '%' }} /></div>
    </header>
  );
}
