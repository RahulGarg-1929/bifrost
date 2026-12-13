import { Spinner } from './Spinner.jsx';
import { cx } from './cx.js';

const VARIANTS = {
  // Near-white on the dark page: the one bright control on screen.
  primary:
    'bg-primary text-canvas shadow-[inset_0_-1px_0_0_oklch(0_0_0/0.12)] hover:bg-primary-hover focus-visible:outline-link',
  secondary:
    'border border-line-strong bg-subtle text-fg-secondary shadow-card hover:border-fg-faint/60 hover:bg-muted hover:text-fg focus-visible:outline-link',
  danger: 'bg-bad text-canvas hover:bg-bad/85 focus-visible:outline-bad',
  // A destructive action at rest, before it is confirmed: red words, not a red block.
  'danger-outline':
    'border border-bad/35 bg-bad/5 text-bad hover:border-bad/60 hover:bg-bad/12 focus-visible:outline-bad',
  ghost: 'text-fg-muted hover:bg-muted hover:text-fg focus-visible:outline-link',
};

/**
 * Writes the pointer position into CSS variables for the hover effects in index.css
 * (btn-pixels, btn-goo). No React state, so moving the mouse never re-renders.
 */
function trackPointer(event) {
  const box = event.currentTarget.getBoundingClientRect();
  const x = event.clientX - box.left;
  const y = event.clientY - box.top;
  const style = event.currentTarget.style;
  style.setProperty('--mx', `${x}px`);
  style.setProperty('--my', `${y}px`);
  style.setProperty('--dx', `${Math.round(x - box.width / 2)}`);
  style.setProperty('--dy', `${Math.round(y - box.height / 2)}`);
}

const SIZES = {
  sm: 'h-8 px-3 text-[13px] [&_svg]:size-3.5',
  md: 'h-9 px-3.5 text-sm [&_svg]:size-4',
  icon: 'size-8 [&_svg]:size-4',
};

/**
 * The one button style for the app.
 * - `type` defaults to "button", so a button inside a form never submits it by accident.
 * - `isLoading` disables the button and shows a spinner, so a slow request cannot be sent twice.
 * - `size="icon"` is a square button for a lone icon; give it an aria-label.
 */
export function Button({
  variant = 'primary',
  size = 'md',
  type = 'button',
  isLoading = false,
  disabled,
  className,
  children,
  onPointerMove,
  ...props
}) {
  const effect = size === 'icon' ? 'btn-goo' : variant === 'primary' ? 'btn-pixels' : null;
  return (
    <button
      type={type}
      disabled={disabled || isLoading}
      aria-busy={isLoading || undefined}
      className={cx(
        'inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md font-medium whitespace-nowrap select-none',
        // A short press-in on click, so the button answers the hand before the network does.
        'transition-[background-color,border-color,color,transform] duration-150 ease-out active:translate-y-px',
        'focus-visible:outline-2 focus-visible:outline-offset-2',
        'disabled:cursor-not-allowed disabled:opacity-60',
        VARIANTS[variant],
        SIZES[size],
        effect,
        className,
      )}
      onPointerMove={(event) => {
        if (effect) trackPointer(event);
        onPointerMove?.(event);
      }}
      {...props}
    >
      {isLoading && <Spinner />}
      {children}
    </button>
  );
}
