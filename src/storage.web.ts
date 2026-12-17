import type { Visit } from './visits';

export function load(): Visit[] {
  return Object.keys(localStorage)
    .filter((key) => key.startsWith('visits:'))
    .map((key) => JSON.parse(localStorage.getItem(key)!) as Visit)
    .sort((a, b) => b.time - a.time);
}

export function insert(v: Visit) {
  localStorage.setItem('visits:' + v.id, JSON.stringify(v));
}

export function updateStatus(id: string, status: 'Synced' | 'Failed') {
  const row = localStorage.getItem('visits:' + id);
  if (row) insert({ ...JSON.parse(row), status });
}
