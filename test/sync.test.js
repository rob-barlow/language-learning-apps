import test from 'node:test';
import assert from 'node:assert/strict';
import { mayOffer, importQuestion } from '../src/lib/sync.js';

test("mayOffer: anonymous or same-account progress may be offered, another account's may not", () => {
  assert.equal(mayOffer(null, 'S'), true);
  assert.equal(mayOffer('S', 'S'), true);
  assert.equal(mayOffer('someone-else', 'S'), false); // a shared computer
});

test('import question lists the points and the history, and mentions the cap only when it bites', () => {
  assert.deepEqual(importQuestion(4500, 150000), {
    title: "Add this device's progress to your account?",
    message: "You have progress here that isn't in your account yet:",
    items: ['4,500 points'],
    note: "If you discard it, your account's progress is used instead.",
  });
  assert.deepEqual(importQuestion(200000, 150000).items, ['200,000 points (at most 150,000 can be added)']);
  assert.deepEqual(importQuestion(0, 150000, { verbs: 1, claims: 2 }).items, [
    'your answers for 1 verb',
    '2 verbs you marked as already known',
  ]);
  assert.deepEqual(importQuestion(10, 150000, { verbs: 40 }).items, ['10 points', 'your answers for 40 verbs']);
});
