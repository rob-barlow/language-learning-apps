// The card: the question, the answer box (or, for a multiple choice card, the options), and the buttons. After
// answering it also shows the feedback and the "next" controls.

import { useEffect, useRef, useState } from 'react';
import language from '@language';
import { describeCard } from '../lib/card.js';
import { KNOWN, LEVELS } from '../lib/knowledgeSettings.js';
import { LADDER } from '../lib/sitting.js';
import Choices from './Choices.jsx';
import Feedback from './Feedback.jsx';

// `deck` is the word deck being asked. `level` is how well the card's item is known (verbKnowledge's result) and `onClaim` takes the card: the
// "I already know this" button (decision 0011 section 4). A claim is final: the item then simply shows as Known.
export default function FlashCard({ deck, quiz, level, onClaim }) {
  const { card, outcome, input, setInput, submit, choose, giveUp, nextCard, countAsCorrect } = quiz;
  const answered = outcome !== null;
  const choice = card?.format === 'choice';

  // The card whose verb was just marked as known here, so the click answers with something on screen.
  const [claimedOn, setClaimedOn] = useState(null);

  // The verb's level when this card appeared, so the answer can show how it moved. Set during render on purpose: the
  // first render of a card is before it is answered.
  const before = useRef({ id: null, shown: null });
  if (card && before.current.id !== card.id) before.current = { id: card.id, shown: level?.shown ?? null };

  const answerBox = useRef(null);
  const nextButton = useRef(null);

  // Focus follows the flow: the answer box for each new question, the Next button once answered.
  useEffect(() => {
    if (card) answerBox.current?.focus(); // a multiple choice card has no box
  }, [card?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    // preventScroll: after a wrong answer the feedback makes the card taller and the button lands below the screen; the
    // page must stay where it is so the feedback can be read (Enter still moves on, the button has the focus)
    if (answered) nextButton.current.focus({ preventScroll: true });
  }, [answered, card?.id]);

  const text = card
    ? describeCard(card, language)
    : { tag: '', prompt: 'Nothing here yet', sub: `No ${deck.names.many} in this selection. Pick more ${deck.names.many}, or untick "Hide ${deck.names.many} I know".` };

  return (
    <div className="card qcard">
      {/* A guided card says which step of the ladder it is: 1 is the easiest, multiple choice */}
      <div className="tag" id="tag">{text.tag}{card?.rung !== undefined && ` · step ${card.rung + 1} of ${LADDER.length}`}</div>
      <p className="prompt" id="prompt">{text.prompt}</p>
      {/* language → English meaning cards have nothing to say here, and an empty line would leave a gap */}
      {text.sub && <p className="sub" id="sub">{text.sub}</p>}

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

      {/* Visible feedback of improvement: where this item stands, and that it just moved up (or down) a level */}
      {answered && level && before.current.shown !== null && (
        <p className="levelnote" id="levelnote">
          {before.current.shown !== level.shown ? (
            <>This {deck.names.one}: {LEVELS[before.current.shown]} → <b className={level.shown > before.current.shown ? 'up' : undefined}>{LEVELS[level.shown]}</b></>
          ) : (
            <>This {deck.names.one}: <b>{LEVELS[level.shown]}</b></>
          )}
        </p>
      )}

      {answered && (
        <div className="actions" id="actions2">
          <button type="button" id="next" ref={nextButton} onClick={() => nextCard()}>Next →</button>
          {claimedOn === card.id ? (
            <span className="sub" id="claim" role="status">Now showing as Known</span>
          ) : outcome.correct && level && level.shown < KNOWN && ( // after a miss it would have no effect: a miss the same day outweighs a claim
            <button type="button" className="ghost" id="claim" onClick={() => { setClaimedOn(card.id); onClaim(card); }} title={`Mark this ${deck.names.one} as one you already know`}>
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
