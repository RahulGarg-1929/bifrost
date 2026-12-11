import { cx } from './cx.js';

// A small spinning circle for buttons and loading states. Decorative only: whatever
// shows it should also say what is loading in text, for screen readers.
export function Spinner({ className }) {
  return (
    <span
      aria-hidden="true"
      className={cx(
        'inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent',
        className,
      )}
    />
  );
}
