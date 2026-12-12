import { DORA_LEVEL_LABELS } from '@bifrost/shared';
import { useShowcase } from '../../api/showcase.js';
import { LEVEL_STYLES } from '../../components/levels.js';
import { cx } from '../../components/ui/cx.js';

const W = 1000;
const H = 430;
const CX = W / 2;
const CY = 410;
const R = 360;
// The four level colours as faint bands under the dots, outermost Low, like the logo.
const BANDS = [
  '--color-level-low',
  '--color-level-medium',
  '--color-level-high',
  '--color-level-elite',
];

// A point on the arc: fraction 0 is the left foot, 1 the right foot.
const onArc = (fraction, radius = R) => {
  const angle = Math.PI * (1 - fraction);
  return [CX + radius * Math.cos(angle), CY - radius * Math.sin(angle)];
};
const arcPath = (radius) => {
  const [x0, y0] = onArc(0, radius);
  const [x1, y1] = onArc(1, radius);
  return `M${x0} ${y0} A${radius} ${radius} 0 0 1 ${x1} ${y1}`;
};

/**
 * The front page's hero: the demo storefront's real deployments from the last 30 days, each
 * a dot on the bridge, in order from left to right. Failures glow red, hotfixes are
 * violet, the rest blue. The dots drop on in order when the page loads. Until the data
 * arrives (or if the demo is not seeded) only the bands show.
 */
export function BridgeHero() {
  const { data } = useShowcase();
  const deployments = data?.deployments ?? [];
  const last = Math.max(1, deployments.length - 1);

  return (
    <figure className="@container relative overflow-hidden rounded-3xl border border-line bg-surface/70 px-4 pt-6 pb-4 shadow-raised sm:px-8">
      <figcaption className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-mono text-sm font-semibold text-fg">
            {data?.slug ?? 'storefront-web'}
          </p>
          <p className="text-xs text-fg-subtle">
            {data
              ? `${data.total} ${data.environment} deployments, last ${data.days} days, from the live demo`
              : 'Deployments from the live demo'}
          </p>
        </div>
        {data?.level && (
          <div
            className={cx(
              'rounded-2xl border px-4 py-2.5 ring-0',
              LEVEL_STYLES[data.level].soft.split(' ')[0],
              'border-line-strong',
            )}
          >
            <p className="text-[11px] text-fg-subtle">Level</p>
            <p className={cx('font-display text-2xl font-bold', LEVEL_STYLES[data.level].text)}>
              {DORA_LEVEL_LABELS[data.level]}
            </p>
            <p className="text-[11px] text-fg-subtle">
              {data.failed} of {data.total} failed
            </p>
          </div>
        )}
      </figcaption>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={
          data
            ? `${data.total} deployments of ${data.name} drawn as dots on an arc, ${data.failed} of them failed`
            : 'The bridge, waiting for deployments'
        }
        // Wide enough, the arc rises into the caption row, beside the level card.
        className="mt-2 w-full overflow-visible @2xl:-mt-10"
      >
        <defs>
          <filter id="glow" x="-100%" y="-100%" width="300%" height="300%">
            <feGaussianBlur stdDeviation="5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        {BANDS.map((band, index) => (
          <path
            key={band}
            d={arcPath(R + 44 - index * 22)}
            fill="none"
            stroke={`var(${band})`}
            strokeOpacity="0.16"
            strokeWidth="14"
          />
        ))}
        {deployments.map((deployment, index) => {
          const [x, y] = onArc(0.03 + (index / last) * 0.94);
          return (
            <circle
              key={`${deployment.deployedAt}-${index}`}
              cx={x}
              cy={y}
              r={deployment.failed ? 9 : 7}
              filter={deployment.failed ? 'url(#glow)' : undefined}
              className={cx(
                'animate-drop',
                deployment.failed
                  ? 'fill-level-low'
                  : deployment.isHotfix
                    ? 'fill-hotfix'
                    : 'fill-level-elite',
              )}
              style={{ animationDelay: `${300 + index * 28}ms` }}
            />
          );
        })}
      </svg>
      <p aria-hidden="true" className="-mt-2 flex justify-center gap-5 text-xs text-fg-subtle">
        <span className="flex items-center gap-1.5">
          <i className="size-2 rounded-full bg-level-elite" /> shipped
        </span>
        <span className="flex items-center gap-1.5">
          <i className="size-2 rounded-full bg-level-low shadow-[0_0_6px] shadow-level-low" />{' '}
          failed
        </span>
        <span className="flex items-center gap-1.5">
          <i className="size-2 rounded-full bg-hotfix" /> hotfix
        </span>
      </p>
    </figure>
  );
}
