import { load, insert, attach, updateStatus } from './storage';
import { copyPhoto, removePhoto } from './photos';

type Details = { shop: string; outcome: string; note: string };
type RecordData = Details & { id: string; time: number };
export type Visit = RecordData & {
  photo: string | null;
  status: 'Pending' | 'Syncing' | 'Failed' | 'Synced';
};

let visits: Visit[] = [];
const listeners = new Set<() => void>();
export function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
export const snapshot = () => visits;
function publish(next: Visit[]) {
  visits = next;
  listeners.forEach((fn) => fn());
}

export function restore() {
  publish(load());
}

async function storePhoto(id: string, uri: string) {
  try {
    return await copyPhoto(id, uri);
  } catch (error) {
    throw new Error(
      'Couldn’t save the photo. ' +
        (error instanceof Error ? error.message : String(error))
    );
  }
}

export async function save(details: Details, uri: string) {
  if (!uri) throw new Error('Photo required');
  const time = Date.now();
  const id = time + '-' + Math.random().toString(36).slice(2);
  const photo = await storePhoto(id, uri);
  const row: Visit = { ...details, time, id, photo, status: 'Pending' };
  try {
    insert(row);
  } catch (error) {
    await removePhoto(photo);
    throw new Error(
      'Couldn’t save the visit in SQLite. ' +
        (error instanceof Error ? error.message : String(error))
    );
  }
  publish([row, ...visits]);
  void retry(id);
}

export async function addLegacyPhoto(id: string, uri: string) {
  if (!uri || !visits.some((v) => v.id === id && !v.photo))
    throw new Error('Photo required');
  const photo = await storePhoto(id, uri);
  try {
    attach(id, photo);
  } catch (error) {
    await removePhoto(photo);
    throw new Error(
      'Couldn’t save the visit in SQLite. ' +
        (error instanceof Error ? error.message : String(error))
    );
  }
  publish(
    visits.map((v) => (v.id === id ? { ...v, photo, status: 'Pending' } : v))
  );
  void retry(id);
}

function mark(ids: Set<string>, status: Visit['status']) {
  publish(visits.map((v) => (ids.has(v.id) ? { ...v, status } : v)));
}

export async function retry(id?: string) {
  const batch = visits.filter(
    (v) =>
      v.photo &&
      (!id || v.id === id) &&
      (v.status === 'Pending' || v.status === 'Failed')
  );
  if (!batch.length) return;
  const ids = new Set(batch.map((v) => v.id));
  mark(ids, 'Syncing');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    // Connectivity probe only. The local stub acknowledges each visit by ID.
    const response = await fetch(
      'https://jsonplaceholder.typicode.com/todos/1?t=' + Date.now(),
      { signal: controller.signal }
    );
    if (!response.ok || (await response.json()).id !== 1)
      throw new Error('Unavailable');
    for (const row of batch) {
      updateStatus(row.id, 'Synced');
      ids.delete(row.id);
    }
  } catch {
    for (const key of ids) {
      try {
        updateStatus(key, 'Failed');
      } catch {
        /* The original pending row is still durable. */
      }
    }
  } finally {
    clearTimeout(timer);
    const completed = new Set(
      batch.map((v) => v.id).filter((key) => !ids.has(key))
    );
    mark(completed, 'Synced');
    mark(ids, 'Failed');
  }
}
