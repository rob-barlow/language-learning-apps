// The charts of the Progress page: plain SVG, no chart library. Colours come from the site's own variables, so light and
// dark mode follow; the levels are one ordered scale, so one blue, darker for more.

import { useMemo, useState } from 'react';
import { countOf, titleOf } from '../../decks/index.js';
import { addMonths, monthCalendar } from '../../lib/progress.js';

const shortDay = day => new Date(`${day}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });

// A hover label that follows the pointer, set by the chart's marks.
function useTip() {
  const [tip, setTip] = useState(null);
  const on = text => ({
    onMouseMove: e => setTip({ text, x: e.clientX + 12, y: e.clientY + 12 }),
    onMouseLeave: () => setTip(null),
  });
  const view = tip && <div className="ptip" style={{ left: tip.x, top: tip.y }}>{tip.text}</div>;
  return [on, view];
}

// A "nice" top for an axis: 4, 8, 20, 40, 80 ...
const niceMax = v => {
  const step = [4, 8, 10, 20, 40, 80, 100, 200, 400, 800, 1000].find(s => s >= v) ?? Math.ceil(v / 100) * 100;
  return Math.max(4, step);
};

// Verbs Familiar-or-better and Known-or-better at the end of each day. `points` = [{ day, known, familiar }].
export function TimelineChart({ deck, points }) {
  const [tipOn, tipView] = useTip();
  const [hover, setHover] = useState(null);
  const W = 480, H = 230, l = 34, r = 110, t = 10, b = 26;
  const max = niceMax(Math.max(...points.map(p => p.familiar), 1));
  const x = i => l + (points.length === 1 ? 0 : (i * (W - l - r)) / (points.length - 1));
  const y = v => t + (H - t - b) * (1 - v / max);
  const line = key => points.map((p, i) => `${x(i)},${y(p[key])}`).join(' ');
  const last = points.at(-1);
  const every = points.length > 30 ? 14 : points.length > 12 ? 7 : 1; // a date under every 14th or 7th day
  const grid = [0, max / 4, max / 2, (3 * max) / 4, max];
  const move = e => {
    const box = e.currentTarget.ownerSVGElement.getBoundingClientRect();
    const px = ((e.clientX - box.left) / box.width) * W;
    const i = Math.max(0, Math.min(points.length - 1, Math.round(((px - l) / (W - l - r)) * (points.length - 1))));
    setHover(i);
    tipOn(`${shortDay(points[i].day)}: ${points[i].known} known, ${points[i].familiar} familiar or better`).onMouseMove(e);
  };
  return (
    <>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${titleOf(deck)} Familiar or better, and Known or better, day by day`}>
        {grid.map(g => (
          <g key={g}>
            <line x1={l} x2={W - r} y1={y(g)} y2={y(g)} className="pgrid" />
            <text x={l - 6} y={y(g) + 4} textAnchor="end">{Math.round(g)}</text>
          </g>
        ))}
        {points.map((p, i) => i % every === (points.length - 1) % every && (
          <text key={p.day} x={x(i)} y={H - 8} textAnchor="middle">{shortDay(p.day)}</text>
        ))}
        <polyline points={line('familiar')} className="pline soft" />
        <polyline points={line('known')} className="pline" />
        {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={t} y2={H - b} className="pcross" />}
        <circle cx={x(points.length - 1)} cy={y(last.familiar)} r="4.5" className="pdot soft" />
        <circle cx={x(points.length - 1)} cy={y(last.known)} r="4.5" className="pdot" />
        <text x={x(points.length - 1) + 9} y={y(last.familiar) + 4} className="plabel">{last.familiar} familiar+</text>
        <text x={x(points.length - 1) + 9} y={y(last.known) + 4} className="plabel">{last.known} known</text>
        <rect x={l} y={t} width={W - l - r} height={H - t - b} fill="transparent" onMouseMove={move} onMouseLeave={() => { setHover(null); tipOn('').onMouseLeave(); }} />
      </svg>
      {tipView}
      <div className="plegend">
        <span><i className="sw" />Known or better</span>
        <span><i className="sw soft" />Familiar or better</span>
      </div>
    </>
  );
}

// Columns: verbs that reached Known on each day (the last 7 days, this week, are darker). `points` = [{ day, gained }],
// the first point is left out, as it only stands for the verbs known before the chart begins.
export function GainedChart({ deck, points }) {
  const [tipOn, tipView] = useTip();
  const data = points.slice(1);
  const W = 480, H = 210, l = 30, t = 12, b = 26;
  const max = niceMax(Math.max(...data.map(p => p.gained), 1));
  const y = v => t + (H - t - b) * (1 - v / max);
  const bw = (W - l - 8) / data.length;
  const every = data.length > 30 ? 14 : data.length > 12 ? 7 : 1;
  return (
    <>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${titleOf(deck)} that reached Known, day by day`}>
        {[0, max / 2, max].map(g => (
          <g key={g}>
            <line x1={l} x2={W - 8} y1={y(g)} y2={y(g)} className="pgrid" />
            <text x={l - 6} y={y(g) + 4} textAnchor="end">{Math.round(g)}</text>
          </g>
        ))}
        {data.map((p, i) => {
          const x = l + i * bw + bw * 0.15;
          const w = bw * 0.7;
          const current = i >= data.length - 7;
          return (
            <g key={p.day}>
              <rect x={x} y={y(p.gained)} width={w} height={Math.max(0, y(0) - y(p.gained))} rx={Math.min(3, w / 2)} className={current ? 'pbar now' : 'pbar'} {...tipOn(`${shortDay(p.day)}: ${p.gained} new known`)} />
              {i % every === (data.length - 1) % every && (i === data.length - 1
                ? <text x={x + w} y={H - 8} textAnchor="end">{shortDay(p.day)}</text> /* the last date would run off the edge */
                : <text x={x + w / 2} y={H - 8} textAnchor="middle">{shortDay(p.day)}</text>)}
            </g>
          );
        })}
      </svg>
      {tipView}
    </>
  );
}

// One bar split by level, with the counts in a list beside it. `counts` = [{ level, name, count }].
export function LevelBar({ deck, counts }) {
  const [tipOn, tipView] = useTip();
  return (
    <>
      <div className="plevels" role="img" aria-label={`${titleOf(deck)} by level`}>
        {counts.filter(c => c.count > 0).map(c => <i key={c.level} className={`lv lv${c.level}`} style={{ flex: c.count }} {...tipOn(`${c.name}: ${c.count}`)} />)}
      </div>
      <table className="plevtable">
        <tbody>{counts.map(c => <tr key={c.level}><td><i className={`sw lv${c.level}`} />{c.name}</td><td>{c.count}</td></tr>)}</tbody>
      </table>
      {tipView}
    </>
  );
}

// The practice calendar, one month at a time with arrows to move between months: a square per day, darker for more verbs
// practised. A row per week, Monday to Sunday from left to right. Going back stops at the first month with any practice.
export function Calendar({ deck, digest, today }) {
  const [tipOn, tipView] = useTip();
  const thisMonth = today.slice(0, 7);
  const firstMonth = digest.length ? digest.reduce((a, r) => (r.day < a ? r.day : a), today).slice(0, 7) : thisMonth;
  const [month, setMonth] = useState(thisMonth);
  const { weeks, max } = useMemo(() => monthCalendar(digest, month, today), [digest, month, today]);
  const title = new Date(`${month}-01T00:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const cell = 34, gap = 5, t = 20;
  const W = 7 * (cell + gap) - gap;
  const H = t + weeks.length * (cell + gap) - gap;
  const shade = n => (n === 0 ? 'c0' : n <= max * 0.25 ? 'c1' : n <= max * 0.5 ? 'c2' : n <= max * 0.75 ? 'c3' : 'c4');
  return (
    <>
      <div className="pmonth">
        <button type="button" className="ghost" aria-label="Previous month" disabled={month <= firstMonth} onClick={() => setMonth(addMonths(month, -1))}>‹</button>
        <b aria-live="polite">{title}</b>
        <button type="button" className="ghost" aria-label="Next month" disabled={month >= thisMonth} onClick={() => setMonth(addMonths(month, 1))}>›</button>
      </div>
      <svg viewBox={`-1 -1 ${W + 2} ${H + 2}`} className="pcal" role="img" aria-label={`${titleOf(deck)} practised each day in ${title}`}>
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <text key={i} x={i * (cell + gap) + cell / 2} y="12" textAnchor="middle">{d}</text>)}
        {weeks.map((week, w) => week.map((c, d) => c.inMonth && (
          <g key={c.day}>
            <rect x={d * (cell + gap)} y={t + w * (cell + gap)} width={cell} height={cell} rx="5" className={`pcell ${c.future ? 'future' : shade(c.count)}`}
              {...(c.future ? {} : tipOn(`${shortDay(c.day)}: ${countOf(deck, c.count)} practised`))} />
            <text x={d * (cell + gap) + cell / 2} y={t + w * (cell + gap) + cell / 2 + 4} textAnchor="middle" className={!c.future && c.count > max * 0.5 ? 'pdaynum hi' : 'pdaynum'}>{Number(c.day.slice(8))}</text>
          </g>
        )))}
      </svg>
      {tipView}
      <div className="plegend"><span>Fewer <i className="sw c0" /><i className="sw c1" /><i className="sw c2" /><i className="sw c3" /><i className="sw c4" /> More</span></div>
    </>
  );
}
