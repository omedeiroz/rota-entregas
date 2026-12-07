let worker: Worker | null = null, seq = 0;
const waiting = new Map<number, (o: number[]) => void>();
/** returns the visiting order (indices into ranks) computed in a Web Worker */
export function solveAsync(ranks: number[], D: number[][], win: number): Promise<number[]> {
  if (!worker) {
    worker = new Worker(new URL('./solver.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<{ id: number; order: number[] }>) => { waiting.get(e.data.id)?.(e.data.order); waiting.delete(e.data.id); };
  }
  const id = ++seq;
  return new Promise((res) => { waiting.set(id, res); worker!.postMessage({ id, ranks, D, win }); });
}
