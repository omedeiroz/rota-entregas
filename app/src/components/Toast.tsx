import { useEffect, useState } from 'react';
import { useStore } from '../lib/store';

export function Toast() {
  const toast = useStore((s) => s.toast);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!toast) return;
    setOpen(true);
    const t = setTimeout(() => setOpen(false), toast.undo ? 5000 : 3500);
    return () => clearTimeout(t);
  }, [toast]);
  if (!toast || !open) return null;
  return (
    <div id="msg" style={{ display: 'flex' }}>
      <span>{toast.text}</span>
      {toast.undo && <button className="tb" onClick={() => { toast.undo!(); setOpen(false); }}>Desfazer</button>}
    </div>
  );
}
