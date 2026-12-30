// The race screen: both names and scores, the clock, the tug of war, and the question. When the match is over the
// question is replaced by the result. All the rules and timing are the server's; this only shows what it says and
// sends the player's answers (see hooks/useMatch.js).

import { useEffect, useRef, useState } from 'react';
import language from '@language';
import { cardFromDeal, describeCard, questionText } from '../../lib/card.js';
import { expectedText, grade, isCorrect } from '../../lib/grade.js';
import { currentRank, currentRoll, formatClock, headToHead, resultSummary, seatNames, view } from '../../lib/matchState.js';
import { timeOf } from '../../lib/versus.js';
import Choices from '../Choices.jsx';
import Review from './Review.jsx';
import TugOfWar from './TugOfWar.jsx';

// The match is over. "Rematch" is the same button as "Ready" was: when both players have pressed it, a new race starts.
function Result({ state, onBack, setReady }) {
  const { headline, detail } = resultSummary(state);
  const [me, them] = seatNames(state);
  const { you, them: theirs } = state.ready;
  const record = headToHead(state);
  return (
    <div id="raceResult" className={`race-result ${state.result}`}>
      <h3 id="raceHeadline">{headline}</h3>
      <p id="raceDetail">{detail}</p>
      {record && (
        <p id="headToHead" className="vs-h2h-line">
          {me} <b>{record.you} – {record.them}</b> {them}{record.drawsText && ` · ${record.drawsText}`}
        </p>
      )}
      <Review state={state} />
      {state.reason === 'forfeit' || state.connection === 'closed' ? (
        // The room is closed (someone left, or it timed out): there is nobody to play again.
        <button type="button" id="raceBack" onClick={onBack}>Back to practice</button>
      ) : (
        <>
          <p id="rematchStatus" className="sb-hint" role="status">
            {you ? `Waiting for ${them} to accept…` : theirs ? `${them} wants a rematch.` : '\u00a0'}
          </p>
          <div className="vs-actions">
            <button type="button" className="ghost" id="raceBack" onClick={onBack}>Back to practice</button>
            <button type="button" id="rematch" onClick={() => setReady(!you)}>{you ? 'Cancel rematch' : 'Rematch'}</button>
          </div>
        </>
      )}
    </div>
  );
}

export default function Race({ state, answer, setReady, now, onBack }) {
  const v = view(state, now);
  const [me, them] = seatNames(state);
  const rank = currentRank(state);
  const card = rank === null ? null : cardFromDeal(rank, currentRoll(state), language, state.next, state.settings ?? {});
  const text = card ? describeCard(card, language) : null;

  const [input, setInput] = useState('');
  const [last, setLast] = useState(null); // the card just answered: { verb, answer, correct }
  const box = useRef(null);

  // Every new card (and the moment the clock starts) puts the cursor back in the answer box.
  useEffect(() => {
    if (v.racing && !v.finished) box.current?.focus();
  }, [state.next, v.racing, v.finished]);

  // Sends the answer; `answer` says no if it is too soon after the last one, and then the typed text stays.
  function send(correct, typed = input.trim()) {
    if (!card || !answer(correct, typed)) return;
    setLast({ prompt: questionText(card, language), answer: expectedText(card, language), correct }); // the question as shown, so "go = aller" when asked in English
    setInput('');
  }

  function submit(e) {
    e.preventDefault();
    if (input.trim() === '') return send(false); // Enter on an empty box is the same as "I don't know"
    send(isCorrect(grade(input, card, language)));
  }

  const clock = v.suddenDeath ? 'Sudden death' : formatClock(v.secondsLeft ?? timeOf(state.settings).seconds);

  return (
    <div id="race" className="race">
      <div className="race-top">
        <div className="race-side">
          <span className="race-name">{me}</span>
          <b id="raceScore">{state.scores.you}</b>
        </div>
        <div className="race-clock" id="raceClock">{v.finished ? 'Finished' : clock}</div>
        <div className="race-side race-side-them">
          <b id="raceTheirScore">{state.scores.them}</b>
          <span className="race-name">{them}</span>
        </div>
      </div>

      <TugOfWar tug={v.tug} lead={v.lead} limit={v.limit} />

      {v.finished ? (
        <Result state={state} onBack={onBack} setReady={setReady} />
      ) : v.countdown !== null ? (
        <div className="race-wait">
          <p>Get ready…</p>
          <p id="raceCountdown" className="race-count">{v.countdown}</p>
        </div>
      ) : (
        <div className="race-card">
          {v.suddenDeath && <p id="raceSudden" className="race-sudden">Drawing! The next correct answer wins.</p>}
          {text && (
            <>
              <div className="tag">{text.tag}</div>
              <p className="prompt" id="raceVerb">{text.prompt}</p>
              {/* A conjugation card needs the meaning and the person ("to go — je"); a meaning card's line is only its rank. */}
              {card.mode === 'conj' && <p className="sub" id="raceSub">{text.sub}</p>}
            </>
          )}
          {card?.format === 'choice' ? (
            // multiple choice: a pick is right or wrong at once, and what was picked is what the review shows
            <Choices key={card.id} card={card} enabled={v.racing && !v.finished} onChoose={i => send(i === card.answerIndex, card.options[i])} />
          ) : (
            <form onSubmit={submit} autoComplete="off">
              <input
                type="text"
                id="raceAnswer"
                ref={box}
                value={input}
                onChange={e => setInput(e.target.value)}
                disabled={!card}
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                aria-label="Your answer"
              />
              <button type="submit" id="raceSubmit">Go</button>
            </form>
          )}
          <div className="actions">
            <button type="button" className="ghost" id="raceSkip" onClick={() => send(false, '')}>I don't know</button>
          </div>
          {last && (
            <p id="raceLast" className={last.correct ? 'race-last ok' : 'race-last bad'}>
              {last.correct ? '✓' : '✗'} {last.prompt} = {last.answer}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
