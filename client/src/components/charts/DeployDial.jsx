import { DORA_LEVEL_LABELS } from '@bifrost/shared';
import { tickStyle } from './dial.js';

/*
 * The dial: every production deployment in the window as one tick around a ring, oldest at
 * the bottom left, newest at the bottom right. Around it, the four DORA levels as arcs, Low
 * to Elite, with the project's own level lit.
 *
 * One drawing, five views. `view` picks what the ticks say:
 *   frequency  every tick lit; hotfixes in amber
 *   lead       tick length is lead time (log scale), so slow changes stand out
 *   failures   failed deployments long and red, the rest short
 *   recovery   failures red, each with an arc as long as it took to recover
 *   rework     hotfixes long and amber
 * Changing the view animates the ticks in place (a short stagger, oldest first), which is the
 * whole point: the same 60 deployments, read five ways. Under "reduce motion" the global rule
 * in index.css makes the change instant.
 */

const LEVELS = ['low', 'medium', 'high', 'elite'];
const LEVEL_COLOURS = {
  low: 'var(--color-level-low)',
  medium: 'var(--color-level-medium)',
  high: 'var(--color-level-high)',
  elite: 'var(--color-level-elite)',
};

const SIZE = 400;
const CENTRE = SIZE / 2;
const INNER = 104; // where ticks start
const TICK = 50; // longest tick
const SWEEP = 300; // degrees the ring covers, leaving a gap at the bottom
const START = -SWEEP / 2;

const point = (angle, radius) => [
  CENTRE + radius * Math.sin((angle * Math.PI) / 180),
  CENTRE - radius * Math.cos((angle * Math.PI) / 180),
];

function arc(from, to, radius) {
  const [x1, y1] = point(from, radius);
  const [x2, y2] = point(to, radius);
  return `M${x1.toFixed(1)} ${y1.toFixed(1)}A${radius} ${radius} 0 ${to - from > 180 ? 1 : 0} 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}

export function DeployDial({ deployments, level, view = 'failures', value, label, className }) {
  const count = deployments.length;
  const angleOf = (index) => (count > 1 ? START + (index * SWEEP) / (count - 1) : 0);
  const summary = `${count} deployments${level ? `, level ${DORA_LEVEL_LABELS[level]}` : ''}`;

  return (
    <svg
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      role="img"
      aria-label={value ? `${summary}. ${value} ${label ?? ''}`.trim() : summary}
      className={className}
    >
      {/* The instrument's fine outer scale. */}
      {Array.from({ length: 101 }, (_, k) => {
        const angle = START + k * 3;
        const [x1, y1] = point(angle, 176);
        const [x2, y2] = point(angle, k % 10 ? 180 : 184);
        return (
          <line
            key={k}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke="var(--color-fg)"
            strokeOpacity={k % 10 ? 0.12 : 0.3}
          />
        );
      })}

      {LEVELS.map((key, k) => {
        const from = START + k * 75 + 2;
        const to = from + 71;
        const isCurrent = key === level;
        const [tx, ty] = point((from + to) / 2, 198);
        return (
          <g key={key}>
            <path
              d={arc(from, to, 164)}
              fill="none"
              stroke={LEVEL_COLOURS[key]}
              strokeWidth={isCurrent ? 8 : 4}
              strokeLinecap="round"
              opacity={isCurrent ? 1 : 0.35}
            />
            <text
              x={tx}
              y={ty}
              textAnchor="middle"
              dominantBaseline="middle"
              fill={isCurrent ? LEVEL_COLOURS[key] : 'var(--color-fg-faint)'}
              className="font-mono text-[11px] font-bold"
            >
              {DORA_LEVEL_LABELS[key]}
            </text>
          </g>
        );
      })}

      {/* Recovery arcs: drawn in when the view is recovery. */}
      {deployments.map((deployment, index) => {
        if (!deployment.failed) return null;
        const span = Math.min(28, 4 + ((deployment.recoverySeconds ?? 0) / 3600) * 9);
        const on = view === 'recovery';
        return (
          <path
            key={`r${index}`}
            d={arc(angleOf(index), angleOf(index) + span, 92)}
            fill="none"
            stroke="var(--color-bad)"
            strokeWidth="5"
            strokeLinecap="round"
            pathLength="1"
            strokeDasharray="1"
            strokeDashoffset={on ? 0 : 1}
            opacity={on ? 1 : 0}
            className="transition-[stroke-dashoffset,opacity] duration-1000 ease-out-quart"
          />
        );
      })}

      {deployments.map((deployment, index) => {
        const { scale, colour } = tickStyle(deployment, view);
        return (
          <g key={index} transform={`translate(${CENTRE} ${CENTRE}) rotate(${angleOf(index)})`}>
            <rect
              data-tick
              x="-1.7"
              y={-(INNER + TICK)}
              width="3.4"
              height={TICK}
              rx="1.7"
              className="origin-bottom transition-[transform,fill] duration-700 ease-out-quart [transform-box:fill-box]"
              style={{
                transform: `scaleY(${scale})`,
                fill: colour,
                transitionDelay: `${index * 10}ms`,
              }}
            />
          </g>
        );
      })}

      {value && (
        <text
          x={CENTRE}
          y={CENTRE + 8}
          textAnchor="middle"
          fill="var(--color-fg)"
          className="font-display font-bold tracking-tight"
          // The ring leaves about 190 units across: long values ("10.5 / week") step down.
          fontSize={String(value).length <= 5 ? 44 : String(value).length <= 8 ? 34 : 26}
        >
          {value}
        </text>
      )}
      {label && (
        <text
          x={CENTRE}
          y={CENTRE + 36}
          textAnchor="middle"
          fill="var(--color-fg-subtle)"
          className="text-[14px]"
        >
          {label}
        </text>
      )}
    </svg>
  );
}
