const { DatabaseSync } = require('node:sqlite');
const { randomUUID } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

// Run the app's TypeScript with native modules supplied by the test.
function load(name, modules, globals = {}) {
  const exports = {};
  const code = ts.transpile(
    fs.readFileSync(path.join(__dirname, '../src', name + '.ts'), 'utf8'),
    {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    }
  );
  vm.runInNewContext(code, {
    exports,
    require: (key) => modules[key],
    AbortController,
    clearTimeout,
    ...globals,
  });
  return exports;
}

function createFixture(t) {
  const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'visits-'));
  let db, app, unsubscribe, listener;
  let online = true,
    stall = false,
    fail = false;
  const sent = [];
  let reachable = true,
    stale = false;
  const state = () => ({
    isConnected: online,
    isInternetReachable: online && reachable,
  });
  const netInfo = {
    __esModule: true,
    default: {
      fetch: async () =>
        stale ? { isConnected: false, isInternetReachable: false } : state(),
      refresh: async () => state(),
      addEventListener(fn) {
        listener = fn;
        fn(state());
        return () => {
          listener = undefined;
        };
      },
    },
  };
  const server = load(
    'fakeServer',
    { '@react-native-community/netinfo': netInfo },
    {
      Math: {
        floor: Math.floor,
        random: () => {
          if (fail) {
            return 0.1;
          }
          return 0.5;
        },
      },
      setTimeout(fn, ms) {
        if (ms < 300 || ms > 1500) throw Error('Unexpected server delay');
        queueMicrotask(fn);
      },
    }
  );
  function restart() {
    unsubscribe?.();
    db?.close();
    const storage = load('storage', {
      'expo-sqlite': {
        openDatabaseSync(name) {
          db = new DatabaseSync(path.join(dir, name));
          return {
            execSync: (sql) => db.exec(sql),
            runSync: (sql, ...args) => db.prepare(sql).run(...args),
            getAllSync: (sql) => db.prepare(sql).all(),
          };
        },
      },
    });
    app = load(
      'visits',
      {
        './storage': storage,
        './photos': { copyPhoto: async (id, uri) => uri },
        'expo-crypto': { randomUUID },
        '@react-native-community/netinfo': netInfo,
        './fakeServer': {
          ...server,
          sendVisit(visit, signal) {
            sent.push(visit.shop);
            if (stall) {
              stall = false;
              return new Promise(() => {});
            }
            return server.sendVisit(visit, signal).finally(() => {
              fail = false;
            });
          },
        },
      },
      {
        setTimeout(fn, ms) {
          if (ms !== 8000) throw Error('Unexpected timeout');
          if (stall) queueMicrotask(fn);
        },
      }
    );
    app.restore();
    unsubscribe = app.watchNetwork();
  }
  restart();
  t.after(() => {
    unsubscribe();
    db.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });
  const idle = () => new Promise((resolve) => setImmediate(resolve));
  async function save(shop, photo) {
    await app.save({ shop, outcome: 'Follow up', note: 'Friday' }, photo);
    await idle();
  }
  return {
    get app() {
      return app;
    },
    server,
    sent,
    restart,
    idle,
    save,
    staleNetwork() {
      stale = true;
    },
    internet(value) {
      reachable = value;
      listener(state());
    },
    network(value) {
      online = value;
      listener(state());
    },
    status(shop) {
      return app.snapshot().find((v) => v.shop === shop).status;
    },
    failNext() {
      fail = true;
    },
    stallNext() {
      stall = true;
    },
    async queue(...shops) {
      server.setSimulatedOffline(true);
      for (const shop of shops) await save(shop);
      sent.length = 0;
      server.setSimulatedOffline(false);
    },
  };
}
module.exports = { createFixture };
