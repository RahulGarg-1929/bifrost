import { cloneElement, useId } from 'react';
import { cx } from './cx.js';

const SIDES = {
  top: 'bottom-full left-1/2 mb-2 -translate-x-1/2',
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
          'invisible opacity-0 transition-opacity duration-150',
          'group-hover/tooltip:visible group-hover/tooltip:opacity-100 group-hover/tooltip:delay-300',
          'group-has-[:focus-visible]/tooltip:visible group-has-[:focus-visible]/tooltip:opacity-100',
          SIDES[side],
        )}
      >
        {content}
      </span>
    </span>
  );
}
