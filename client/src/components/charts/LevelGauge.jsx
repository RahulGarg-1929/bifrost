import { cx } from '../ui/cx.js';

// Low to Elite around a half circle, left to right: the brand mark's bands, unrolled.
const BANDS = ['low', 'medium', 'high', 'elite'];
const COLORS = {
  low: 'var(--color-level-low)',
  medium: 'var(--color-level-medium)',
  high: 'var(--color-level-high)',
  elite: 'var(--color-level-elite)',
};
const R = 80;
const CX = 100;
const CY = 96;
const GAP_DEGREES = 3;

const point = (degrees, radius = R) => {
  const radians = (Math.PI * degrees) / 180;
  return [CX - radius * Math.cos(radians), CY - radius * Math.sin(radians)];
};

function arc(fromDegrees, toDegrees) {
  const [x1, y1] = point(fromDegrees);
  const [x2, y2] = point(toDegrees);
  return `M${x1} ${y1} A${R} ${R} 0 0 1 ${x2} ${y2}`;
}

/**
 * The overall level as a half-circle gauge: four bands, the current one lit in its level
 * colour and the rest a neutral track (as on the rulers below it), and a needle
 * at `position` (0 = far Low, 1 = far Elite, from levelPosition). Decorative: the level is
 * written out beside it.
 */
export function LevelGauge({ level, position, className }) {
  const tip = point(position * 180, R - 14);

  return (
    <svg viewBox="0 0 200 108" aria-hidden="true" className={cx('overflow-visible', className)}>
      {BANDS.map((band, index) => (
        <path
          key={band}
          d={arc(index * 45 + GAP_DEGREES / 2, (index + 1) * 45 - GAP_DEGREES / 2)}
          fill="none"
          stroke={band === level ? COLORS[band] : 'var(--color-line)'}
          strokeWidth="14"
          strokeLinecap="butt"
        />
      ))}
      <line
        x1={CX}
        y1={CY}
        x2={tip[0]}
        y2={tip[1]}
        stroke="var(--color-fg)"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <circle cx={CX} cy={CY} r="6" fill="var(--color-fg)" />
      <circle cx={CX} cy={CY} r="2.5" fill="var(--color-surface)" />
    </svg>
  );
}
