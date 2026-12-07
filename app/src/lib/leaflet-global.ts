import L from 'leaflet';
// leaflet-rotate expects a global L
(window as unknown as { L: typeof L }).L = L;
export default L;
