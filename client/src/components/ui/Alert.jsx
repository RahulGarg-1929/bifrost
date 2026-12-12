import { cx } from './cx.js';

const TONES = {
  error: 'border-bad/30 bg-bad/10 text-bad',
  success: 'border-ok/30 bg-ok/10 text-ok',
  info: 'border-link/30 bg-link/10 text-fg-secondary',
};

/**
 * A boxed message. Errors use role="alert", so screen readers announce them as soon as
 * they appear; other tones use role="status", which is announced politely.
 */
export function Alert({ tone = 'info', title, className, children }) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cx('animate-enter rounded-lg border px-4 py-3 text-sm', TONES[tone], className)}
    >
      {title && <p className="font-medium">{title}</p>}
      {children && <div className={cx(title && 'mt-1')}>{children}</div>}
    </div>
  );
}
