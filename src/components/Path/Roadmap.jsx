// Home: "Practise next" and the groups of a hundred ranks (1-100, 101-200, ...) as cards, each opening its own page
// (GroupPage.jsx, where the blocks of ten, the practice and the test are). Only the groups up to two hundreds ahead are
// listed, the farthest greyed out (decision 0012; K14, K16, K23).

import { countOf } from '../../decks/index.js';
import { buildGroups, groupsShown, knownCount } from '../../lib/roadmap.js';

const range = (from, to) => (from === to ? `${from}` : `${from}–${to}`);

// What "Practise next" holds, from the planned sitting: reviews that are due, items to firm up, new items.
function NextUp({ deck, plan }) {
  if (plan.length === 0) return <p className="sub">You are all caught up: nothing is due and no new {deck.names.many} are left.</p>;
  const count = kind => plan.filter(item => item.kind === kind).length;
  const parts = [[count('due'), 'to review'], [count('weak'), 'to firm up'], [count('new'), 'new']]
    .filter(([n]) => n > 0)
    .map(([n, what]) => `${n} ${what}`);
  return <p className="sub">Next practice session: {countOf(deck, plan.length)}: {parts.join(', ')}.</p>;
}

// One group of 100, a card with no buttons: its range, an overall bar and percentage, and how many verbs are known and
// due. Pressing it opens the group's page. A greyed-out group (two hundreds ahead) is only there to show what is coming,
// so it cannot be pressed.
function GroupCard({ group, here, due, onOpen }) {
  const label = range(group.from, group.to);
  const bar = (
    <span className="bar" role="progressbar" aria-label={`Vocab ${label}${group.locked ? ', not open yet' : ''}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={group.percent}>
      <i style={{ width: `${group.percent}%` }} />
    </span>
  );
  if (group.locked) {
    return (
      <div className="group locked" title="Opens when you get to the hundred before it">
        <div className="row"><span className="rng">{label}</span>{bar}<span className="pc">{group.percent}%</span></div>
      </div>
    );
  }
  return (
    <button type="button" className="group" onClick={onOpen}>
      <span className="row"><span className="rng">{label}</span>{bar}<span className="pc">{group.percent}%</span><span className="chev" aria-hidden="true">›</span></span>
      <span className="meta">
        {knownCount(group.blocks)} of {group.blocks.reduce((n, b) => n + b.items.length, 0)} known
        {due > 0 && ` · ${due} due`}
        {here && ' · you are here'}
      </span>
    </button>
  );
}

// `blocks` and `frontier` come from lib/roadmap.js and `plan` from lib/sitting.js. `onPractiseNext` starts the planned
// session, `onOpenGroup({ from, to })` opens a group's page and `dueIn(group)` says how many of its verbs are due.
export default function Roadmap({ deck, blocks, frontier, plan, onPractiseNext, onOpenGroup, dueIn = () => 0 }) {
  if (!blocks[frontier]) return null;
  const listed = groupsShown(buildGroups(blocks), frontier);
  return (
    <section className="panel roadmap">
      <div className="head">
        <NextUp deck={deck} plan={plan} />
        {plan.length > 0 && <button type="button" onClick={onPractiseNext}>Practise next</button>}
      </div>
      {listed.map(group => (
        <GroupCard
          key={group.index}
          group={group}
          here={group.blocks.some(b => b.index === frontier)}
          due={dueIn(group)}
          onOpen={() => onOpenGroup({ from: group.from, to: group.to })}
        />
      ))}
    </section>
  );
}
