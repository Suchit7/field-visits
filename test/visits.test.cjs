const assert = require('node:assert/strict');
const test = require('node:test');
const { createFixture } = require('./fixture.cjs');

test('a saved visit is still there after a restart', async (t) => {
  const f = createFixture(t);
  await f.save('Market', 'front.jpg');
  f.restart();
  const [visit] = f.app.snapshot();
  assert.equal(visit.shop, 'Market');
  assert.equal(visit.photo, 'front.jpg');
  assert.equal(visit.status, 'Synced');
});

test('a visit saved offline waits, then syncs when back online', async (t) => {
  const f = createFixture(t);
  f.network(false);
  await f.save('Market');
  assert.equal(f.status('Market'), 'Failed');
  assert.equal(f.server.acceptedCount(), 0);
  f.network(true);
  await f.idle();
  assert.equal(f.status('Market'), 'Synced');
});

test('sending the same visit twice creates no duplicate on the fake server', async (t) => {
  const f = createFixture(t);
  const visit = { id: 'same-id', shop: 'Market' };
  await f.server.sendVisit(visit);
  f.failNext();
  await f.server.sendVisit(visit);
  assert.equal(f.server.acceptedCount(), 1);
});

test('two syncs started together send each visit once', async (t) => {
  const f = createFixture(t);
  await f.queue('First', 'Second');
  await Promise.all([f.app.retry(), f.app.retry()]);
  assert.deepEqual(f.sent, ['First', 'Second']);
  assert.equal(f.server.acceptedCount(), 2);
});

test("one failed visit doesn't stop the others syncing", async (t) => {
  const f = createFixture(t);
  await f.queue('First', 'Second', 'Third');
  f.failNext();
  await f.app.retry();
  assert.equal(f.status('First'), 'Failed');
  assert.equal(f.status('Second'), 'Synced');
  assert.equal(f.status('Third'), 'Synced');
});

test('a visit without a photo saves and syncs', async (t) => {
  const f = createFixture(t);
  await f.save('Market');
  assert.equal(f.app.snapshot()[0].photo, null);
  assert.equal(f.status('Market'), 'Synced');
  assert.equal(f.server.acceptedCount(), 1);
});

test('simulating offline blocks delivery on a connected device', async (t) => {
  const f = createFixture(t);
  f.server.setSimulatedOffline(true);
  await f.save('Shop');
  assert.equal(f.server.acceptedCount(), 0);
  f.server.setSimulatedOffline(false);
  await f.app.retry();
  assert.equal(f.status('Shop'), 'Synced');
});

test('an eight-second timeout leaves the visit available for retry', async (t) => {
  const f = createFixture(t);
  f.stallNext();
  await f.save('Shop');
  assert.equal(f.status('Shop'), 'Failed');
  await f.app.retry();
  assert.equal(f.status('Shop'), 'Synced');
});

test('a stale offline reading is refreshed before failing a connected visit', async (t) => {
  const f = createFixture(t);
  f.staleNetwork();
  await f.save('Market');
  assert.equal(f.status('Market'), 'Synced');
});

test('Wi-Fi without internet explains the wait and retries when internet returns', async (t) => {
  const f = createFixture(t);
  f.internet(false);
  await f.save('Market');
  assert.match(f.app.snapshot()[0].syncError, /no internet access/);
  assert.equal(f.server.acceptedCount(), 0);
  f.internet(true);
  await f.idle();
  assert.equal(f.status('Market'), 'Synced');
  assert.equal(f.app.snapshot()[0].syncError, undefined);
});

test('a simulated server failure on Wi-Fi is identified and can be retried', async (t) => {
  const f = createFixture(t);
  f.failNext();
  await f.save('Market');
  const [visit] = f.app.snapshot();
  assert.match(visit.syncError, /fake server/);
  await f.app.retry(visit.id);
  assert.equal(f.status('Market'), 'Synced');
});
