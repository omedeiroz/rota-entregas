import { useEffect, useRef } from 'react';
import L from '../lib/leaflet';
import type { HistEntry, HistStop } from '../lib/history';
import { ddmm, hm, parseYmd } from '../lib/util';

const DL = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const hhmm = (t: number) => { const d = new Date(t); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const dec = (n: number) => n.toFixed(1).replace('.', ',');

export function DayDetail({ date, routes, onBack }: { date: string; routes: HistEntry[]; onBack: () => void }) {
  const d = parseYmd(date);
  const stops: HistStop[] = routes.flatMap((r) => r.stops || []).sort((a, b) => a[1] - b[1]);
  const pk = routes.reduce((a, r) => a + r.pkD, 0), pkAll = routes.reduce((a, r) => a + r.pk, 0);
  const sd = routes.reduce((a, r) => a + r.stD, 0), stAll = routes.reduce((a, r) => a + r.st, 0);
  const t0s = routes.map((r) => r.t0).filter((x): x is number => !!x), t1s = routes.map((r) => r.t1).filter((x): x is number => !!x);
  const t0 = t0s.length ? Math.min(...t0s) : null, t1 = t1s.length ? Math.max(...t1s) : null;
  const ms = routes.reduce((a, r) => a + (r.t1 && r.t0 ? r.t1 - r.t0 : 0), 0);
  // time between consecutive stops
  const gaps = stops.map((s, i) => (i ? s[1] - stops[i - 1][1] : 0));
  const sorted = gaps.slice(1).sort((a, b) => a - b), med = sorted.length ? sorted[Math.floor(sorted.length / 2)] : 0;
  const slowLimit = Math.max(med * 2.5, 10 * 60000);
  const slow = stops.map((s, i) => [s, gaps[i]] as const).filter(([, g]) => g > slowLimit).sort((a, b) => b[1] - a[1]).slice(0, 3);
  // packages per hour
  const hours = new Map<number, number>();
  for (const s of stops) { const h = new Date(s[1]).getHours(); hours.set(h, (hours.get(h) || 0) + s[3]); }
  let hs = hours.size ? [...Array(Math.max(...hours.keys()) - Math.min(...hours.keys()) + 1)].map((_, i) => Math.min(...hours.keys()) + i) : [];
  if (hs.length > 14) hs = [...hours.keys()].sort((a, b) => a - b); // very long day: only hours with deliveries
  const hmax = Math.max(1, ...hours.values());

  return (
    <div className="dd">
      <div className="ddh">
        <button className="ghost" aria-label="Voltar" onClick={onBack}>‹</button>
        <div><b>{DL[d.getDay()]}, {ddmm(d)}</b><small>{routes.map((r) => r.name).join(' · ')}</small></div>
      </div>

      <div className="tiles">
        <div><b>{pk}<small>/{pkAll}</small></b><span>pacotes entregues</span></div>
        <div><b>{sd}<small>/{stAll}</small></b><span>paradas</span></div>
        <div><b>{t0 && t1 ? `${hhmm(t0)}–${hhmm(t1)}` : '–'}</b><span>horário</span></div>
        <div><b>{ms ? hm(ms) : '–'}</b><span>na rua · {ms && sd ? dec(ms / 60000 / sd) : '–'} min/parada</span></div>
      </div>

      {stops.length > 1 && <DayMap stops={stops} />}

      {hs.length > 1 && <>
        <h3>Pacotes por hora</h3>
        <div className="cardx hrs">
          {hs.map((h) => (
            <div key={h} className="hr"><span>{String(h).padStart(2, '0')}h</span><div><i style={{ width: `${((hours.get(h) || 0) / hmax) * 100}%` }} /></div><b>{hours.get(h) || 0}</b></div>
          ))}
        </div>
      </>}

      {slow.length > 0 && <>
        <h3>Onde mais demorou</h3>
        <div className="cardx">
          {slow.map(([s, g]) => (
            <div className="it" key={s[0] + s[1]}><div className="ppn">{s[0]}</div><div className="t">{s[6]}<small>chegou às {hhmm(s[1])}</small></div><span className="slow">+{hm(g)}</span></div>
          ))}
        </div>
      </>}

      <h3>Linha do tempo</h3>
      {stops.length ? (
        <div className="cardx tl">
          {stops.map((s, i) => (
            <div className="tli" key={s[0] + s[1]}>
              <span className="tlt">{hhmm(s[1])}</span>
              <span className={'ppn' + (s[3] < s[2] ? ' part' : '')}>{s[0]}</span>
              <div className="t">{s[6]}{s[7] > 1 ? ` +${s[7] - 1}` : ''}<small>{s[3]}{s[3] < s[2] ? ` de ${s[2]}` : ''} pac.{i ? ` · +${hm(gaps[i])}` : ' · primeira entrega'}</small></div>
            </div>
          ))}
        </div>
      ) : <div className="cardx"><p className="k" style={{ margin: 0 }}>Os detalhes por parada aparecem nas rotas feitas a partir da versão 2.3.</p></div>}
    </div>
  );
}

function DayMap({ stops }: { stops: HistStop[] }) {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const map = L.map(el.current!, { zoomControl: false, attributionControl: false, rotateControl: false, rotate: false } as L.MapOptions);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(map);
    const ll = stops.map((s) => [s[4], s[5]] as [number, number]);
    L.polyline(ll, { color: '#ee4d2d', weight: 4, opacity: 0.8 }).addTo(map);
    stops.forEach((s, i) => L.marker(ll[i], { icon: L.divIcon({ html: `<div class="pin ${i === 0 ? 'nx1' : ''}" style="width:26px;height:26px;font-size:12px">${s[0]}</div>`, className: '', iconSize: [26, 26], iconAnchor: [13, 13] }) }).addTo(map));
    map.fitBounds(L.latLngBounds(ll), { padding: [24, 24] });
    return () => { map.remove(); };
  }, [stops]);
  return <div className="ddmap"><div ref={el} /><span>Ordem em que as paradas foram entregues</span></div>;
}
