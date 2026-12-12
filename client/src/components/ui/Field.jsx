import { useId } from 'react';
import { cx } from './cx.js';

const CONTROL =
  'block w-full rounded-md border bg-canvas px-3 py-1.5 text-sm text-fg ' +
  'placeholder:text-fg-faint focus:outline-2 focus:outline-offset-0 ' +
  'disabled:cursor-not-allowed disabled:text-fg-subtle';

const controlClasses = (error) =>
  cx(
    CONTROL,
    error
      ? 'border-bad/60 focus:outline-bad/50'
      : 'border-line-strong focus:border-link focus:outline-link/40',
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
          <input {...control} {...props} />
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
        <select {...control} {...props}>
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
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
