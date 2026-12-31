// The box shown after answering: right/wrong, the correct answer, an example sentence, and a
// collapsible conjugation table. A wrong conjugation answer also shows the whole tense, open, to learn from.

import language from '@language';
import { expectedText, feedbackFor } from '../lib/grade.js';
import { deckOf } from '../decks/index.js';
import { dropPronoun } from '../lib/text.js';

// All six forms of the tense that was asked, as a table of person and form, with the row asked for shaded. The data
// keeps the pronoun inside each form ("je sais"), so it is split off to give the person column ("je" | "sais");
// a form it does not split (none today: a test-free check of all three languages found none) is shown whole.
function TenseTip({ card }) {
  const tense = language.tenses.find(t => t.key === card.tense);
  return (
    <div className="tense-tip" id="tenseTip">
      <div className="tense-tip-title">{tense.label}: {deckOf(card, language).promptOf(card.v)}</div>
      <table>
        <tbody>
          {card.v.conjugations[card.tense].map((form, person) => (
            <tr key={person} className={person === card.person ? 'asked' : undefined}>
              <td>{language.persons[person]}</td>
              <td>{form ? dropPronoun(form, language.pronouns) : '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function Feedback({ card, grade }) {
  const { v } = card;
  const deck = deckOf(card, language);
  const { label, tone, tip } = feedbackFor(grade);

  // Only the answer: the question is already on the page, and a meaning with its own brackets would nest them.
  const answerLine = expectedText(card, language);

  return (
    <div id="result" className={`result ${tone}`}>
      <div>{label}</div>
      <div className="big">{answerLine}</div>
      {/* under the answer, so the right spelling is just above it */}
      {tip && <div className="tip">{tip}</div>}
      {/* the reflexive or phrase form, kept off the question so it never gives the answer away */}
      {card.mode === 'meaning' && v.also && <div className="also">{v.also}</div>}

      {/* A right (or nearly right) answer needs no help; a wrong one or "I don't know" is when the whole tense helps. */}
      {card.mode === 'conj' && (grade === 'bad' || grade === 'skip') && <TenseTip card={card} />}

      <div className="ex">
        <div className="fr">{v.example}</div>
        {v.example_roman && <div className="en">{v.example_roman}</div>}
        <div className="en">{v.example_en}</div>
      </div>

      {/* only verbs conjugate, and a language without conjugation data (Hindi, for now) has nothing to list */}
      {deck.conjugate && language.tenses.length > 0 && <details className="conj">
        <summary>Conjugations</summary>
        <table>
          <tbody>
            {language.tenses.map(({ key, label }) => (
              <tr key={key}>
                <td>{label}</td>
                {/* a missing form is shown as a dash */}
                <td>{v.conjugations[key].map(form => form || '—').join(', ')}</td>
              </tr>
            ))}
            <tr>
              <td>{language.participle.label}</td>
              <td>
                {!v.past_participle
                  ? '—' /* a defective verb with no participle */
                  : language.participle.auxiliary
                    ? `${v.past_participle} (aux. ${v.auxiliary})`
                    : v.past_participle}
              </td>
            </tr>
          </tbody>
        </table>
      </details>}
    </div>
  );
}
