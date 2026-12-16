// The page of one group of 100 (#/group/301-400), opened from the "View all" list: how much of it is known, a practice
// session limited to it, its vocab test (four stages) and its blocks of ten. K23.

import language from '@language';
import { knownCount } from '../../lib/roadmap.js';
import { PATH_HASH } from '../../lib/route.js';
import { STAGES, rangeKey, stageText, stageToTake } from '../../lib/vocabTest.js';

const range = (from, to) => `${from}–${to}`;

// `group` is a group from buildGroups, or null when this hundred is not open to the player (or does not exist);
// `here` is the index of the block they are on. `onPractise({ from, to })` practises a block, `onPracticeGroup()` the
// whole group, and `onTest({ from, to })` starts the next stage of the test of a block or of the group.
export default function GroupPage({ group, here, due, passes, canPractise, onPractise, onPracticeGroup, onTest }) {
  if (!group) {
    return (
      <>
        <div className="crumb"><span className="trail"><a href={PATH_HASH}>Learn</a></span></div>
        <section className="panel"><p className="sub">That hundred is not open yet. It opens when you get to the hundred before it.</p></section>
      </>
    );
  }
  const total = group.blocks.reduce((n, b) => n + b.verbs.length, 0);
  const known = knownCount(group.blocks);
  const passed = passes[rangeKey(group)] ?? 0;
  const stage = stageToTake(passed);
  return (
    <>
      <div className="crumb">
        <span className="trail">
          <a href={PATH_HASH}>Learn</a>
          <span aria-hidden="true">›</span>
          <b>{range(group.from, group.to)}</b>
        </span>
      </div>
      <section className="panel gpage">
        <div className="gstat">
          <span className="big">{known}</span>
          <span className="sub">of {total} known{due > 0 && <><br />{due} due for review</>}</span>
        </div>
        <span className="bar tall" role="progressbar" aria-label={`Vocab ${range(group.from, group.to)}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={group.percent}>
          <i style={{ width: `${group.percent}%` }} />
        </span>
        {canPractise && <button type="button" onClick={onPracticeGroup}>Practise this hundred</button>}

        <h3>Test this hundred</h3>
        <div className="stages">
          {Array.from({ length: STAGES }, (_, i) => (
            <div key={i} className={i < passed ? 'on' : i === passed ? 'now' : undefined}>
              <b>{i + 1}{i < passed && ' ✓'}</b>
              <span>{stageText(i + 1, language.name)}</span>
            </div>
          ))}
        </div>
        <button type="button" className="ghost" onClick={() => onTest({ from: group.from, to: group.to })}>
          {passed >= STAGES ? 'Test again · stage 4' : `Test · stage ${stage}`}
        </button>

        <h3>Blocks</h3>
        <div className="gblocks">
          {group.blocks.map(block => {
            const label = range(block.from, block.to);
            const blockPassed = passes[rangeKey(block)] ?? 0;
            return (
              <div className="gblk" key={block.index}>
                <button type="button" className="main" onClick={() => onPractise({ from: block.from, to: block.to })} title={`Practise ${label}`}>
                  <b>{label}</b>
                  {block.index === here && <em>you are here</em>}
                  <span className="bar" role="progressbar" aria-label={`Vocab ${label}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={block.percent}>
                    <i style={{ width: `${block.percent}%` }} />
                  </span>
                  <span className="pc">{block.percent}%</span>
                  <span className="chev" aria-hidden="true">›</span>
                </button>
                <button type="button" className="ghost small" onClick={() => onTest({ from: block.from, to: block.to })} title={`Test ${label}: stage ${stageToTake(blockPassed)} of ${STAGES}`}>
                  {`Test${blockPassed > 0 ? ` ${blockPassed}/${STAGES}` : ''}`}
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </>
  );
}
