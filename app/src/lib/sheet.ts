import type { Dataset, Row } from './model';

/** Reads the Shopee route spreadsheet; columns are found by header name. */
export async function readSheet(f: File): Promise<Dataset> {
  const XLSX = await import('xlsx'); // loaded only when a sheet is picked
  const wb = XLSX.read(await f.arrayBuffer());
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[wb.SheetNames[0]], { defval: '' });
  const pick = (r: Record<string, unknown>, ...ks: string[]) => {
    for (const k of Object.keys(r)) if (ks.some((x) => k.toLowerCase().includes(x))) return r[k];
    return '';
  };
  const num = (v: unknown) => parseFloat(String(v).replace(',', '.'));
  const out: Row[] = rows.map((r) => [parseInt(String(pick(r, 'stop'))) || 0, String(pick(r, 'spx', 'tn')), String(pick(r, 'address', 'endere')),
    String(pick(r, 'bairro', 'neighbo')), num(pick(r, 'latitude')), num(pick(r, 'longitude'))] as Row)
    .filter((r) => r[1] && isFinite(r[4]) && isFinite(r[5]));
  if (!out.length) throw new Error('empty');
  return { name: f.name.replace(/\.[^.]+$/, ''), rows: out, imp: Date.now() };
}
