import { useRef, useState } from 'react';
import { useStore } from '../lib/store';
import { ls, K } from '../lib/storage';
import { ymd } from '../lib/util';

export function SettingsView({ onCheckUpdate }: { onCheckUpdate: () => void }) {
  const ds = useStore((s) => s.ds), autoRe = useStore((s) => s.autoRe), showLine = useStore((s) => s.showLine);
  const nav = useStore((s) => s.nav), win = useStore((s) => s.win), setSetting = useStore((s) => s.setSetting);
  const reset = useStore((s) => s.resetProgress), say = useStore((s) => s.say);
  const [armed, setArmed] = useState(false);
  const bk = useRef<HTMLInputElement>(null);
  const save = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify({ hist: ls.get(K.hist) || {} })], { type: 'application/json' }));
    a.download = `historico-entregas-${ymd(new Date())}.json`; a.click(); say('Cópia salva em Downloads.');
  };
  const restore = async (f?: File) => {
    if (!f) return;
    try { const d = JSON.parse(await f.text()); ls.set(K.hist, { ...(ls.get(K.hist) || {}), ...(d.hist || {}) }); say('Histórico restaurado.'); }
    catch { say('Arquivo de cópia inválido.'); }
  };
  const Seg = <T extends string | number>({ v, opts, on }: { v: T; opts: [T, string][]; on: (x: T) => void }) => (
    <div className="seg" style={{ margin: 0, flex: 'none', boxShadow: 'none', background: 'var(--soft)' }}>
      {opts.map(([o, l]) => <button key={String(o)} className={v === o ? 'on' : ''} onClick={() => on(o)}>{l}</button>)}
    </div>
  );
  return (
    <>
      <div className="cardx">
        <b style={{ fontSize: 18 }}>Planilha do dia</b>
        <p className="k" style={{ margin: '4px 0 0' }}>{ds.rows.length ? `${ds.name} · ${ds.rows.length} pacotes` : 'Nenhuma planilha carregada.'}</p>
        <button className="p wide" onClick={() => document.getElementById('file')?.click()}>Carregar planilha da Shopee</button>
        <p className="k" style={{ margin: '10px 0 0' }}>Pelo WhatsApp (Android): segure a planilha na conversa, toque em <b>Compartilhar</b> e escolha <b>Rota</b>. Ela abre direto aqui.</p>
      </div>
      <div className="cardx">
        <Opt t="Recalcular sozinho" d="Na rota otimizada, refaz a ordem quando uma parada é entregue ou quando o carro sai do caminho."><Sw on={autoRe} set={(v) => setSetting('autoRe', v)} /></Opt>
        <Opt t="Pulo máximo de números" d="Na rota otimizada, a próxima parada nunca passa deste tanto à frente do menor número que falta."><Seg v={win} opts={[[10, '10'], [20, '20'], [30, '30']]} on={(x) => setSetting('win', x)} /></Opt>
        <Opt t="App de navegação" d="Usado pelo botão de seta no mapa."><Seg v={nav} opts={[['gm', 'Maps'], ['wz', 'Waze']]} on={(x) => setSetting('nav', x)} /></Opt>
        <Opt t="Linha da rota no mapa" d="A faixa laranja que liga as paradas."><Sw on={showLine} set={(v) => setSetting('showLine', v)} /></Opt>
      </div>
      <div className="cardx">
        <b style={{ fontSize: 18 }}>Cópia de segurança</b>
        <p className="k" style={{ margin: '4px 0 0' }}>O histórico fica guardado neste celular. Salve uma cópia de vez em quando.</p>
        <div className="row"><button className="ghost" onClick={save}>Salvar cópia</button><button className="ghost" onClick={() => bk.current?.click()}>Restaurar cópia</button></div>
        <input ref={bk} type="file" accept=".json" hidden onChange={(e) => { restore(e.target.files?.[0]); e.target.value = ''; }} />
      </div>
      <div className="cardx">
        <button className="ghost wide" style={{ margin: 0 }} onClick={() => {
          if (!armed) { setArmed(true); setTimeout(() => setArmed(false), 3000); return; }
          setArmed(false); reset();
        }}>{armed ? 'Toque de novo para confirmar' : 'Zerar progresso de hoje'}</button>
      </div>
      <div className="cardx">
        <div className="ver"><b>Versão do app</b><span className="tag">{__APP_VERSION__}</span></div>
        <button className="ghost wide" onClick={onCheckUpdate}>Procurar atualização</button>
      </div>
      <p className="k" style={{ margin: 4 }}>Mapa e rotas pelas ruas: OpenStreetMap e OSRM.</p>
    </>
  );
}
function Opt({ t, d, children }: { t: string; d: string; children: React.ReactNode }) {
  return <div className="opt"><div><b>{t}</b><small>{d}</small></div>{children}</div>;
}
function Sw({ on, set }: { on: boolean; set: (v: boolean) => void }) {
  return <button className={'sw' + (on ? ' on' : '')} aria-pressed={on} onClick={() => set(!on)} />;
}
