// After the race: every question that was asked, what you typed, whether your opponent got it right, and the correct
// answer. You see your own typed text (kept in this browser only); for your opponent only right or wrong, as that is
// all the server ever tells you. A closed section by default so the result and the Rematch button stay in view.

import language from '@language';
import { cardFromDeal, questionText } from '../../lib/card.js';
import { expectedText } from '../../lib/grade.js';
import { reviewRows, seatNames } from '../../lib/matchState.js';

export default function Review({ state }) {
  const rows = reviewRows(state);
  if (rows.length === 0) return null;
  const [, them] = seatNames(state);
  return (
    <details id="raceReview" className="vs-review">
      <summary>Review the {rows.length} {rows.length === 1 ? 'question' : 'questions'}</summary>
      <div className="vs-review-list">
      <table className="sb-table">
        <thead>
          <tr><th>Question</th><th>You</th><th>{them}</th></tr>
        </thead>
        <tbody>
          {rows.map(row => {
            const card = cardFromDeal(row.rank, row.roll, language, row.n, state.settings ?? {});
            if (!card) return null;
            const prompt = questionText(card, language);
            return (
              <tr key={row.n}>
                <td>
                  <span className="vs-review-q">{prompt}</span>
                  <span className="vs-review-a">{expectedText(card, language)}</span>
                </td>
                <td className={mark(row.you)}>
                  {symbol(row.you)}
                  {row.typed !== null && <span className="vs-review-typed">{row.typed === '' ? 'skipped' : row.typed}</span>}
                </td>
                <td className={mark(row.them)}>{symbol(row.them)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      </div>
    </details>
  );
}

const mark = right => (right === null ? '' : right ? 'ok' : 'bad');
const symbol = right => (right === null ? '–' : right ? '✓' : '✗'); // – is "never got to this card"
