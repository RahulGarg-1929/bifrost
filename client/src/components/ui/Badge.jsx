import { cx } from './cx.js';

const TONES = {
  green: 'bg-ok/10 text-ok ring-ok/30',
  red: 'bg-bad/10 text-bad ring-bad/30',
  amber: 'bg-warn/10 text-warn ring-warn/30',
  orange: 'bg-caution/10 text-caution ring-caution/30',
  indigo: 'bg-link/10 text-link ring-link/30',
  slate: 'bg-muted text-fg-secondary ring-line-strong',
};

// A small coloured label for a status, severity or flag.
export function Badge({ tone = 'slate', className, children }) {
  return (
    <span
      className={cx(
        'inline-flex items-center rounded px-1.5 py-0.5 text-xs font-medium ring-1 ring-inset',
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
