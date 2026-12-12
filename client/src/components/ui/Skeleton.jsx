import { cx } from './cx.js';

// The shape of content that is still loading. Decorative: the region around it says
// "Loading..." in text (role="status") for screen readers.
export function Skeleton({ className }) {
  return <span aria-hidden="true" className={cx('skeleton block h-4', className)} />;
}
