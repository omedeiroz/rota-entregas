import { useStore, type Tab } from '../lib/store';
import { IconChart, IconGear, IconList, IconMap } from './Icons';

const TABS: [Tab, string, () => JSX.Element][] = [['map', 'Mapa', IconMap], ['list', 'Paradas', IconList], ['hist', 'Histórico', IconChart], ['set', 'Ajustes', IconGear]];
export function BottomNav() {
  const tab = useStore((s) => s.tab), setTab = useStore((s) => s.setTab);
  return (
    <nav>
      {TABS.map(([id, label, Ic]) => (
        <button key={id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}><Ic />{label}</button>
      ))}
    </nav>
  );
}
