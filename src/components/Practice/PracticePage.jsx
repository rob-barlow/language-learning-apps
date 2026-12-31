// The practice page: free practice, a block of the path, "Practise next" or a vocab test. All that differs between them is
// the bar above the card and what comes after the last card; the card itself is always the same. What is asked, and the
// quiz that asks it, come from hooks/usePractice.js.

import language from '@language';
import FlashCard from '../FlashCard.jsx';
import RegularVerbs from '../RegularVerbs.jsx';
import SittingDone from '../SittingDone.jsx';
import Settings from '../Settings.jsx';
import Stats from '../Stats.jsx';
import TestDone from '../TestDone.jsx';
import { DEFAULT_DECK, titleOf } from '../../decks/index.js';
import { knowledgeOf } from '../../lib/knowledge.js';
import { PATH_HASH } from '../../lib/route.js';
import { STEPS } from '../../lib/sitting.js';
import { STAGES, stageText } from '../../lib/vocabTest.js';

// The block or group the bar shows while practising: the block asked, the group of a group sitting, or the current block
// for "Practise next"; none in free practice.
function shownBlockOf(route, { blocks, groups, frontier }) {
  if (route.range) return blocks.find(b => b.from === route.range.from && b.to === route.range.to);
  if (route.within) return groups.find(g => g.from === route.within.from && g.to === route.within.to);
  return route.next ? blocks[frontier] : null;
}

const crumbTitle = route => {
  if (route.test) return `Test ${route.test.from}–${route.test.to}`;
  if (route.range) return `Vocab ${route.range.from}–${route.range.to}`;
  return route.next ? 'Practise next' : 'Free practice';
};

export default function PracticePage({ route, practice, roadmap, knowledge, progress }) {
  const { deck, quiz, stage, beginTest, startSitting, changeSetting } = practice;
  const { sitting } = quiz;
  const running = sitting && !sitting.over;
  const shownBlock = shownBlockOf(route, roadmap);
  const cardLevel = quiz.card ? knowledgeOf(knowledge.knowledge, deck.keyOf(quiz.card.v)) : null;

  // The streak and points, and the card under them
  const card = (
    <>
      <Stats streak={quiz.streak} points={progress.points} saveFailed={progress.saveFailed} />
      <FlashCard deck={deck} quiz={quiz} level={cardLevel} onClaim={card => knowledge.claim(deck.keyOf(card.v))} />
    </>
  );

  return (
    <>
      <div className="crumb">
        {/* where you are: Learn, then what is being practised */}
        <span className="trail">
          <a href={PATH_HASH}>Learn</a>
          <span aria-hidden="true">›</span>
          <b>{crumbTitle(route)}</b>
          {deck.id !== DEFAULT_DECK && <span>· {titleOf(deck)}</span>}
        </span>
        {route.test && running && (
          <span>Stage <b>{stage}</b> of {STAGES} · {stageText(stage, language.name)}</span>
        )}
        {route.next && running && (
          <span>
            {route.within && <>Vocab <b>{route.within.from}–{route.within.to}</b> · </>}
            Practice session: <b>{sitting.done}</b> of {sitting.total} {deck.names.many} done
          </span>
        )}
      </div>
      {/* Progress while practising: the block or group being worked on, moving as the answers come in (a block has its own bar below) */}
      {shownBlock && !route.range && !sitting?.over && (
        <div className="quizbar">
          <span>Vocab <b>{shownBlock.from}–{shownBlock.to}</b></span>
          <span className="bar" role="progressbar" aria-label="Progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={shownBlock.percent}>
            <i style={{ width: `${shownBlock.percent}%` }} />
          </span>
          <b>{shownBlock.percent}%</b>
        </div>
      )}
      {/* a block's session: one bar, filling a little for each step up the ladder by any of its verbs (a right answer adds
          a step, a wrong one takes one off); full when every verb is right at step 4, which ends the session. */}
      {route.range && sitting?.steps && !sitting.over && sitting.total > 0 && (
        <BlockBar sitting={sitting} />
      )}
      {/* a test: one segment per verb, green for right and red for wrong as they are answered */}
      {route.test && running && sitting.total > 0 && (
        <div className="segments" role="progressbar" aria-label="Test progress" aria-valuemin={0} aria-valuemax={sitting.total} aria-valuenow={sitting.done}>
          {Array.from({ length: sitting.total }, (_, i) => {
            const r = sitting.results?.[i];
            return <i key={i} className={r ? (r.correct ? 'on' : 'bad') : undefined} />;
          })}
        </div>
      )}
      {route.test ? (
        sitting?.over ? (
          <TestDone
            deck={deck}
            sitting={sitting}
            range={route.test}
            stage={stage}
            onAgain={() => beginTest(stage)}
            onNextStage={() => beginTest(Math.min(stage + 1, STAGES))}
            onHome={() => route.go(PATH_HASH)}
          />
        ) : card
      ) : route.next || route.range ? (
        !knowledge.ready ? <p className="sub">Loading your progress…</p> : sitting?.over ? (
          <SittingDone
            deck={deck}
            sitting={sitting}
            block={route.range}
            onAnother={startSitting}
            onPath={() => route.go(PATH_HASH)}
          />
        ) : card
      ) : (
        <>
          <Settings deck={deck} settings={progress.settings} onChange={changeSetting} />
          {card}
          {/* the tables are for learning conjugation, so only in that mode */}
          {progress.settings.mode === 'conj' && <RegularVerbs />}
        </>
      )}
    </>
  );
}

function BlockBar({ sitting }) {
  const steps = sitting.steps.reduce((a, b) => a + b, 0);
  const most = sitting.total * STEPS;
  return (
    <span className="bar tall progress" role="progressbar" aria-label="Progress through the block" aria-valuemin={0} aria-valuemax={most} aria-valuenow={steps}>
      <i style={{ width: `${(100 * steps) / most}%` }} />
    </span>
  );
}
