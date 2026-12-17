import { openDatabaseSync } from 'expo-sqlite';
import { readAll } from './legacy';
import type { Visit } from './visits';

let database: ReturnType<typeof openDatabaseSync>;
export function load(): Visit[] {
  database ??= openDatabaseSync('field-visits.db');
  database.execSync(`
    PRAGMA busy_timeout = 3000;
    CREATE TABLE IF NOT EXISTS visits (
      id TEXT PRIMARY KEY NOT NULL, time INTEGER NOT NULL,
      shop TEXT NOT NULL, outcome TEXT NOT NULL, note TEXT NOT NULL,
      photo TEXT, status TEXT NOT NULL DEFAULT 'Pending',
      legacy INTEGER NOT NULL DEFAULT 0,
      CHECK (legacy = 1 OR (photo IS NOT NULL AND length(photo)>0))
    );
  `);
  if (
    !database.getFirstSync<{ user_version: number }>('PRAGMA user_version')
      ?.user_version
  ) {
    const old: (Visit & { receipt?: boolean })[] = [];
    let incomplete = false;
    try {
      for (const raw of readAll()) {
        try {
          if (!raw) {
            incomplete = true;
            continue;
          }
          const row = JSON.parse(raw);
          if (
            typeof row?.id !== 'string' ||
            !Number.isFinite(row.time) ||
            typeof row.shop !== 'string' ||
            typeof row.outcome !== 'string' ||
            typeof row.note !== 'string'
          ) {
            incomplete = true;
            continue;
          }
          old.push(row);
        } catch {
          incomplete = true;
        }
      }
    } catch {
      incomplete = true;
    }
    const synced = new Set(old.filter((v) => v.receipt).map((v) => v.id));
    database.withTransactionSync(() => {
      for (const v of old) {
        if (!v.receipt)
          database.runSync(
            'INSERT INTO visits(id,time,shop,outcome,note,status,legacy) VALUES(?,?,?,?,?,?,1) ON CONFLICT(id) DO NOTHING',
            v.id,
            v.time,
            v.shop,
            v.outcome,
            v.note,
            synced.has(v.id) ? 'Synced' : 'Pending'
          );
      }
      if (!incomplete) database.execSync('PRAGMA user_version = 1');
    });
    if (incomplete)
      console.warn(
        'Some previous visit files could not be imported. They are preserved for the next launch.'
      );
  }
  return database.getAllSync<Visit>(
    'SELECT id,time,shop,outcome,note,photo,status FROM visits ORDER BY time DESC'
  );
}

export function insert(v: Visit) {
  database.runSync(
    'INSERT INTO visits(id,time,shop,outcome,note,photo) VALUES(?,?,?,?,?,?)',
    v.id,
    v.time,
    v.shop,
    v.outcome,
    v.note,
    v.photo
  );
}

export function attach(id: string, photo: string) {
  if (
    !database.runSync(
      "UPDATE visits SET photo=?,legacy=0,status='Pending' WHERE id=? AND photo IS NULL",
      photo,
      id
    ).changes
  )
    throw new Error('Visit not available');
}

export function updateStatus(id: string, status: 'Synced' | 'Failed') {
  database.runSync('UPDATE visits SET status=? WHERE id=?', status, id);
}
