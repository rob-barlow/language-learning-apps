// Home: the verbs in blocks of ten ranks, each with a progress bar and a Practise button. By default the block
// being worked on is open to show its ten verbs, with the block before it and two after it listed closed, then one line
// for the whole path (its range and overall percentage). "View all" on that line switches to dropdown groups of a hundred ranks
// (1-100, 101-200, ...), each with an overall percentage. Pressing anywhere on a block's or group's row opens or closes it,
// and opening one closes the one that was open (decision 0011, section 3; K14, K20).

import { useState } from 'react';
import { verbLabel } from '../../lib/text.js';
import { buildGroups, groupsShown, overallPercent, windowBlocks } from '../../lib/roadmap.js';
import { LEVELS } from '../../lib/knowledgeSettings.js';
import { STAGES, rangeKey, stageText, stageToTake } from '../../lib/vocabTest.js';
import language from '@language';

const range = (from, to) => (from === to ? `${from}` : `${from}–${to}`);

// A coloured square for a verb's level. Needs a quick check: striped. (A claimed verb just shows as Known.)
export function LevelCell({ verb, className = '' }) {
  const classes = ['c', `l${verb.shown}`, verb.decayed && 'decayed', className].filter(Boolean).join(' ');
  return <i className={classes} aria-hidden="true" />;
}

const levelText = v => (v.decayed ? 'quick check' : LEVELS[v.shown]);

function VerbList({ block }) {
  return (
    <ul className="verbs">
      {block.verbs.map(v => (
        <li className="v" key={v.verb.verb}>
          <LevelCell verb={v} />
          <span className="t">
            <b>{verbLabel(v.verb)}</b>
            <span>{v.verb.english}</span>
          </span>
          <span className="r">
            <span className={v.decayed ? 'chip warn' : 'chip'}>{levelText(v)}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

// The Test button of a block or group: the next stage of the vocab test (lib/vocabTest.js) for that range.
function TestButton({ range, passes, onTest }) {
  const passed = passes[rangeKey(range)] ?? 0;
  const stage = stageToTake(passed);
  const title = passed >= STAGES ? 'All four stages passed. Take stage 4 again' : `Test, stage ${stage} of ${STAGES}: ${stageText(stage, language.name)}`;
  return (
    <button type="button" className="ghost" onClick={e => { e.stopPropagation(); onTest(range); }} title={title}>
      Test{passed > 0 && <span className="stagepass">{` ${passed}/${STAGES}`}</span>}
    </button>
  );
}

function BlockRow({ block, here, open, onToggle, onPractise, onTest, passes }) {
  const label = range(block.from, block.to);
  return (
    <div className={here ? 'block here' : 'block'}>
      {/* The row itself takes the click (so does a touch anywhere on it); the range button is there for the keyboard, and
          its click bubbles up to the row, so it must not toggle on its own. */}
      <div className="row" onClick={onToggle}>
        <button type="button" className="rng" aria-expanded={open} title={open ? 'Hide the verbs' : 'Show the verbs'}>
          {label}
        </button>
        <span className="bar" role="progressbar" aria-label={`Vocab ${label}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={block.percent}>
          <i style={{ width: `${block.percent}%` }} />
        </span>
        <span className="pc">{block.percent}%</span>
        <button type="button" className="ghost" onClick={e => { e.stopPropagation(); onPractise({ from: block.from, to: block.to }); }}>Practise</button>
        <TestButton range={{ from: block.from, to: block.to }} passes={passes} onTest={onTest} />
      </div>
      {here && <div className="tagline">You are here</div>}
      {open && <VerbList block={block} />}
    </div>
  );
}

// What "Practise next" holds, from the planned sitting: reviews that are due, verbs to firm up, new verbs.
function NextUp({ plan }) {
  if (plan.length === 0) return <p className="sub">You are all caught up: nothing is due and no new verbs are left.</p>;
  const count = kind => plan.filter(item => item.kind === kind).length;
  const parts = [[count('due'), 'to review'], [count('weak'), 'to firm up'], [count('new'), 'new']]
    .filter(([n]) => n > 0)
    .map(([n, what]) => `${n} ${what}`);
  return <p className="sub">Next practice session: {plan.length} verb{plan.length === 1 ? '' : 's'}: {parts.join(', ')}.</p>;
}

// One dropdown group: its range, an overall bar and percentage, and, when open, its blocks.
// `onPractise` is left out when there is nothing to practise in the group (no review due, no new verb to start).
function Group({ group, open, onToggle, onPractise, onTest, passes, children }) {
  const label = range(group.from, group.to);
  // A greyed-out group (two hundreds ahead) is only there to show what is coming: it cannot be opened or practised.
  if (group.locked) {
    return (
      <div className="group locked" title="Opens when you get to the hundred before it">
        <div className="row">
          <span className="rng">{label}</span>
          <span className="bar" role="progressbar" aria-label={`Vocab ${label}, not open yet`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={group.percent}>
            <i style={{ width: `${group.percent}%` }} />
          </span>
          <span className="pc">{group.percent}%</span>
        </div>
      </div>
    );
  }
  return (
    <div className="group">
      <div className="row" onClick={onToggle}>
        <button type="button" className="rng" aria-expanded={open} title={open ? 'Hide these blocks' : 'Show these blocks'}>
          {label}
        </button>
        <span className="bar" role="progressbar" aria-label={`Vocab ${label}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={group.percent}>
          <i style={{ width: `${group.percent}%` }} />
        </span>
        <span className="pc">{group.percent}%</span>
        {onPractise && (
          <button type="button" className="ghost" onClick={e => { e.stopPropagation(); onPractise(); }} title={`A practice session with only the verbs ranked ${range(group.from, group.to)}`}>
            Practise
          </button>
        )}
        <TestButton range={{ from: group.from, to: group.to }} passes={passes} onTest={onTest} />
      </div>
      {open && <div className="gbody">{children}</div>}
    </div>
  );
}

// `blocks` and `frontier` come from lib/roadmap.js and `plan` from lib/sitting.js. `onPractise({ from, to })` practises a
// range of ranks; `onPractiseNext` starts the planned sitting, `onPractiseGroup({ from, to })` one limited to a group of
// 100 and `planWithin(group)` is what that sitting would hold.
export default function Roadmap({ blocks, frontier, plan, onPractise, onPractiseNext, onPractiseGroup, onTest, passes = {}, planWithin }) {
  // At most one block is open. `picked` is undefined until the player presses a row (then the current block is open),
  // null when they have closed the open block, or the index of the block they opened.
  const [picked, setPicked] = useState(undefined);
  const openIndex = picked === undefined ? frontier : picked;
  const toggle = index => setPicked(index === openIndex ? null : index);

  const [viewAll, setViewAll] = useState(false); // the groups of a hundred, instead of the window around the current block
  const groups = buildGroups(blocks);
  const here = blocks[frontier];
  // Groups work like the blocks: at most one is open. The group holding the current block starts open (`pickedGroup`
  // undefined); pressing a group's row opens it and closes the other, and pressing the open one closes it (null).
  const [pickedGroup, setPickedGroup] = useState(undefined);
  const openGroup = pickedGroup === undefined ? groups.find(g => g.blocks.some(b => b.index === frontier))?.index : pickedGroup;
  const groupOpen = group => group.index === openGroup;
  const flip = group => setPickedGroup(group.index === openGroup ? null : group.index);
  if (!here) return null;
  // The one line under the blocks covers what can be studied: the groups "View all" lists, without the greyed-out one
  const listed = groupsShown(groups, frontier);
  const listedBlocks = listed.filter(g => !g.locked).flatMap(g => g.blocks);

  const blockRow = block => (
    <BlockRow
      key={block.index}
      block={block}
      here={block.index === frontier}
      open={block.index === openIndex}
      onToggle={() => toggle(block.index)}
      onPractise={onPractise}
      onTest={onTest}
      passes={passes}
    />
  );

  return (
    <section className="panel roadmap">
      <div className="head">
        <NextUp plan={plan} />
        {plan.length > 0 && <button type="button" onClick={onPractiseNext}>Practise next</button>}
      </div>
      {viewAll ? (
        <>
          <div className="fold"><span>All blocks, in groups of 100</span><button type="button" className="link" onClick={() => setViewAll(false)}>Show less</button></div>
          {listed.map(group => (
            <Group
              key={group.index}
              group={group}
              open={groupOpen(group)}
              onToggle={() => flip(group)}
              onPractise={planWithin(group).length > 0 ? () => onPractiseGroup(group) : undefined}
              onTest={onTest}
              passes={passes}
            >
              {group.blocks.map(block => blockRow(block))}
            </Group>
          ))}
        </>
      ) : (
        <>
          {windowBlocks(blocks, frontier).map(blockRow)}
          {/* the whole path in one line: its range and overall percentage, and the way to the groups */}
          <div className="fold">
            <span>Blocks {range(listedBlocks[0].from, listedBlocks.at(-1).to)} · {overallPercent(listedBlocks)}%</span>
            <button type="button" className="link" onClick={() => setViewAll(true)}>View all</button>
          </div>
        </>
      )}
      <div className="legend">
        {LEVELS.map((name, i) => <span key={name}><i className={`c l${i}`} />{name}</span>)}
        <span><i className="c l4 decayed" />needs a quick check</span>
      </div>
    </section>
  );
}
