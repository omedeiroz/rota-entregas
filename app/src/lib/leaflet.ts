import L from './leaflet-global';
import 'leaflet-rotate/dist/leaflet-rotate-src.js';
import 'leaflet/dist/leaflet.css';
export type RMap = L.Map & { setBearing(d: number): void; getBearing(): number };
export default L;
