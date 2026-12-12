import { ChevronDown } from 'lucide-react';
import { useId } from 'react';
import { cx } from './cx.js';

const CONTROL =
  'block w-full rounded-md border bg-frame px-3 py-1.5 text-sm text-fg shadow-[inset_0_1px_2px_0_oklch(0_0_0/0.25)] ' +
  'transition-[border-color,box-shadow] duration-150 placeholder:text-fg-faint ' +
  'focus:outline-none focus:ring-3 disabled:cursor-not-allowed disabled:text-fg-subtle';

const controlClasses = (error) =>
  cx(
    CONTROL,
    error
      ? 'border-bad/60 focus:ring-bad/25'
      : 'border-line-strong hover:border-fg-faint/70 focus:border-link focus:ring-link/20',
  );

/**
 * Label, control, hint and error, wired together for screen readers: the label is linked
 * to the control, and the hint and error are announced with it (aria-describedby).
 * `children` receives the props the control needs.
 */
function Field({ label, hint, error, className, children }) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;

  return (
    <div className={className}>
      <label htmlFor={id} className="block text-[13px] font-medium text-fg-muted">
        {label}
      </label>
      <div className="mt-1">
        {children({
          id,
          'aria-invalid': error ? true : undefined,
          'aria-describedby': cx(hintId, errorId) || undefined,
          className: controlClasses(error),
        })}
      </div>
      {hint && !error && (
        <p id={hintId} className="mt-1 text-xs text-fg-subtle">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="mt-1 text-xs text-bad">
          {error}
        </p>
      )}
    </div>
  );
}

/** A text input (or a textarea with `multiline`). Other props go to the control. */
export function TextField({ label, hint, error, className, multiline = false, ...props }) {
  return (
    <Field label={label} hint={hint} error={error} className={className}>
      {(control) =>
        multiline ? (
          <textarea rows={4} {...control} {...props} />
        ) : (
          <input {...control} {...props} className={cx(control.className, 'h-9')} />
        )
      }
    </Field>
  );
}

/** A select. `options` is a list of { value, label }. Other props go to the select. */
export function SelectField({ label, hint, error, className, options, ...props }) {
  return (
    <Field label={label} hint={hint} error={error} className={className}>
      {(control) => (
        // The browser's own arrow is hidden (appearance-none) and drawn again in the theme.
        <div className="relative">
          <select
            {...control}
            {...props}
            className={cx(control.className, 'h-9 cursor-pointer appearance-none pr-8')}
          >
            {options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <ChevronDown
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-fg-subtle"
          />
        </div>
      )}
    </Field>
  );
}

/** A checkbox with its label on the right, and an optional hint underneath. */
export function CheckboxField({ label, hint, className, ...props }) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;

  return (
    <div className={cx('flex gap-3', className)}>
      <input
        id={id}
        type="checkbox"
        aria-describedby={hintId}
        className="mt-0.5 h-4 w-4 rounded border-line-strong accent-link"
        {...props}
      />
      <div>
        <label htmlFor={id} className="text-sm font-medium text-fg-secondary">
          {label}
        </label>
        {hint && (
          <p id={hintId} className="text-xs text-fg-subtle">
            {hint}
          </p>
        )}
      </div>
    </div>
  );
}
