import { useCallback, useEffect, useState } from 'react';
import { ls, K } from '../lib/storage';
import { useStore } from '../lib/store';

type V = { version: string; notes?: string[] };
const vnum = (v: string) => String(v).split('.').map((n) => +n || 0).reduce((a, n) => a * 1000 + n, 0);

export function useUpdateCheck() {
  const [nv, setNv] = useState<V | null>(null);
  const check = useCallback(async (manual = false) => {
    const say = useStore.getState().say;
    try {
      const j: V = await (await fetch('version.json?t=' + Date.now(), { cache: 'no-store' })).json();
      if (vnum(j.version) > vnum(__APP_VERSION__)) setNv(j);
      else if (manual) say(`Você já está na versão mais nova (${__APP_VERSION__}).`);
    } catch { if (manual) say('Sem internet para procurar atualização.'); }
  }, []);
  useEffect(() => {
    const t = setTimeout(() => check(), 3000), i = setInterval(() => check(), 10 * 60 * 1000);
    const vis = () => { if (!document.hidden) check(); };
    document.addEventListener('visibilitychange', vis);
    if (ls.get(K.justUpd)) { ls.set(K.justUpd, null); setTimeout(() => useStore.getState().say(`Atualizado para a versão ${__APP_VERSION__}.`), 800); }
    return () => { clearTimeout(t); clearInterval(i); document.removeEventListener('visibilitychange', vis); };
  }, [check]);
  return { nv, check };
}

export function UpdateBanner({ nv }: { nv: V | null }) {
  const [busy, setBusy] = useState(false);
  if (!nv) return null;
  const go = async () => {
    setBusy(true);
    try {
      const ks = await caches.keys();
      await Promise.all(ks.filter((k) => k !== 'rota-tiles').map((k) => caches.delete(k)));
      const rg = await navigator.serviceWorker?.getRegistration();
      if (rg) await rg.update();
    } catch { /* ignore */ }
    ls.set(K.justUpd, nv.version);
    location.reload();
  };
  return (
    <div className="upd">
      <div><b>Nova versão disponível</b><small>Versão {nv.version}{nv.notes?.length ? ': ' + nv.notes.join(' · ') : ''}</small></div>
      <button className="p" onClick={go}>{busy ? 'Atualizando…' : 'Atualizar'}</button>
    </div>
  );
}
