import test from 'node:test';
import assert from 'node:assert/strict';
import { planSync, mergePiles, samePiles, importMessage } from '../src/lib/sync.js';

const local = { être: 'always', avoir: 'dont', aller: 'sometimes' };
const server = { être: 'dont', faire: 'always' };

test('anonymous progress: verbs the account lacks are offered; conflicts are not', () => {
  const { extra } = planSync({ local, server, owner: null, sub: 'S' });
  assert.deepEqual(extra, { avoir: 'dont', aller: 'sometimes' }); // "être" exists on the server, so it is not offered
});

test('progress that already belongs to this account: offline edits are offered too', () => {
  const { extra } = planSync({ local, server, owner: 'S', sub: 'S' });
  assert.deepEqual(extra, { avoir: 'dont', aller: 'sometimes' });
});

test("progress that belongs to a DIFFERENT account is never offered (shared computer)", () => {
  const { extra } = planSync({ local, server, owner: 'someone-else', sub: 'S' });
  assert.deepEqual(extra, {});
});

test('nothing to offer when the account already has everything', () => {
  assert.deepEqual(planSync({ local: { être: 'dont' }, server, owner: null, sub: 'S' }).extra, {});
});

test('merge: the server wins when both have a verb', () => {
  assert.deepEqual(mergePiles(server, { être: 'always', avoir: 'dont' }), { être: 'dont', faire: 'always', avoir: 'dont' });
});

test('samePiles', () => {
  assert.equal(samePiles({ a: 'dont' }, { a: 'dont' }), true);
  assert.equal(samePiles({ a: 'dont' }, { a: 'always' }), false);
  assert.equal(samePiles({ a: 'dont' }, { a: 'dont', b: 'dont' }), false);
  assert.equal(samePiles({}, {}), true);
});

test('mayOffer: anonymous or same-account progress may be offered, another account\'s may not', () => {
  assert.equal(planSync({ local, server, owner: null, sub: 'S' }).mayOffer, true);
  assert.equal(planSync({ local, server, owner: 'S', sub: 'S' }).mayOffer, true);
  assert.equal(planSync({ local, server, owner: 'someone-else', sub: 'S' }).mayOffer, false);
});

test('import prompt lists the verbs and the points, and mentions the cap only when it bites', () => {
  assert.equal(
    importMessage(3, 0, 150000),
    "You have progress on this device that isn't in your account yet:\n• 3 verbs you sorted\n\nOK: add it to your account.\nCancel: discard it and use your account's progress.",
  );
  assert.match(importMessage(1, 4500, 150000), /• 1 verb you sorted\n• 4,500 points\n/);
  assert.match(importMessage(0, 200000, 150000), /• 200,000 points \(at most 150,000 can be added\)/);
});
