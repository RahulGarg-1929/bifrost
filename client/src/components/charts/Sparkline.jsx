import { cx } from '../ui/cx.js';

/**
 * A small trend line: one point per step, evenly spaced, scaled between the lowest and
 * highest value. A step with no data (null) breaks the line instead of pretending to be
 * zero; the break is bridged with a faint dashed line. The last point gets a dot in `dotClass`. Decorative: give the numbers in text too.
 */
export function Sparkline({ values, dotClass = 'bg-fg', className }) {
  const known = values.filter((value) => value !== null && value !== undefined);
  if (known.length === 0) {
    return (
      <div aria-hidden="true" className={cx('h-7 border-b border-dashed border-line', className)} />
    );
  }

  const min = Math.min(...known);
  const max = Math.max(...known);
  const x = (index) => (values.length === 1 ? 50 : (index / (values.length - 1)) * 100);
  // 10% headroom at both ends; a flat line sits in the middle.
  const y = (value) => (max === min ? 50 : 90 - ((value - min) / (max - min)) * 80);

  // Runs of consecutive points with data, each drawn as its own line.
  const runs = [];
  values.forEach((value, index) => {
    if (value === null || value === undefined) return;
    const run = runs.at(-1);
    if (run && run.at(-1).index === index - 1) run.push({ index, value });
    else runs.push([{ index, value }]);
  });

  const lastIndex = values.findLastIndex((value) => value !== null && value !== undefined);

  return (
    <div aria-hidden="true" className={cx('relative h-7', className)}>
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="absolute inset-0 size-full overflow-visible"
      >
        {/* A gap is bridged by a faint dashed line, so it reads as "no data here" rather than
            as a line that stopped drawing. */}
        {runs.slice(1).map((run, index) => {
          const from = runs[index].at(-1);
          const to = run[0];
          return (
            <line
              key={`gap-${to.index}`}
              x1={x(from.index)}
              y1={y(from.value)}
              x2={x(to.index)}
              y2={y(to.value)}
              stroke="currentColor"
              strokeWidth="1"
              strokeDasharray="2 3"
              vectorEffect="non-scaling-stroke"
              className="text-fg-faint/60"
            />
          );
        })}
        {runs.map((run) =>
          run.length === 1 ? null : (
            <polyline
              key={run[0].index}
              points={run.map((p) => `${x(p.index)},${y(p.value)}`).join(' ')}
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
              className="text-fg-faint"
            />
          ),
        )}
      </svg>
      {/* Dots are HTML, so they stay round however the line is stretched. */}
      {runs
        .filter((run) => run.length === 1)
        .map(([p]) => (
          <span
            key={p.index}
            className="absolute size-1 -translate-1/2 rounded-full bg-fg-faint"
            style={{ left: `${x(p.index)}%`, top: `${y(p.value)}%` }}
          />
        ))}
      <span
        className={cx('absolute size-2 -translate-1/2 rounded-full ring-2 ring-surface', dotClass)}
        style={{ left: `${x(lastIndex)}%`, top: `${y(values[lastIndex])}%` }}
      />
    </div>
  );
}
