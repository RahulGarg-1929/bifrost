import { ChevronDown } from 'lucide-react';
import { Button } from './Button.jsx';
import { cx } from './cx.js';

/**
 * The frame for every data table: a card that scrolls sideways on its own when the table is
 * wider than the screen, so the page never does. `isStale` dims old rows while the next page
 * loads.
 */
export function TableShell({ label, isStale = false, children }) {
  // relative: visually hidden text in a wide table is placed inside this scroller, not
  // against the page, where it would make the whole page scroll sideways on a phone.
  return (
    <div className="relative overflow-x-auto rounded-xl border border-line bg-surface shadow-card">
      <table
        aria-label={label}
        className={cx(
          'w-full text-left text-sm transition-opacity duration-150',
          isStale && 'opacity-60',
        )}
      >
        {children}
      </table>
    </div>
  );
}

/** A column heading. `className` can hide it on small screens (hidden md:table-cell). */
export function Th({ className, children }) {
  return (
    <th
      scope="col"
      className={cx(
        'h-10 border-b border-line-subtle bg-frame/50 px-3 text-xs font-medium whitespace-nowrap text-fg-faint first:pl-4 last:pr-3 sm:px-4 sm:first:pl-5 sm:last:pr-5',
        className,
      )}
    >
      {children}
    </th>
  );
}

/** A table cell with the standard padding. */
export function Td({ className, children, ...props }) {
  return (
    <td
      className={cx('px-3 py-2 first:pl-4 last:pr-3 sm:px-4 sm:first:pl-5 sm:last:pr-5', className)}
      {...props}
    >
      {children}
    </td>
  );
}

const dayFormat = new Intl.DateTimeFormat(undefined, {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

const monthFormat = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' });

/**
 * A row that starts a new day (or month) in a list sorted by time, so a long list reads like
 * a timeline. It is a heading for the rows under it (scope="colgroup"). Sparse lists, such as
 * incidents, group by month: a heading per day there would be one heading per row.
 */
export function DayRow({ date, columns, unit = 'day' }) {
  return (
    <tr>
      <th
        scope="colgroup"
        colSpan={columns}
        className="border-t border-line-subtle bg-canvas/40 px-4 pt-4 pb-1.5 sm:px-5 text-[11px] font-medium tracking-wide text-fg-faint"
      >
        {(unit === 'month' ? monthFormat : dayFormat).format(new Date(date))}
      </th>
    </tr>
  );
}

/** Placeholder rows while a table loads. */
export function SkeletonRows({ rows = 6, columns }) {
  return Array.from({ length: rows }, (_, row) => (
    <tr key={row} className="border-t border-line-subtle">
      {Array.from({ length: columns }, (_, column) => (
        <td key={column} className="px-4 py-3 first:pl-5">
          <span
            aria-hidden="true"
            className="skeleton block h-3.5"
            style={{ width: `${45 + ((row * 7 + column * 13) % 45)}%` }}
          />
        </td>
      ))}
    </tr>
  ));
}

/**
 * The button that opens a row's details panel. It stays quiet until the row is hovered or
 * focused, so twenty "Details" labels do not compete with the data, and on a phone it is just
 * the chevron (the words stay for screen readers). Put `group` on the row.
 */
export function RowToggle({ isOpen, controls, onToggle }) {
  return (
    <Button
      variant="ghost"
      size="sm"
      className="h-7! px-2! opacity-70 group-focus-within:opacity-100 group-hover:opacity-100 aria-expanded:opacity-100 sm:px-3!"
      aria-expanded={isOpen}
      aria-controls={controls}
      onClick={onToggle}
    >
      <span className="sr-only sm:not-sr-only">{isOpen ? 'Close' : 'Details'}</span>
      <ChevronDown
        aria-hidden="true"
        className={cx('transition-transform duration-200', isOpen && 'rotate-180')}
      />
    </Button>
  );
}
