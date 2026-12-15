// "Your path": the verbs in blocks of ten ranks, each with a progress bar and a Practise button. The block being worked
// on is open to show its ten verbs; any block's verbs open when its range is pressed. Blocks before and after the window
// are folded into one line each, with "show all" to list every block (decision 0011, section 3).

import { useState } from 'react';
import { verbLabel } from '../../lib/text.js';
import { windowItems } from '../../lib/roadmap.js';
import { KNOWN, LEVELS } from '../../lib/knowledgeSettings.js';

const range = (from, to) => (from === to ? `${from}` : `${from}–${to}`);

// A coloured square for a verb's level. Claimed: hollow. Needs a quick check: striped.
export function LevelCell({ verb, className = '' }) {
  const classes = ['c', `l${verb.shown}`, verb.claimed && 'claimed', verb.decayed && 'decayed', className].filter(Boolean).join(' ');
  return <i className={classes} aria-hidden="true" />;
}

const levelText = v => (v.decayed ? 'quick check' : v.claimed ? 'claimed' : LEVELS[v.shown]);

function VerbList({ block, onClaim, onUnclaim }) {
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
            {v.claimed ? (
              <button type="button" className="ghost small" onClick={() => onUnclaim(v.verb.verb)}>Undo</button>
            ) : v.shown < KNOWN ? (
              <button type="button" className="ghost small" onClick={() => onClaim(v.verb.verb)} title="Mark this verb as one you already know">
                I know this
              </button>
            ) : null}
          </span>
        </li>
      ))}
    </ul>
  );
}

function BlockRow({ block, here, open, onToggle, onPractise, onClaim, onUnclaim }) {
  const label = range(block.from, block.to);
  return (
    <div className={here ? 'block here' : 'block'}>
      <div className="row">
        <button type="button" className="rng" aria-expanded={open} onClick={onToggle} title={open ? 'Hide the verbs' : 'Show the verbs'}>
          {label}
        </button>
        <span className="bar" role="progressbar" aria-label={`Verbs ${label}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={block.percent}>
          <i style={{ width: `${block.percent}%` }} />
        </span>
        <span className="pc">{block.percent}%</span>
        <button type="button" className="ghost" onClick={() => onPractise({ from: block.from, to: block.to })}>Practise</button>
      </div>
      {here && <div className="tagline">You are here</div>}
      {open && <VerbList block={block} onClaim={onClaim} onUnclaim={onUnclaim} />}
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
  return <p className="sub">Next sitting: {plan.length} verb{plan.length === 1 ? '' : 's'}: {parts.join(', ')}.</p>;
}

// `blocks` and `frontier` come from lib/roadmap.js and `plan` from lib/sitting.js. `onPractise({ from, to })` practises a
// range of ranks; `onPractiseNext` starts the planned sitting.
export default function Roadmap({ blocks, frontier, plan, onPractise, onPractiseNext, onClaim, onUnclaim }) {
  const [showAll, setShowAll] = useState(false);
  const [toggled, setToggled] = useState(() => new Set()); // blocks whose open/closed state differs from the default
  const isOpen = index => (index === frontier) !== toggled.has(index);
  const toggle = index => setToggled(set => {
    const next = new Set(set);
    if (next.has(index)) next.delete(index); else next.add(index);
    return next;
  });

  const here = blocks[frontier];
  if (!here) return null;
  const items = windowItems(blocks, frontier, showAll);

  return (
    <section className="panel roadmap">
      <div className="head">
        <h2>Your path</h2>
        {plan.length > 0 && <button type="button" onClick={onPractiseNext}>Practise next</button>}
      </div>
      <NextUp plan={plan} />
      {items.map(item => item.type === 'fold' ? (
        <div className="fold" key={item.side}>
          <span>
            {item.blocks === 1 ? 'Block' : 'Blocks'} {range(item.from, item.to)}
            {' · '}{item.side === 'before' ? `done · ${item.percent}%` : item.percent === 0 ? 'not started' : `${item.percent}%`}
          </span>
          <button type="button" className="link" onClick={() => setShowAll(true)}>
            {item.side === 'after' ? `show all ${blocks.length}` : 'show'}
          </button>
        </div>
      ) : (
        <BlockRow
          key={item.block.index}
          block={item.block}
          here={item.block.index === frontier}
          open={isOpen(item.block.index)}
          onToggle={() => toggle(item.block.index)}
          onPractise={onPractise}
          onClaim={onClaim}
          onUnclaim={onUnclaim}
        />
      ))}
      {showAll && <div className="fold"><span /><button type="button" className="link" onClick={() => setShowAll(false)}>show less</button></div>}
      <div className="legend">
        {LEVELS.map((name, i) => <span key={name}><i className={`c l${i}`} />{name}</span>)}
        <span><i className="c l4 claimed" />claimed</span>
        <span><i className="c l4 decayed" />needs a quick check</span>
      </div>
    </section>
  );
}
