import { openDatabaseSync } from 'expo-sqlite';
import type { Visit } from './visits';

let database: ReturnType<typeof openDatabaseSync>;
export function load(): Visit[] {
  database ??= openDatabaseSync('visits.db');
  database.execSync(`
    PRAGMA busy_timeout = 3000;
    CREATE TABLE IF NOT EXISTS visits (
      id TEXT PRIMARY KEY NOT NULL, time INTEGER NOT NULL,
      shop TEXT NOT NULL, outcome TEXT NOT NULL, note TEXT NOT NULL,
      photo TEXT, status TEXT NOT NULL DEFAULT 'Pending'
    );
  `);
  return database.getAllSync<Visit>(
    'SELECT id,time,shop,outcome,note,photo,status FROM visits ORDER BY time DESC, rowid DESC'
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

export function updateStatus(id: string, status: 'Synced' | 'Failed') {
  database.runSync('UPDATE visits SET status=? WHERE id=?', status, id);
}
