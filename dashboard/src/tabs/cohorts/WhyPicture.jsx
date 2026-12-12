// The small picture in a "What drives the result" row (Fable 5.2's plan,
// 11 Dec 2026): a line over years or ages, or one bar per earnings group,
// on its own scale with a zero line. The two marked points are the two
// figures printed under it, so the picture itself is hidden from readers.
//   <WhyPicture kind="line" xs={[…]} ys={[…]} marks={[0, 7]} signed />
//   <WhyPicture kind="bars" ys={[…7]} marks={[0, 6]} signed />
const W = 260;
const H = 72;
const PAD = 8;
const tone = (v, signed) => (!signed || Math.abs(v) < 0.005 ? 'var(--pe-gray-700)' : v > 0 ? 'var(--c-gain)' : 'var(--c-loss)');

export default function WhyPicture({ kind = 'line', xs, ys, marks = [], signed = true, zero }) {
  const ok = ys.filter(Number.isFinite);
  if (ok.length < 2) return null;
  const lo = Math.min(0, ...ok);
  const hi = Math.max(0, ...ok);
  const span = hi - lo || 1;
  const y = (v) => PAD + ((hi - v) / span) * (H - 2 * PAD);
  const n = ys.length;
  const at = xs ?? ys.map((_, i) => i);
  const x0 = at[0];
  const x1 = at[n - 1];
  const x = (i) => PAD + ((at[i] - x0) / (x1 - x0 || 1)) * (W - 2 * PAD);
  const slot = (W - 2 * PAD) / n;
  return (
    <div className="why-pic" aria-hidden="true">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
        {kind === 'bars' ? (
          ys.map((v, i) => (
            <rect
              key={i}
              x={PAD + slot * i + slot * 0.18}
              width={slot * 0.64}
              y={Math.min(y(v), y(0))}
              height={Math.max(1, Math.abs(y(v) - y(0)))}
              rx="2"
              fill={marks.includes(i) ? tone(v, signed) : 'var(--pe-gray-300)'}
            />
          ))
        ) : (
          <polyline points={ys.map((v, i) => (Number.isFinite(v) ? `${x(i).toFixed(1)},${y(v).toFixed(1)}` : null)).filter(Boolean).join(' ')} fill="none" stroke="var(--pe-gray-500)" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        )}
        <line x1="0" x2={W} y1={y(0)} y2={y(0)} stroke="var(--pe-gray-700)" strokeWidth="1" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
      </svg>
      {kind === 'line' ? marks.map((i) => <span key={i} className="why-pic-dot" style={{ left: `${(x(i) / W) * 100}%`, top: `${(y(ys[i]) / H) * 100}%`, background: tone(ys[i], signed) }} />) : null}
      {zero ? (
        <span className="why-pic-zero" style={{ top: `${(y(0) / H) * 100}%` }}>
          {zero}
        </span>
      ) : null}
    </div>
  );
}
