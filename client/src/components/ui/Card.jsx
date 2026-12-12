import { cx } from './cx.js';

// A raised panel with a hairline border: the container for forms, metric tiles and tables.
export function Card({ as: Tag = 'div', className, children, ...props }) {
  return (
    <Tag className={cx('rounded-lg border border-line bg-surface p-5', className)} {...props}>
      {children}
    </Tag>
  );
}
