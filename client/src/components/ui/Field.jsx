import { useId } from 'react';
import { cx } from './cx.js';

const CONTROL =
  'block w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 shadow-xs ' +
  'placeholder:text-slate-400 focus:outline-2 focus:outline-offset-0 ' +
  'disabled:cursor-not-allowed disabled:bg-slate-50';

const controlClasses = (error) =>
  cx(
    CONTROL,
    error
      ? 'border-red-400 focus:outline-red-500'
      : 'border-slate-300 focus:border-indigo-500 focus:outline-indigo-500',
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
      <label htmlFor={id} className="block text-sm font-medium text-slate-700">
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
        <p id={hintId} className="mt-1 text-xs text-slate-500">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="mt-1 text-xs text-red-600">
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
