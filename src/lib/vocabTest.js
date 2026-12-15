// Test your vocab (K19): one pass through every verb of a range (a block or a group of 100), each asked exactly once.
// A range has four stages, the rungs of the question ladder (lib/sitting.js) in order: choose language to English,
// choose English to language, type language to English, type English to language. Getting every verb right passes a
// stage and unlocks the next. Pure: the passes are kept by hooks/useTestPasses.js.

import { LADDER } from './sitting.js';

export const STAGES = LADDER.length;

// The ladder rung a stage asks (stages count from 1)
export const rungOfStage = stage => stage - 1;

// "31-40": how a range is named in the address and as a key for what has been passed
export const rangeKey = range => `${range.from}-${range.to}`;

// The stage a test of a range is at: the one after the highest passed, and the top stage again once all are passed
export const stageToTake = passed => Math.min((passed ?? 0) + 1, STAGES);

// `passes` maps a range key to the highest stage passed. -> the new map (the old one is not changed)
export function withPass(passes, range, stage) {
  const key = rangeKey(range);
  return (passes[key] ?? 0) >= stage ? passes : { ...passes, [key]: stage };
}

// The test's questions: every verb of the range once, in a random order, all at the stage's rung.
// `random` is injectable so a test can fix the order.
export function testItems(verbs, range, stage, random = Math.random) {
  const items = verbs
    .filter(v => v.rank >= range.from && v.rank <= range.to)
    .map(verb => ({ verb, rung: rungOfStage(stage) }));
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

// Short words for a stage, for the button's hint, the crumb and the result: "Choose French to English" and so on
export function stageText(stage, languageName) {
  const { format, dir } = LADDER[rungOfStage(stage)];
  const how = format === 'choice' ? 'Choose' : 'Type';
  return dir === 'fr-en' ? `${how} ${languageName} to English` : `${how} English to ${languageName}`;
}
