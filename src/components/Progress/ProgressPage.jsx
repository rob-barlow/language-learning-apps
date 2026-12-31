// Progress: how the learning is going over time, from the answer history. Headline figures first, then how many verbs
// are Familiar or Known week by week, new Known verbs per week, where all the verbs are now, and a practice calendar.
// The history only says which verbs were practised each day, so the figures are verbs, not answer counts (lib/progress.js).

import { useMemo } from 'react';
import { titleOf } from '../../decks/index.js';
import { levelCounts, levelTimeline, streaks, verbsPractisedThisWeek } from '../../lib/progress.js';
import { utcToday } from '../../lib/knowledge.js';
import { FAMILIAR, KNOWN } from '../../lib/knowledgeSettings.js';
import { Calendar, GainedChart, LevelBar, TimelineChart } from './Charts.jsx';

function Tile({ value, label, note }) {
  return (
    <div className="ptile">
      <div className="pv">{value}</div>
      <div className="pl">{label}</div>
      {note && <div className="pn">{note}</div>}
    </div>
  );
}

export default function ProgressPage({ deck, history, knowledge, ready }) {
  const today = utcToday();
  const data = useMemo(() => {
    const timeline = levelTimeline(history.digest, history.claims, today);
    const shown = [...knowledge.values()].map(k => k.shown);
    return {
      timeline,
      known: shown.filter(s => s >= KNOWN).length,
      familiar: shown.filter(s => s >= FAMILIAR).length,
      streak: streaks(history.digest, today),
      practised: verbsPractisedThisWeek(history.digest, today),
      counts: levelCounts(deck, knowledge),
    };
  }, [deck, history, knowledge, today]);

  if (!ready) return <p className="sub">Loading your progress…</p>;
  if (!data.timeline.length) {
    return (
      <section className="panel">
        <h2>Progress</h2>
        <p className="sub">Answer a few questions and your progress will show up here.</p>
      </section>
    );
  }
  // the change over the last 7 days (the timeline has a point for a week ago)
  const weekAgo = data.timeline.at(-8);
  const knownThisWeek = data.timeline.at(-1).known - weekAgo.known;
  const familiarThisWeek = data.timeline.at(-1).familiar - weekAgo.familiar;
  const plus = n => (n > 0 ? `+${n} this week` : n < 0 ? `${n} this week` : 'no change this week');
  return (
    <section className="progress">
      <h2>Progress</h2>
      <div className="ptiles">
        <Tile value={data.known} label={`${titleOf(deck)} known`} note={plus(knownThisWeek)} />
        <Tile value={data.familiar} label="Familiar or better" note={plus(familiarThisWeek)} />
        <Tile value={data.streak.current === 1 ? '1 day' : `${data.streak.current} days`} label="Current streak" note={`best ${data.streak.best}`} />
        <Tile value={data.practised} label={`${titleOf(deck)} practised`} note="in the last 7 days" />
      </div>

      {/* two by two on a wide screen, one under another on a narrow one */}
      <div className="pgrid2">
      <div className="pcard">
        <h3>{titleOf(deck)} known over time</h3>
        <p className="sub">Day by day, the last 12 weeks. An item can slip back if it is not practised for a long time.</p>
        <TimelineChart deck={deck} points={data.timeline} />
      </div>
      <div className="pcard">
        <h3>New known {deck.names.many} each day</h3>
        <p className="sub">{titleOf(deck)} that reached Known on each day. The last 7 days are darker.</p>
        <GainedChart deck={deck} points={data.timeline} />
      </div>
      <div className="pcard">
        <h3>Where all {deck.items.length.toLocaleString('en-GB')} {deck.names.many} are now</h3>
        <LevelBar deck={deck} counts={data.counts} />
      </div>
      <div className="pcard">
        <h3>Practice calendar</h3>
        <p className="sub">A square for each day, darker when you practised more {deck.names.many}.</p>
        <Calendar deck={deck} digest={history.digest} today={today} />
      </div>
      </div>
    </section>
  );
}
