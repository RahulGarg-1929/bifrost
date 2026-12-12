import { cx } from './cx.js';

// A raised panel with a hairline border and a lit top edge: the container for forms, metric
// tiles and tables.
export function Card({ as: Tag = 'div', className, children, ...props }) {
  return (
    <Tag
      className={cx('rounded-xl border border-line bg-surface p-5 shadow-card', className)}
      {...props}
    >
      {children}
    </Tag>
  );
}
