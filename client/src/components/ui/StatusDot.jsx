import { cx } from './cx.js';

// Dot colour and a soft halo of the same colour. Full class names, so Tailwind finds them.
const TONES = {
  ok: 'bg-ok ring-ok/15',
  bad: 'bg-bad ring-bad/15',
  warn: 'bg-warn ring-warn/15',
  caution: 'bg-caution ring-caution/15',
  info: 'bg-link ring-link/15',
  idle: 'bg-fg-faint ring-fg-faint/15',
};

/**
 * A small coloured dot for a status. `pulse` marks something that needs attention now (an
 * open incident). Decorative: the status is always also written out next to it.
 */
export function StatusDot({ tone = 'idle', pulse = false, className }) {
  return (
    <span aria-hidden="true" className={cx('relative inline-flex size-2 shrink-0', className)}>
      {pulse && (
        <span
          className={cx('absolute inset-0 animate-ping rounded-full opacity-50', TONES[tone])}
        />
      )}
      <span className={cx('relative inline-block size-2 rounded-full ring-3', TONES[tone])} />
    </span>
  );
}
