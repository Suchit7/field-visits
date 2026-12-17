import type { Visit } from './visits';
export function load(): Visit[] {
  const rows = Object.keys(localStorage)
    .filter((key) => key.startsWith('visits:'))
    .map(
      (key) =>
        JSON.parse(localStorage.getItem(key)!) as Visit & { receipt?: boolean }
    );
  const synced = new Set(rows.filter((v) => v.receipt).map((v) => v.id));
  return rows
    .filter((v) => !v.receipt)
    .map((v) => ({
      ...v,
      photo: v.photo ?? null,
      status: v.status ?? (synced.has(v.id) ? 'Synced' : 'Pending'),
    }))
    .sort((a, b) => b.time - a.time);
}
export function insert(v: Visit) {
  localStorage.setItem('visits:' + v.id, JSON.stringify(v));
}
function change(id: string, patch: Partial<Visit>) {
  insert({ ...JSON.parse(localStorage.getItem('visits:' + id)!), ...patch });
}
export function attach(id: string, photo: string) {
  change(id, { photo, status: 'Pending' });
}
export function updateStatus(id: string, status: 'Synced' | 'Failed') {
  change(id, { status });
}
