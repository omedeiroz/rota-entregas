import { solve } from './solver';
// Runs the route optimisation off the main thread so the screen never freezes.
self.onmessage = (e: MessageEvent<{ id: number; ranks: number[]; D: number[][]; win: number }>) => {
  const { id, ranks, D, win } = e.data;
  const items = ranks.map((_, i) => i);
  const order = solve(items, (i) => ranks[i], (a, b) => D[a][b], win, 1500);
  (self as unknown as Worker).postMessage({ id, order });
};
