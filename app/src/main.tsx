import { createRoot } from 'react-dom/client';
import App from './App';
import './styles.css';

// no page zoom (pinch or double tap) outside the map
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => { if (!(e.target as Element).closest('#map')) e.preventDefault(); }, { passive: false });
document.addEventListener('touchmove', (e) => { if (e.touches.length > 1 && !(e.target as Element).closest('#map')) e.preventDefault(); }, { passive: false });
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});

createRoot(document.getElementById('root')!).render(<App />);
