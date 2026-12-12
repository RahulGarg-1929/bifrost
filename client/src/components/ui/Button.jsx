import { Spinner } from './Spinner.jsx';
import { cx } from './cx.js';

const VARIANTS = {
  // Near-white on the dark page: the one bright control on screen.
  primary: 'bg-primary text-canvas hover:bg-primary-hover focus-visible:outline-link',
  secondary:
    'border border-line-strong bg-surface text-fg-secondary hover:bg-muted hover:text-fg focus-visible:outline-link',
  danger: 'bg-bad text-canvas hover:bg-bad/85 focus-visible:outline-bad',
  ghost: 'text-fg-muted hover:bg-muted hover:text-fg focus-visible:outline-link',
};

const SIZES = {
  sm: 'h-8 px-3 text-[13px]',
  md: 'h-9 px-3.5 text-sm',
};

/**
 * The one button style for the app.
 * - `type` defaults to "button", so a button inside a form never submits it by accident.
 * - `isLoading` disables the button and shows a spinner, so a slow request cannot be sent twice.
 */
export function Button({
  variant = 'primary',
  size = 'md',
  type = 'button',
  isLoading = false,
  disabled,
  className,
  children,
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || isLoading}
      aria-busy={isLoading || undefined}
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-md font-medium whitespace-nowrap transition-colors',
        'focus-visible:outline-2 focus-visible:outline-offset-2',
        'disabled:cursor-not-allowed disabled:opacity-60',
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      {...props}
    >
      {isLoading && <Spinner />}
      {children}
    </button>
  );
}
