// How the dial (DeployDial.jsx) draws each deployment, kept apart so it can be tested.

/** Lead time to a tick length between 0.18 and 1: 15 minutes is short, a day is long. */
export function leadScale(seconds) {
  if (!seconds) return 0.18;
  const low = Math.log(900);
  const high = Math.log(86_400);
  return Math.max(0.18, Math.min(1, (Math.log(seconds) - low) / (high - low)));
}

/** How one deployment's tick looks in a view: its length (0 to 1) and colour. */
export function tickStyle(deployment, view) {
  const quiet = 'color-mix(in oklch, var(--color-fg) 18%, transparent)';
  switch (view) {
    case 'frequency':
      return {
        scale: 0.5,
        colour: deployment.isHotfix ? 'var(--color-hotfix)' : 'var(--color-series)',
      };
    case 'lead':
      return { scale: leadScale(deployment.leadSeconds), colour: 'var(--color-accent)' };
    case 'failures':
      return deployment.failed
        ? { scale: 0.95, colour: 'var(--color-bad)' }
        : { scale: 0.32, colour: 'color-mix(in oklch, var(--color-series) 55%, transparent)' };
    case 'recovery':
      return deployment.failed
        ? { scale: 0.5, colour: 'var(--color-bad)' }
        : { scale: 0.28, colour: quiet };
    case 'rework':
      return deployment.isHotfix
        ? { scale: 0.95, colour: 'var(--color-hotfix)' }
        : { scale: 0.3, colour: quiet };
    default:
      return { scale: 0.3, colour: quiet };
  }
}
