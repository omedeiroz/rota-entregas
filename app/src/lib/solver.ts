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
/** greedy only: cheap, used while the full optimisation runs */
export function greedy<T>(items: T[], rankOf: (t: T) => number, cost: (a: number, b: number) => number, W: number): T[] {
  return solve(items, rankOf, cost, W, 0);
}

/** budgetMs: time allowed for the improvement passes (0 = greedy only) */
export function solve<T>(items: T[], rankOf: (t: T) => number, cost: (a: number, b: number) => number, W: number, budgetMs = 400): T[] {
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
  if (budgetMs <= 0) return path.map((i) => items[i - 1]);
  // cost matrix once, so the improvement passes don't call cost() millions of times
  const C: Float64Array[] = [];
  for (let a = 0; a <= n; a++) { const r = new Float64Array(n + 1); for (let b = 0; b <= n; b++) r[b] = a === b ? 0 : cost(a, b); C.push(r); }
  const len = (p: number[]) => { let t = 0, c = 0; for (let k = 0; k < p.length; k++) { t += C[c][p[k]]; c = p[k]; } return t; };
  const ok = (p: number[]) => feasible(p.map((i) => rk[i]), W);
  const deadline = Date.now() + budgetMs;
  let best = len(path), imp = true, g = 0;
  const q = new Array<number>(n);
  outer: while (imp && g++ < 40) {
    imp = false;
    for (let i = 0; i < n - 1; i++) {
      if (Date.now() > deadline) break outer;
      for (let k = i + 1; k < n; k++) {
        for (let x = 0; x < n; x++) q[x] = x < i || x > k ? path[x] : path[k - (x - i)];
        const L = len(q); if (L < best - 1e-6 && ok(q)) { path = q.slice(); best = L; imp = true; }
      }
    }
    for (let i = 0; i < n; i++) {
      if (Date.now() > deadline) break outer;
      for (let j = 0; j < n; j++) {
        if (i === j) continue;
        const v = path[i]; let w = 0;
        for (let x = 0; x < n; x++) { if (x === i) continue; if (w === j) q[w++] = v; q[w++] = path[x]; }
        if (w === j) q[w++] = v;
        const L = len(q); if (L < best - 1e-6 && ok(q)) { path = q.slice(); best = L; imp = true; }
      }
    }
  }
  return path.map((i) => items[i - 1]);
}
