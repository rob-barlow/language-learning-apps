// The card: the question, the answer box (or, for a multiple choice card, the options), and the buttons. After
// answering it also shows the feedback and the "next" controls.

import { useEffect, useRef, useState } from 'react';
import language from '@language';
import { describeCard } from '../lib/card.js';
import { KNOWN } from '../lib/knowledgeSettings.js';
import { LADDER } from '../lib/sitting.js';
import Choices from './Choices.jsx';
import Feedback from './Feedback.jsx';

// `level` is how well the card's verb is known (verbKnowledge's result), `onClaim`/`onUnclaim` take a verb: the
// "I already know this" button (decision 0011 section 4).
export default function FlashCard({ quiz, level, onClaim, onUnclaim }) {
  const { card, outcome, input, setInput, submit, choose, giveUp, nextCard, countAsCorrect } = quiz;
  const answered = outcome !== null;
  const choice = card?.format === 'choice';

  // The card whose verb was just marked as known here. A correct answer the same day already counts as proof, so the
  // level alone would not say "claimed" and the click would seem to do nothing.
  const [claimedOn, setClaimedOn] = useState(null);

  const answerBox = useRef(null);
  const nextButton = useRef(null);

  // Focus follows the flow: the answer box for each new question, the Next button once answered.
  useEffect(() => {
    if (card) answerBox.current?.focus(); // a multiple choice card has no box
  }, [card?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (answered) nextButton.current.focus();
  }, [answered, card?.id]);

  const text = card
    ? describeCard(card, language)
    : { tag: '', prompt: 'Nothing here yet', sub: 'No verbs in this selection. Pick more verbs, or untick "Hide verbs I know".' };

  return (
    <div className="card">
      {/* A guided card says which step of the ladder it is: 1 is the easiest, multiple choice */}
      <div className="tag" id="tag">{text.tag}{card?.rung !== undefined && ` · step ${card.rung + 1} of ${LADDER.length}`}</div>
      <p className="prompt" id="prompt">{text.prompt}</p>
      <p className="sub" id="sub">{text.sub}</p>

      {choice ? (
        // once answered: the right option shows green, and a wrong pick red. The number keys do nothing with a dialog open.
        <Choices card={card} onChoose={choose} answered={answered} chosen={outcome?.chosen} skipDialogs />
      ) : (
        <form
          id="form"
          autoComplete="off"
          onSubmit={e => {
            e.preventDefault();
            submit();
          }}
        >
          <input
            type="text"
            id="answer"
            ref={answerBox}
            value={input}
            onChange={e => setInput(e.target.value)}
            disabled={!card || answered}
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            aria-label="Your answer"
          />
          {card && !answered && <button type="submit" id="submit">Check</button>}
        </form>
      )}

      {card && !answered && (
        <div className="actions" id="actions1">
          <button type="button" className="ghost" id="dunno" onClick={giveUp}>I don't know</button>
        </div>
      )}

      {answered && <Feedback key={card.id} card={card} grade={outcome.grade} />}

      {answered && (
        <div className="actions" id="actions2">
          <button type="button" id="next" ref={nextButton} onClick={() => nextCard()}>Next →</button>
          {level?.claimed || claimedOn === card.id ? (
            <button type="button" className="ghost" id="claim" onClick={() => { setClaimedOn(null); onUnclaim(card.v.verb); }} title="Take back the claim that you know this verb">
              Marked as known · Undo
            </button>
          ) : outcome.correct && level && level.shown < KNOWN && ( // after a miss it would have no effect: a miss the same day outweighs a claim
            <button type="button" className="ghost" id="claim" onClick={() => { setClaimedOn(card.id); onClaim(card.v.verb); }} title="Mark this verb as one you already know">
              I already know this
            </button>
          )}
          {!outcome.correct && outcome.grade !== 'skip' && !choice && ( // nothing was typed on a multiple choice card, so nothing to dispute
            <button type="button" className="ghost" id="override" onClick={countAsCorrect}>Count as correct</button>
          )}
        </div>
      )}

      {/* On its own line: beside the buttons it read as one sentence with "I know it every time". */}
      {answered && outcome.reported && (
        <p id="reported" className="reported" role="status">Counted. Thanks, we'll review that answer.</p>
      )}
    </div>
  );
}
