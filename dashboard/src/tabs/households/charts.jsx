'use client';

import { useEffect, useRef, useState } from 'react';
import { MINUS } from '@/tabs/story/part3/format.js';
import ChartHover from '@/components/story/chart/ChartHover.jsx';

// Chart pieces for Explore > Households (item-24-fable.md). Text stays
// HTML (legible at phone width); marks are positioned spans or a measured
// SVG. Every value list is a real <table>: a label and its number are
// separate cells, so copied text and screen readers never run them
// together (section 3, "Labels and values"). Every figure is in the DOM
// from the first render; entry beats change opacity and transforms only.

// Part 3's scenes, for each card's one story link (Card `story`).
export const STEP = {
  central: { name: 'the benchmark case', anchor: 'p3-central-step' },
  rules: { name: 'who loses the job', anchor: 'p3-rules-step' },
  margin: { name: 'job loss against wage cuts', anchor: 'p3-margin-step' },
  deciles: { name: 'where the loss falls', anchor: 'p3-deciles-step' },
  pound: { name: 'where a lost pound goes', anchor: 'p3-pound' },
};

// The measured width of a box (ResizeObserver), with a fallback for the
// server and tests.
export function useWidth(fallback = 600) {
  const ref = useRef(null);
  const [w, setW] = useState(fallback);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(([e]) => setW(Math.max(240, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

// Below this width (px) a plane numbers its points instead of naming them
// (the direct labels collide at 390); the table under it shows the same
// numbers. The table's container query uses the same width.
export const NARROW = 460;

// "Nice" ticks from zero: three to five.
export function ticks(max, n = 4) {
  const raw = max / n;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((k) => k * mag).find((s) => max / s <= n) ?? mag * 10;
  const out = [];
  for (let t = 0; t <= max + 1e-9; t += step) out.push(Math.round(t * 1000) / 1000);
  return out;
}
// Ticks every `step` from `lo` to `hi`, for a range that may be negative
// (the policy plane's poverty axis, zero at the top). Stepped out from 0,
// so 0 is a tick whenever the range covers it.
export function ticksBetween(lo, hi, step) {
  const out = [];
  const k0 = Math.ceil(lo / step - 1e-9);
  const k1 = Math.floor(hi / step + 1e-9);
  for (let k = k0; k <= k1; k += 1) out.push(Math.round(k * step * 1000) / 1000 || 0);
  return out;
}
export const signedTick = (t) => `${t > 0 ? '+' : t < 0 ? MINUS : ''}${Math.abs(t)}`;

// The cost × poverty plane: cost on x, the change in absolute poverty on
// y, both from zero, or y from `yMin` (< 0) up to `yMax`, ticks every
// `yStep`, with the zero line wherever 0 falls (the policy plane: 0 at the
// top, falls in poverty below it). `points`: [{ id, n, x, y, group, ring, name, lab, pos }]
// (`n` the number a narrow plane draws, and the table's marker shows);
// `arrows`: [[fromId, toId]] (callers draw them only within a group). Axis
// titles name the quantity only; the ticks carry £bn and pp. A narrow plane
// numbers its dots, so it prints their key underneath: each point's `lab`,
// or `keyItems` ([[numbers, words], ...]) where several share one.
export function Plane({ points, arrows = [], xMax, yMax, yMin = 0, yStep = 0.5, xUnit, yUnit, on, label, height = 240, yTitle, xTitle, keyItems }) {
  const [ref, W] = useWidth(560);
  const narrow = W < NARROW;
  const L = 48;
  const B = xTitle ? 48 : 24;
  const T = yTitle ? 24 : 12;
  const R = 18;
  const pw = W - L - R;
  const ph = height - T - B;
  const X = (v) => L + (v / xMax) * pw;
  const Y = (v) => T + ph - ((v - yMin) / (yMax - yMin || 1)) * ph;
  const yTicks = yMin < 0 ? ticksBetween(yMin, yMax, yStep) : ticks(yMax);
  const at = Object.fromEntries(points.map((p) => [p.id, p]));
  const head = `hh-head-${label.length}`;
  // hover (M4): each point's two values, as the axes read them
  const tips = points.map((p) => ({
    head: p.name,
    rows: [
      { name: xTitle ?? 'x', value: xUnit(p.x.toFixed(1)), icon: 'cost' },
      { name: yTitle ?? 'y', value: `${p.y < 0 ? MINUS : '+'}${Math.abs(p.y).toFixed(2)}${yUnit}`, icon: 'poverty' },
    ],
    unit: 'The household study.',
  }));
  return (
    <div className={`hh-plane${narrow ? ' is-narrow' : ''}`} ref={ref}>
      <ChartHover label={label} items={tips}>
      <svg width={W} height={height} viewBox={`0 0 ${W} ${height}`} role="img" aria-label={label}>
        <defs>
          <marker id={head} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,0 L8,4 L0,8 z" className="hh-arrow-head" />
          </marker>
        </defs>
        <g className="hh-axis">
          {yTicks.map((t) => (
            <line key={`y${t}`} x1={L} x2={L + pw} y1={Y(t)} y2={Y(t)} className={t === 0 ? 'hh-zero' : 'hh-grid'} />
          ))}
          <line x1={L} x2={L} y1={T} y2={T + ph} className="hh-zero" />
        </g>
        {yTitle ? (
          <text x={4} y={12} className="hh-axis-title" data-axis-title="y" data-axis="">
            {yTitle}
          </text>
        ) : null}
        {xTitle ? (
          <text x={L + pw / 2} y={height - 4} className="hh-axis-title" textAnchor="middle" data-axis-title="x" data-axis="">
            {xTitle}
          </text>
        ) : null}
        {arrows.map(([a, b], i) => {
          const p = at[a];
          const q = at[b];
          // stop short of the target dot
          const dx = X(q.x) - X(p.x);
          const dy = Y(q.y) - Y(p.y);
          const d = Math.hypot(dx, dy) || 1;
          // two dots that touch leave no room for an arrow
          if (d < 22) return null;
          const k = Math.max(0, (d - 9) / d);
          return (
            <path
              key={`${a}-${b}`}
              className={`hh-arrow is-${p.group ?? 'a'}${on ? ' is-on' : ''}`}
              d={`M${X(p.x)},${Y(p.y)} L${X(p.x) + dx * k},${Y(p.y) + dy * k}`}
              pathLength={1}
              markerEnd={`url(#${head})`}
              style={{ transitionDelay: `${500 + i * 300}ms` }}
            />
          );
        })}
      </svg>
      {/* tick labels as HTML (scale, not data: data-axis) */}
      <div className="hh-ticks-ov" data-axis="" aria-hidden="true">
        {yTicks.map((t) => (
          <span key={`y${t}`} className="is-y" style={{ left: L - 6, top: Y(t) }}>
            {signedTick(t)}
            {yUnit}
          </span>
        ))}
        {ticks(xMax).map((t) => (
          <span key={`x${t}`} className="is-x" style={{ left: X(t), top: T + ph + 10 }}>
            {xUnit(t)}
          </span>
        ))}
      </div>
      {points.map((p, i) => (
        <span
          key={p.id}
          className={`hh-pt is-${p.group ?? 'a'}${p.ring ? ' is-ring' : ''}${on ? ' is-on' : ''}`}
          data-tip={i}
          style={{ left: X(p.x), top: Y(p.y), transitionDelay: `${i * 90}ms` }}
          title={p.name}
          aria-hidden="true"
        />
      ))}
      {/* a wide plane: a direct label per point (`lab`, placed at `pos`: r,
          l, t, b, tl, br, th, rw: right, on two lines); a narrow one: each point's number */}
      {points
        .filter((p) => (narrow ? p.n != null : p.lab))
        .map((p, i) => (
          <span
            key={`l-${p.id}`}
            className={`hh-pt-lab ${narrow ? `is-num is-${p.npos ?? 'r'}` : `is-${p.pos ?? 'r'}`}${on ? ' is-on' : ''}`}
            style={{ left: X(p.x), top: Y(p.y), transitionDelay: `${Math.min(i * 60, 300)}ms` }}
            aria-hidden="true"
          >
            {narrow ? p.n : p.lab}
          </span>
        ))}
      </ChartHover>
      {narrow ? (
        <ol className="hh-plane-key" aria-label="The numbered points">
          {(keyItems ?? points.filter((p) => p.n != null).map((p) => [p.n, p.lab ?? p.name])).map(([n, words]) => (
            <li key={n}>
              <b data-axis="">{n}</b> {words}
            </li>
          ))}
        </ol>
      ) : null}
    </div>
  );
}

// A bar from `from` to `to` on a 0..`max` scale, or stacked `parts`
// ([[value, className], ...]) from zero. Drawn, never printed: the values
// are in their own cells.
export function Bar({ value, max, parts, fill = 'is-neutral', thin = false, delay = 0 }) {
  const segs = parts ?? [[value, fill]];
  // each segment starts where the ones before it end
  const lefts = segs.map((_, i) => segs.slice(0, i).reduce((a, [v]) => a + Math.max(0, v), 0));
  return (
    <span className={`hh-bar${thin ? ' is-thin' : ''}`} aria-hidden="true">
      {segs.map(([v, cls], i) => (
        <span key={i} className={`hh-bar-seg ${cls}`} style={{ left: `${(lefts[i] / max) * 100}%`, width: `${(Math.max(0, v) / max) * 100}%`, transitionDelay: `${delay + i * 160}ms` }} />
      ))}
    </span>
  );
}

// A value table (section 3), named by `caption` (an aria-label): label |
// bar (optional) | value cells, each
// value in its own cell under a column head, right-aligned. Rows:
//   { group: node }                       a group head (16px, 600)
//   { id, label, cells: [node], bar?, marker?: { tone, ring, n }, main?, sub?, muted? }
// The benchmark case: ring marker, label weight 600 (`main`). A sub-row is
// indented and muted (`sub`). On a narrow card the label takes its own
// line and the values sit under the column heads (`stack`, the default),
// or label, bar and values stay on one line (`inline`), or the bar and
// values share the second line (`barline`).
export function ValueTable({ cols, rows, bar = false, caption, rowHead = 'Row', layout = 'stack', className = '', foot }) {
  const width = 1 + (bar ? 1 : 0) + cols.length;
  return (
    <div className={`hh-tblwrap is-${layout} ${className}`.trim()} data-no-axes={bar ? undefined : 'A table of values'} style={{ '--hh-n': cols.length }}>
      {/* the table's name as an aria-label, not a <caption> (push D, Q8.1):
          each card already shows the same words as its unit line or set
          head, and a visually hidden caption still reaches the page's text
          (copy, reader view, innerText, the page dump) as a second line */}
      <table className={`hh-tbl${bar ? ' has-bar' : ''}`} aria-label={caption || undefined}>
        <thead>
          <tr>
            <th scope="col" className="hh-tbl-label">
              <span className="visually-hidden">{rowHead}</span>
            </th>
            {bar ? <td className="hh-tbl-bar" aria-hidden="true" /> : null}
            {cols.map((c) => (
              <th key={c} scope="col" className="hh-tbl-num">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) =>
            r.group ? (
              <tr key={r.id} className="hh-tbl-group">
                <th scope="colgroup" colSpan={width}>
                  {r.group}{' '}
                </th>
              </tr>
            ) : (
              <tr key={r.id} data-row={r.id} className={[r.main ? 'is-main' : '', r.sub ? 'is-sub' : '', r.muted ? 'is-muted' : ''].filter(Boolean).join(' ') || undefined}>
                <th scope="row" className="hh-tbl-label">
                  {r.marker ? (
                    <span className={`hh-pt-key is-${r.marker.tone ?? 'a'}${r.marker.ring ? ' is-ring' : ''}`} aria-hidden="true">
                      {r.marker.n != null ? <span className="hh-pt-n">{r.marker.n}</span> : null}
                    </span>
                  ) : null}
                  <span className="hh-tbl-name">{r.label}</span>{' '}
                </th>
                {bar ? <td className="hh-tbl-bar">{r.bar}</td> : null}
                {r.cells.map((c, i) => (
                  <td key={i} className="hh-tbl-num">
                    {' '}
                    {c}{' '}
                  </td>
                ))}
              </tr>
            ),
          )}
        </tbody>
        {foot ? (
          <tfoot aria-hidden="true">
            <tr>
              <td className="hh-tbl-label" />
              {bar ? <td className="hh-tbl-bar">{foot}</td> : null}
              {cols.map((c) => (
                <td key={c} className="hh-tbl-num" />
              ))}
            </tr>
          </tfoot>
        ) : null}
      </table>
    </div>
  );
}
