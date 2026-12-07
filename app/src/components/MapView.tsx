import { useEffect, useRef, useState } from 'react';
import L, { type RMap } from '../lib/leaflet';
import { useStore } from '../lib/store';
import { addrDone, stopDone } from '../lib/model';
import { osrmRoute } from '../lib/net';
import type { Order } from '../lib/order';
import type { LL } from '../lib/util';
import { IconFit, IconLocate, IconNorth } from './Icons';

export type MapApi = { zoomTo: (p: LL) => void; fitStop: (id: string) => void };

export function MapView({ order, start, visible, apiRef, onLocate }: { order: Order; start: LL | null; visible: boolean; apiRef: React.MutableRefObject<MapApi | null>; onLocate: () => void }) {
  const el = useRef<HTMLDivElement>(null);
  const mapR = useRef<RMap | null>(null), lineR = useRef<L.Polyline | null>(null), layerR = useRef<L.LayerGroup | null>(null);
  const mk = useRef<Record<string, L.Marker>>({}), meM = useRef<L.Marker | null>(null), look = useRef<Record<string, string>>({});
  const [bearing, setBearing] = useState(0);
  const model = useStore((s) => s.model), st = useStore((s) => s.st), me = useStore((s) => s.me), ds = useStore((s) => s.ds);
  const showLine = useStore((s) => s.showLine), setSheet = useStore((s) => s.setSheet), sheet = useStore((s) => s.sheet);

  // create the map once
  useEffect(() => {
    const map = L.map(el.current!, { zoomControl: false, maxZoom: 21, zoomSnap: 0.25, rotate: true, touchRotate: true, shiftKeyRotate: true, rotateControl: false, bearing: 0 } as L.MapOptions) as RMap;
    map.setView([-21.761, -43.35], 13);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 21, maxNativeZoom: 19, attribution: '© OpenStreetMap', updateWhenZooming: false, updateWhenIdle: true, keepBuffer: 1 }).addTo(map);
    lineR.current = L.polyline([], { color: '#ee4d2d', weight: 5, opacity: 0.75 });
    layerR.current = L.layerGroup().addTo(map);
    map.on('rotate', () => setBearing(map.getBearing()));
    map.on('click', () => useStore.getState().setSheet(null));
    mapR.current = map;
    apiRef.current = {
      zoomTo: (p) => map.flyTo([p.lat, p.lng], Math.min(map.getZoom() + 2.5, 21), { duration: 0.5 }),
      fitStop: (id) => { const s = useStore.getState().model.SM.get(id); if (s) map.fitBounds(L.latLngBounds(s.ads.map((a) => [a.lat, a.lng])), { maxZoom: 18, padding: [50, 50] }); },
    };
    return () => { map.remove(); mapR.current = null; };
  }, [apiRef]);

  useEffect(() => { if (visible) setTimeout(() => mapR.current?.invalidateSize(), 30); }, [visible]);

  // one marker per address; tapping stacked markers opens a list to choose from
  useEffect(() => {
    const map = mapR.current!, layer = layerR.current!;
    layer.clearLayers(); mk.current = {}; look.current = {};
    for (const s of model.stops) s.ads.forEach((a, ai) => {
      const key = s.id + '|' + ai;
      const m = L.marker([a.lat, a.lng]).addTo(layer);
      m.on('click', (ev) => {
        L.DomEvent.stopPropagation(ev as unknown as Event);
        const c = map.latLngToContainerPoint(m.getLatLng()), near: string[] = [];
        for (const k in mk.current) if (map.latLngToContainerPoint(mk.current[k].getLatLng()).distanceTo(c) < 26) near.push(k);
        if (near.length < 2) setSheet({ kind: 'stop', id: s.id, ai });
        else setSheet({ kind: 'pick', keys: near, at: { lat: a.lat, lng: a.lng } });
      });
      mk.current[key] = m;
    });
  }, [model, setSheet]);

  // fit the next stops when a new spreadsheet is loaded
  const fitted = useRef('');
  useEffect(() => {
    const map = mapR.current!;
    if (fitted.current === ds.name || !order.pend.length) return;
    fitted.current = ds.name;
    map.invalidateSize();
    const p = order.pend.slice(0, 8).flatMap((s) => s.ads.filter((a) => !addrDone(a, st)).map((a) => [a.lat, a.lng] as [number, number]));
    if (p.length) map.fitBounds(L.latLngBounds(p), { paddingTopLeft: [24, 24], paddingBottomRight: [60, 90], maxZoom: 17.5, animate: false });
  }, [ds.name, order, st]);

  // marker look follows the order; the selected address stands out
  useEffect(() => {
    const pos = new Map(order.pend.map((s, i) => [s.id, i]));
    const selStop = sheet?.kind === 'stop' ? sheet.id : null;
    const selKeys = new Set(sheet?.kind === 'pick' ? sheet.keys : sheet?.kind === 'stop' && sheet.ai != null ? [sheet.id + '|' + sheet.ai] : []);
    for (const s of model.stops) {
      const i = pos.get(s.id), sd = i === undefined || stopDone(s, st);
      s.ads.forEach((a, ai) => {
        const key = s.id + '|' + ai, m = mk.current[key]; if (!m) return;
        const d = sd || addrDone(a, st);
        // selected = the tapped address, or the whole stop when opened from the card or the list
        const sel = selKeys.size ? selKeys.has(key) : selStop === s.id;
        const mate = !sel && selStop === s.id; // other addresses of the selected stop
        const cls = (d ? 'dn' : i === 0 ? 'nx1' : (i ?? 99) < 10 ? '' : 'far') + (sel ? ' sel' : mate ? ' mate' : '');
        const sz = sel ? 46 : d ? 24 : i === 0 ? 36 : 28;
        const html = `<div class="pin ${cls} ${a.flag && !d ? 'warn' : ''}">${s.lab}</div>`, z = sel ? 5000 : mate ? 4000 : d ? -1000 : 1000 - (i || 0);
        if (look.current[key] === html + z) return; // unchanged: skip touching the DOM
        look.current[key] = html + z;
        m.setIcon(L.divIcon({ html, className: '', iconSize: [sz, sz], iconAnchor: [sz / 2, sz / 2] }));
        m.setZIndexOffset(z);
      });
    }
  }, [order, model, st, sheet]);

  // keep the selected address visible above the details panel
  useEffect(() => {
    const map = mapR.current;
    if (!map || sheet?.kind !== 'stop') return;
    const s = model.SM.get(sheet.id); if (!s) return;
    const a = sheet.ai != null ? s.ads[sheet.ai] : null;
    const p = map.latLngToContainerPoint(a ? [a.lat, a.lng] : [s.lat, s.lng]), H = map.getSize().y;
    const limit = H * 0.38; // the panel covers the lower part of the screen
    if (p.y > limit || p.y < 40) map.panBy([0, p.y - limit * 0.6], { animate: true });
  }, [sheet, model]);

  // route line along the roads
  useEffect(() => {
    const line = lineR.current!, map = mapR.current!;
    if (showLine) line.addTo(map); else line.remove();
    const pts: LL[] = start ? [start] : [];
    for (const s of order.pend) { for (const a of s.ads) if (!addrDone(a, st)) pts.push(a); if (pts.length >= 60) break; }
    const straight = pts.map((p) => [p.lat, p.lng] as [number, number]);
    line.setLatLngs(straight); useStore.setState({ line: straight });
    if (pts.length < 2) return;
    let alive = true;
    const t = setTimeout(() => osrmRoute(pts).then((g) => { if (alive) { line.setLatLngs(g); useStore.setState({ line: g }); } }).catch(() => {}), 400);
    return () => { alive = false; clearTimeout(t); };
  }, [order, start, st, showLine]);

  // my position
  useEffect(() => {
    if (!me) return;
    if (!meM.current) meM.current = L.marker([me.lat, me.lng], { icon: L.divIcon({ html: '<div class="me"></div>', className: '', iconSize: [18, 18], iconAnchor: [9, 9] }), zIndexOffset: 2000 }).addTo(mapR.current!);
    meM.current.setLatLng([me.lat, me.lng]);
  }, [me]);

  const fitAll = () => {
    const map = mapR.current!; map.invalidateSize();
    const p = model.stops.flatMap((s) => s.ads.map((a) => [a.lat, a.lng] as [number, number]));
    if (p.length) map.fitBounds(L.latLngBounds(p), { paddingTopLeft: [12, 12], paddingBottomRight: [56, 84], animate: false });
  };
  const locate = () => { onLocate(); const p = useStore.getState().me; if (p) mapR.current!.setView([p.lat, p.lng], 17); };
  const rotated = Math.abs(bearing) % 360 > 2;
  return (
    <>
      <div id="map" ref={el} />
      <div className="fabs">
        {rotated && <button className="fab" style={{ display: 'inline-flex' }} aria-label="Voltar o norte para cima" onClick={() => mapR.current!.setBearing(0)}><IconNorth deg={bearing} /></button>}
        <button className="fab" aria-label="Minha localização" onClick={locate}><IconLocate /></button>
        <button className="fab" aria-label="Ver todas as paradas" onClick={fitAll}><IconFit /></button>
      </div>
    </>
  );
}
