import { randomUUID } from 'expo-crypto';
import NetInfo, { type NetInfoState } from '@react-native-community/netinfo';
import { isOnline, sendVisit } from './fakeServer';
import { load, insert, updateStatus } from './storage';
import { copyPhoto, removePhoto } from './photos';

type Details = { shop: string; outcome: string; note: string };
type RecordData = Details & { id: string; time: number };
export type Visit = RecordData & {
  photo: string | null;
  syncError?: string;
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

export async function save(details: Details, uri?: string) {
  const time = Date.now();
  const id = randomUUID();
  const photo = uri ? await storePhoto(id, uri) : null;
  const row: Visit = { ...details, time, id, photo, status: 'Pending' };
  try {
    insert(row);
  } catch (error) {
    if (photo) removePhoto(photo);
    throw new Error(
      'Couldn’t save the visit in SQLite. ' +
        (error instanceof Error ? error.message : String(error))
    );
  }
  publish([row, ...visits]);
  void retry();
}

function mark(id: string, status: Visit['status'], syncError?: string) {
  publish(visits.map((v) => (v.id === id ? { ...v, status, syncError } : v)));
}

async function deliver(visit: Visit) {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  mark(visit.id, 'Syncing');
  try {
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        controller.abort();
        reject(new Error('Sync timed out'));
      }, 8000);
    });
    await Promise.race([sendVisit(visit, controller.signal), timeout]);
    try {
      updateStatus(visit.id, 'Synced');
    } catch {
      throw new Error(
        'The server accepted the visit, but the phone could not save its sync status.'
      );
    }
    mark(visit.id, 'Synced');
  } catch (error) {
    try {
      updateStatus(visit.id, 'Failed');
    } catch {
      /* The durable pending row can still be retried. */
    }
    mark(
      visit.id,
      'Failed',
      error instanceof Error ? error.message : String(error)
    );
  } finally {
    clearTimeout(timer);
  }
}

// A single worker drains requests. New saves can join an active sync.
const queued = new Set<string>();
let active: Promise<void> | undefined;
async function drain() {
  while (queued.size) {
    // Rows are newest first. The last matching row is the oldest.
    let next: Visit | undefined;
    for (const visit of visits) {
      if (queued.has(visit.id) && (!next || visit.time <= next.time))
        next = visit;
    }
    if (!next) {
      queued.clear();
      break;
    }
    queued.delete(next.id);
    await deliver(next);
  }
}

export function retry(id?: string): Promise<void> {
  for (const visit of visits) {
    if (
      (!id || visit.id === id) &&
      (visit.status === 'Pending' || visit.status === 'Failed')
    ) {
      queued.add(visit.id);
    }
  }
  if (!active) {
    active = Promise.resolve().then(async () => {
      try {
        await drain();
      } finally {
        active = undefined;
      }
    });
  }
  return active;
}

export function watchNetwork() {
  let previous: boolean | undefined;
  return NetInfo.addEventListener((state: NetInfoState) => {
    const online = isOnline(state);
    if (previous === false && online) void retry();
    previous = online;
  });
}
