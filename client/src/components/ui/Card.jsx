import { cx } from './cx.js';

// A white panel with a border: the container for forms, metric tiles and tables.
export function Card({ as: Tag = 'div', className, children, ...props }) {
  return (
    <Tag className={cx('rounded-xl border border-slate-200 bg-white p-6', className)} {...props}>
      {children}
    </Tag>
  );
}
