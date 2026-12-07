import { useEffect, useMemo, useRef } from 'react';
import { useStore } from './lib/store';
import { computeOrder, startPoint } from './lib/order';
import { readSheet } from './lib/sheet';
import { rad } from './lib/util';
import { Header } from './components/Header';
import { BottomNav } from './components/BottomNav';
import { MapView, type MapApi } from './components/MapView';
import { MiniCard } from './components/MiniCard';
import { StopSheet } from './components/StopSheet';
import { ListView } from './components/ListView';
import { HistoryView } from './components/HistoryView';
import { SettingsView } from './components/SettingsView';
import { Toast } from './components/Toast';
import { UpdateBanner, useUpdateCheck } from './components/UpdateBanner';

let offCnt = 0;
// distance in metres from my position to the planned route line
function offRouteM(line: [number, number][], me: { lat: number; lng: number }) {
  if (line.length < 2) return 0;
  const k = Math.cos(rad(me.lat)) * 111320, X = (p: [number, number]) => (p[1] - me.lng) * k, Y = (p: [number, number]) => (p[0] - me.lat) * 110540;
  let best = Infinity;
  for (let i = 1; i < Math.min(line.length, 400); i++) {
    const ax = X(line[i - 1]), ay = Y(line[i - 1]), dx = X(line[i]) - ax, dy = Y(line[i]) - ay, L2 = dx * dx + dy * dy;
    let t = L2 ? -(ax * dx + ay * dy) / L2 : 0; t = Math.max(0, Math.min(1, t));
    best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy));
  }
  return best;
}

export default function App() {
  const model = useStore((s) => s.model), st = useStore((s) => s.st), meRoute = useStore((s) => s.meRoute);
  const win = useStore((s) => s.win), tab = useStore((s) => s.tab), ds = useStore((s) => s.ds);
  const start = startPoint(model, st, meRoute);
  const order = useMemo(() => computeOrder(model, st, start, win), [model, st, start?.lat, start?.lng, win]); // eslint-disable-line
  const mapApi = useRef<MapApi | null>(null);
  const { nv, check } = useUpdateCheck();

  // GPS + automatic recalculation when the car leaves the planned path
  const startGps = useRef<() => void>(() => {});
  useEffect(() => {
    let id: number | null = null;
    const run = () => {
      if (id != null || !navigator.geolocation) return;
      id = navigator.geolocation.watchPosition((p) => {
        const S = useStore.getState();
        S.setMe({ lat: p.coords.latitude, lng: p.coords.longitude });
        if (S.st.mode !== 'O' || !S.autoRe || Date.now() - S.lastRe < 60000 || !S.me) return;
        if (offRouteM(S.line, S.me) > 250) { if (++offCnt >= 2) { offCnt = 0; S.autoRecalc('Você saiu do caminho. Rota recalculada.'); } } else offCnt = 0;
      }, () => { id = null; useStore.getState().say('Não consegui o GPS. Libere a localização para este app.'); }, { enableHighAccuracy: true, maximumAge: 10000 });
    };
    startGps.current = run; run();
    return () => { if (id != null) navigator.geolocation.clearWatch(id); };
  }, []);

  // check the written addresses against OpenStreetMap after a sheet is loaded
  useEffect(() => { if (!ds.rows.length) return; const t = setTimeout(() => useStore.getState().checkAddresses(), 1500); return () => clearTimeout(t); }, [ds.name]); // eslint-disable-line

  // a sheet shared from WhatsApp arrives through the service worker
  useEffect(() => {
    if (!location.search.includes('shared=1')) return;
    history.replaceState(null, '', location.pathname);
    (async () => {
      try {
        const c = await caches.open('rota-share'), r = await c.match('./shared-file');
        if (!r) return;
        const name = decodeURIComponent(r.headers.get('x-name') || 'planilha.xlsx');
        await onFile(new File([await r.blob()], name));
        await c.delete('./shared-file');
      } catch { useStore.getState().say('Não consegui abrir a planilha compartilhada.'); }
    })();
  }, []); // eslint-disable-line

  const onFile = async (f?: File) => {
    if (!f) return;
    const S = useStore.getState();
    try { const d = await readSheet(f); S.loadDataset(d); S.say(`${d.rows.length} pacotes carregados.`); }
    catch { S.say('Não consegui ler essa planilha. Use o arquivo da Shopee (.xlsx).'); }
  };
  void model;
  return (
    <div id="app">
      <Header order={order} />
      <main>
        <section className="view" id="vMap" hidden={tab !== 'map'}>
          <MapView order={order} start={start} visible={tab === 'map'} apiRef={mapApi} onLocate={() => startGps.current()} />
          <MiniCard order={order} start={start} />
        </section>
        <section className="view" hidden={tab !== 'list'}>
          <ListView order={order} start={start} onShowOnMap={(id) => { useStore.getState().setTab('map'); setTimeout(() => { mapApi.current?.fitStop(id); useStore.getState().setSheet({ kind: 'stop', id }); }, 60); }} />
        </section>
        <section className="view" hidden={tab !== 'hist'}>{tab === 'hist' && <HistoryView />}</section>
        <section className="view" hidden={tab !== 'set'}><SettingsView onCheckUpdate={() => check(true)} /></section>
      </main>
      <BottomNav />
      <Toast />
      <StopSheet order={order} start={start} onZoom={(p) => mapApi.current?.zoomTo(p)} />
      <UpdateBanner nv={nv} />
      <input type="file" id="file" accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv,application/octet-stream" hidden onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ''; }} />
    </div>
  );
}
