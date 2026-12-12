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
        'h-10 border-b border-line-subtle bg-frame/50 px-4 text-xs font-medium whitespace-nowrap text-fg-faint first:pl-5 last:pr-5',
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
    <td className={cx('px-4 py-2.5 first:pl-5 last:pr-5', className)} {...props}>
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

/**
 * A row that starts a new day in a list sorted by time, so a long list reads like a
 * timeline. It is a heading for the rows under it (scope="colgroup").
 */
export function DayRow({ date, columns }) {
  return (
    <tr>
      <th
        scope="colgroup"
        colSpan={columns}
        className="border-t border-line-subtle bg-canvas/40 px-5 pt-4 pb-1.5 text-[11px] font-medium tracking-wide text-fg-faint"
      >
        {dayFormat.format(new Date(date))}
      </th>
    </tr>
  );
}

/** Placeholder rows while a table loads. */
export function SkeletonRows({ rows = 6, columns }) {
  return Array.from({ length: rows }, (_, row) => (
    <tr key={row} className="border-t border-line-subtle">
      {Array.from({ length: columns }, (_, column) => (
        <td key={column} className="px-4 py-3.5 first:pl-5">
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
