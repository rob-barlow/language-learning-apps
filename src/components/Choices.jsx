// The options of a multiple choice card, as numbered buttons (the keys 1 to 4 pick them too). Used by the quiz card
// and by the 1v1 race.
//
//   card        a multiple choice card (lib/card.js): `options` and `answerIndex`
//   onChoose    called with the index picked
//   chosen      once answered (the quiz marks the right option green and a wrong pick red): the index picked
//   answered    true once the question is over; the buttons then stop and show the marking. The race never sets it:
//               it moves straight on to the next card
//   enabled     false while picking makes no sense (before the race's clock starts)
//   skipDialogs the number keys do nothing while a dialog is open (the quiz on the page behind the 1v1 box)

import { useEffect } from 'react';

export default function Choices({ card, onChoose, chosen = null, answered = false, enabled = true, skipDialogs = false }) {
  useEffect(() => {
    if (!enabled || answered) return;
    const onKeyDown = e => {
      const index = Number(e.key) - 1;
      if (!(index >= 0 && index < card.options.length)) return;
      const blocked = skipDialogs ? 'input, textarea, select, dialog' : 'input, textarea, select';
      if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.(blocked)) return;
      onChoose(index);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [enabled, answered, card.id]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="choices" id="choices" role="group" aria-label="Choose the answer">
      {card.options.map((option, i) => {
        const mark = !answered ? '' : i === card.answerIndex ? ' ok' : i === chosen ? ' bad' : '';
        return (
          <button key={i} type="button" id={`choice${i}`} className={`choice${mark}`} disabled={answered || !enabled} onClick={() => onChoose(i)}>
            <span className="choice-key">{i + 1}</span>
            {option}
          </button>
        );
      })}
    </div>
  );
}
