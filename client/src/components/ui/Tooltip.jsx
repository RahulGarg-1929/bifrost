import { cloneElement, useId } from 'react';
import { cx } from './cx.js';

const SIDES = {
  top: 'bottom-full left-1/2 mb-2 -translate-x-1/2',
  // For controls near the right edge: the label grows leftwards instead of off the page.
  'top-end': 'bottom-full right-0 mb-2',
  'top-start': 'bottom-full left-0 mb-2',
  bottom: 'top-full left-1/2 mt-2 -translate-x-1/2',
  right: 'left-full top-1/2 ml-2 -translate-y-1/2',
};

/**
 * A short label that appears on hover and on keyboard focus. CSS only: no portal and no
 * positioning library. The label is linked to its control with aria-describedby, so screen
 * readers hear it too. `children` must be one element that accepts a ref-free prop spread
 * (a button, a link, a span with tabIndex).
 */
export function Tooltip({ content, side = 'top', className, children }) {
  const id = useId();

  return (
    <span className={cx('group/tooltip relative inline-flex', className)}>
      {cloneElement(children, { 'aria-describedby': id })}
      <span
        id={id}
        role="tooltip"
        className={cx(
          'pointer-events-none absolute z-30 w-max max-w-64 rounded-md border border-line-strong bg-muted px-2 py-1',
          'text-xs leading-snug font-normal text-fg-secondary shadow-raised',
          // Not displayed at all until wanted, so a hidden label never widens the page. It
          // fades in after a short pause, so moving the mouse across the screen stays quiet.
          'hidden animate-enter [animation-delay:250ms]',
          'group-hover/tooltip:block group-has-[:focus-visible]/tooltip:block',
          SIDES[side],
        )}
      >
        {content}
      </span>
    </span>
  );
}
