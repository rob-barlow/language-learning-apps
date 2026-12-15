import test from 'node:test';
import assert from 'node:assert/strict';
import { STAGES, rungOfStage, rangeKey, stageToTake, withPass, testItems, stageText } from '../src/lib/vocabTest.js';

const verbs = Array.from({ length: 30 }, (_, i) => ({ rank: i + 1, verb: `v${i + 1}`, english: `to v${i + 1}` }));

test('four stages, one per rung of the ladder', () => {
  assert.equal(STAGES, 4);
  assert.deepEqual([1, 2, 3, 4].map(rungOfStage), [0, 1, 2, 3]);
});

test('the stage to take is the one after the highest passed, and stays at the top', () => {
  assert.deepEqual([undefined, 0, 1, 3, 4].map(stageToTake), [1, 1, 2, 4, 4]);
});

test('a pass is kept per range and never goes down', () => {
  const range = { from: 11, to: 20 };
  const one = withPass({}, range, 2);
  assert.deepEqual(one, { '11-20': 2 });
  assert.equal(withPass(one, range, 1), one, 'a lower stage changes nothing');
  assert.deepEqual(withPass(one, { from: 1, to: 10 }, 1), { '11-20': 2, '1-10': 1 });
  assert.equal(rangeKey(range), '11-20');
});

test('the test asks each verb of the range once, all at the stage\'s rung', () => {
  const items = testItems(verbs, { from: 11, to: 20 }, 3);
  assert.equal(items.length, 10);
  assert.deepEqual(items.map(i => i.verb.rank).sort((a, b) => a - b), [11, 12, 13, 14, 15, 16, 17, 18, 19, 20]);
  assert.ok(items.every(i => i.rung === 2));
});

test('the order is shuffled, and a fixed random gives a fixed order', () => {
  const a = testItems(verbs, { from: 1, to: 10 }, 1, () => 0).map(i => i.verb.rank);
  const b = testItems(verbs, { from: 1, to: 10 }, 1, () => 0).map(i => i.verb.rank);
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
});

test('stage wording', () => {
  assert.deepEqual([1, 2, 3, 4].map(s => stageText(s, 'French')),
    ['Choose French to English', 'Choose English to French', 'Type French to English', 'Type English to French']);
});
