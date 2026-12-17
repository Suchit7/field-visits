const assert = require('node:assert/strict');
const test = require('node:test');
const { DatabaseSync } = require('node:sqlite');
const ts = require('typescript');
const fs = require('node:fs');
const vm = require('node:vm');

test('SQLite migration, required photos, offline restart and retry', async (t) => {
  const dir = fs.mkdtempSync(
    require('node:path').join(require('node:os').tmpdir(), 'visits-')
  );
  let db,
    online = false,
    calls = 0;
  t.after(() => {
    db.close();
    fs.rmSync(dir, { recursive: true });
  });
  const details = { shop: "Jo's", outcome: 'Follow up', note: 'Friday' };
  const legacy = { ...details, id: 'old', time: 1 };
  let migrations = 0;
  function load(name, deps) {
    const exports = {};
    vm.runInNewContext(
      ts.transpile(
        fs.readFileSync(__dirname + '/../src/' + name + '.ts', 'utf8'),
        {
          module: ts.ModuleKind.CommonJS,
          target: ts.ScriptTarget.ES2022,
        }
      ),
      {
        exports,
        require: (key) => deps[key],
        AbortController,
        setTimeout,
        clearTimeout,
        fetch: async () => {
          calls++;
          if (!online) throw Error('offline');
          return { ok: true, json: async () => ({ id: 1 }) };
        },
      }
    );
    return exports;
  }
  function restart() {
    db?.close();
    db = new DatabaseSync(dir + '/visits.db');
    const storage = load('storage', {
      './legacy': {
        readAll: () => {
          migrations++;
          return [
            ...(migrations === 1 ? [null, '{', '{}'] : []),
            JSON.stringify(legacy),
            JSON.stringify({ ...legacy, receipt: true }),
          ];
        },
      },
      'expo-sqlite': {
        openDatabaseSync: () => ({
          execSync: (sql) => db.exec(sql),
          runSync: (sql, ...args) => db.prepare(sql).run(...args),
          getFirstSync: (sql) => db.prepare(sql).get(),
          getAllSync: (sql) => db.prepare(sql).all(),
          withTransactionSync: (fn) => {
            db.exec('BEGIN');
            fn();
            db.exec('COMMIT');
          },
        }),
      },
    });
    const app = load('visits', {
      './storage': storage,
      './photos': { copyPhoto: (id, uri) => uri, removePhoto: () => {} },
    });
    app.restore();
    return app;
  }
  let app = restart();
  assert.equal(app.snapshot()[0].status, 'Synced');
  await assert.rejects(() => app.save(details, ''), /Photo required/);
  assert.throws(
    () =>
      db.exec(
        "INSERT INTO visits(id,time,shop,outcome,note) VALUES('bad',1,'','','')"
      ),
    /CHECK/
  );
  await app.addLegacyPhoto('old', 'one.jpg');
  await app.save(details, 'two.jpg');
  await new Promise((resolve) => setImmediate(resolve));
  app = restart();
  assert.equal(app.snapshot().length, 2);
  assert.ok(app.snapshot().every((v) => v.status === 'Failed' && v.photo));
  online = true;
  await Promise.all([app.retry(), app.retry()]);
  assert.equal(calls, 3);
  app = restart();
  assert.equal(migrations, 2);
  assert.ok(app.snapshot().every((v) => v.status === 'Synced'));
  assert.equal(app.snapshot()[0].photo, 'two.jpg');
  await app.retry();
  assert.equal(calls, 3);
});

test('Photo copy, incomplete files and database rollback', async (t) => {
  const dir = fs.mkdtempSync(
    require('node:path').join(require('node:os').tmpdir(), 'visit-photo-')
  );
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = require('node:url').fileURLToPath;
  const source = dir + '/original.jpg';
  fs.writeFileSync(source, 'example bytes');
  const uri = require('node:url').pathToFileURL(source).href;
  let truncate = true;
  const filesystem = {
    documentDirectory: require('node:url').pathToFileURL(dir + '/').href,
    async getInfoAsync(uri) {
      const path = file(uri);
      if (!fs.existsSync(path)) return { exists: false };
      return { exists: true, size: fs.statSync(path).size };
    },
    async makeDirectoryAsync(uri) {
      fs.mkdirSync(file(uri));
    },
    async copyAsync({ from, to }) {
      if (truncate) fs.writeFileSync(file(to), 'short');
      else
        fs.copyFileSync(
          from.startsWith('content:') ? source : file(from),
          file(to)
        );
    },
    async deleteAsync(uri) {
      fs.rmSync(file(uri), { force: true });
    },
  };
  function load(name, deps) {
    const exports = {};
    vm.runInNewContext(
      ts.transpile(
        fs.readFileSync(__dirname + '/../src/' + name + '.ts', 'utf8'),
        {
          module: ts.ModuleKind.CommonJS,
          target: ts.ScriptTarget.ES2022,
        }
      ),
      { exports, require: (key) => deps[key], Error }
    );
    return exports;
  }
  const photos = load('photos', { 'expo-file-system/legacy': filesystem });
  let inserts = 0;
  const app = load('visits', {
    './photos': photos,
    './storage': {
      insert() {
        inserts++;
        throw Error('write rejected');
      },
    },
  });
  await assert.rejects(app.save({}, uri), /incomplete/);
  assert.equal(inserts, 0);
  truncate = false;
  await assert.rejects(app.save({}, uri), /SQLite.*write rejected/);
  assert.equal(inserts, 1);
  assert.equal(app.snapshot().length, 0);
  assert.deepEqual(fs.readdirSync(dir + '/visit-photos'), []);
  for (const input of [uri, 'content://gallery/123']) {
    const name = await photos.copyPhoto('visit' + Math.random(), input);
    assert.deepEqual(
      fs.readFileSync(file(photos.photoUri(name))),
      fs.readFileSync(source)
    );
  }
});
