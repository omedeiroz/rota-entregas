// Route solver with a "number window": the next stop can be at most W numbers ahead of the
// lowest Shopee number still pending, so packages at the back of the car are not needed early.
export function feasible(ranks: number[], W: number) {
  const suf = new Array<number>(ranks.length);
  let m = Infinity;
  for (let i = ranks.length - 1; i >= 0; i--) { m = Math.min(m, ranks[i]); suf[i] = m; }
  for (let i = 0; i < ranks.length; i++) if (ranks[i] > suf[i] + W) return false;
  return true;
}

/** cost(a,b): indices 0 = start, 1..n = items. Returns items in visiting order. */
export function solve<T>(items: T[], rankOf: (t: T) => number, cost: (a: number, b: number) => number, W: number): T[] {
  const n = items.length;
  if (n < 2) return [...items];
  const rk = [-1, ...items.map(rankOf)];
  const left = new Set(items.map((_, i) => i + 1));
  let cur = 0, path: number[] = [];
  while (left.size) {
    let minR = Infinity;
    for (const i of left) minR = Math.min(minR, rk[i]);
    let bi = -1, bc = Infinity;
    for (const i of left) if (rk[i] <= minR + W) { const c = cost(cur, i); if (c < bc) { bc = c; bi = i; } }
    path.push(bi); left.delete(bi); cur = bi;
  }
  const len = (p: number[]) => { let t = 0, c = 0; for (const i of p) { t += cost(c, i); c = i; } return t; };
  const ok = (p: number[]) => feasible(p.map((i) => rk[i]), W);
  let best = len(path), imp = true, g = 0;
  while (imp && g++ < 40) {
    imp = false;
    for (let i = 0; i < n - 1; i++) for (let k = i + 1; k < n; k++) {
      const q = path.slice(0, i).concat(path.slice(i, k + 1).reverse(), path.slice(k + 1));
      const L = len(q); if (L < best - 1e-6 && ok(q)) { path = q; best = L; imp = true; }
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      if (i === j) continue;
      const q = path.slice(); const [x] = q.splice(i, 1); q.splice(j, 0, x);
      const L = len(q); if (L < best - 1e-6 && ok(q)) { path = q; best = L; imp = true; }
    }
  }
  return path.map((i) => items[i - 1]);
}
