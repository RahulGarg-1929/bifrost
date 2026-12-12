import { cx } from './cx.js';

const TONES = {
  green: 'bg-ok/10 text-ok ring-ok/30',
  red: 'bg-bad/10 text-bad ring-bad/30',
  amber: 'bg-warn/10 text-warn ring-warn/30',
  orange: 'bg-caution/10 text-caution ring-caution/30',
  indigo: 'bg-link/10 text-link ring-link/30',
  violet: 'bg-hotfix/12 text-hotfix ring-hotfix/30',
  slate: 'bg-muted text-fg-secondary ring-line-strong',
};

// A small coloured label for a status, severity or flag. `dot` adds a status dot before the
// word; the word itself always carries the meaning, so colour is never the only signal.
export function Badge({ tone = 'slate', dot = false, className, children }) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 text-xs font-medium ring-1 ring-inset',
        TONES[tone],
        className,
      )}
    >
      {dot && <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}
