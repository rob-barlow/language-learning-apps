// The card: the question, the answer box (or, for a multiple choice card, the options), and the buttons. After
// answering it also shows the feedback and the "next" controls.

import { useEffect, useRef } from 'react';
import language from '@language';
import { describeCard } from '../lib/card.js';
import Feedback from './Feedback.jsx';
import PileOffer from './PileOffer.jsx';

export default function FlashCard({ quiz, setPile }) {
  const { card, outcome, input, setInput, submit, choose, giveUp, nextCard, countAsCorrect } = quiz;
  const answered = outcome !== null;
  const choice = card?.format === 'choice';

  const answerBox = useRef(null);
  const nextButton = useRef(null);

  // Focus follows the flow: the answer box for each new question, the Next button once answered.
  useEffect(() => {
    if (card) answerBox.current?.focus(); // a multiple choice card has no box
  }, [card?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (answered) nextButton.current.focus();
  }, [answered, card?.id]);

  // Multiple choice: the keys 1 to 4 pick the options. Not while typing somewhere, or with a dialog (1v1, the scoreboard) open.
  useEffect(() => {
    if (!choice || answered) return;
    const onKeyDown = e => {
      const index = Number(e.key) - 1;
      if (!(index >= 0 && index < card.options.length)) return;
      if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, textarea, select, dialog')) return;
      choose(index);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [choice, answered, card?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const text = card
    ? describeCard(card, language)
    : { tag: '', prompt: 'Nothing here yet', sub: 'No verbs in this selection. Pick another pile, or answer some cards first.' };

  return (
    <div className="card">
      <div className="tag" id="tag">{text.tag}</div>
      <p className="prompt" id="prompt">{text.prompt}</p>
      <p className="sub" id="sub">{text.sub}</p>

      {choice ? (
        <div className="choices" id="choices" role="group" aria-label="Choose the answer">
          {card.options.map((option, i) => {
            // once answered: the right option shows green, and a wrong pick red
            const mark = !answered ? '' : i === card.answerIndex ? ' ok' : i === outcome.chosen ? ' bad' : '';
            return (
              <button key={i} type="button" id={`choice${i}`} className={`choice${mark}`} disabled={answered} onClick={() => choose(i)}>
                <span className="choice-key">{i + 1}</span>
                {option}
              </button>
            );
          })}
        </div>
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
          <span id="pileBtns" className="pilebtns">
            {outcome.correct && <PileOffer key={card.id} verb={card.v.verb} prev={outcome.prev} setPile={setPile} />}
          </span>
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
