import test from 'node:test';
import assert from 'node:assert/strict';
import { planSync, mergePiles, samePiles, importQuestion } from '../src/lib/sync.js';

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

test('import question lists the verbs and the points, and mentions the cap only when it bites', () => {
  assert.deepEqual(importQuestion(3, 0, 150000), {
    title: "Add this device's progress to your account?",
    message: "You have progress here that isn't in your account yet:",
    items: ['3 verbs you sorted'],
    note: "If you discard it, your account's progress is used instead.",
  });
  assert.deepEqual(importQuestion(1, 4500, 150000).items, ['1 verb you sorted', '4,500 points']);
  assert.deepEqual(importQuestion(0, 200000, 150000).items, ['200,000 points (at most 150,000 can be added)']);
  assert.deepEqual(importQuestion(0, 0, 150000, { verbs: 1, claims: 2 }).items, [
    'your answers for 1 verb',
    '2 verbs you marked as already known',
  ]);
  assert.deepEqual(importQuestion(2, 0, 150000, { verbs: 40 }).items, ['2 verbs you sorted', 'your answers for 40 verbs']);
});
