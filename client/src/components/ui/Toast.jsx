import { CircleAlert, CircleCheck, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ToastContext } from './toastContext.js';
import { cx } from './cx.js';

const DISMISS_AFTER_MS = 4500;

let nextId = 1;

/**
 * Short confirmations after an action ("Project created"), in a stack at the bottom right.
 * The stack is one polite live region, so screen readers read each new toast once.
 * Errors that need a decision stay inline next to the form; a toast only reports.
 */
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const show = useCallback((message, { tone = 'success', description } = {}) => {
    const id = nextId++;
    setToasts((current) => [...current.slice(-2), { id, message, tone, description }]);
    return id;
  }, []);

  const value = useMemo(() => ({ show, dismiss }), [show, dismiss]);

  return (
    <ToastContext value={value}>
      {children}
      <section
        aria-label="Notifications"
        aria-live="polite"
        className="pointer-events-none fixed right-4 bottom-4 z-50 flex w-[min(22rem,calc(100vw-2rem))] flex-col gap-2"
      >
        {toasts.map((toast) => (
          <Toast key={toast.id} toast={toast} onDismiss={() => dismiss(toast.id)} />
        ))}
      </section>
    </ToastContext>
  );
}

function Toast({ toast, onDismiss }) {
  useEffect(() => {
    const timer = setTimeout(onDismiss, DISMISS_AFTER_MS);
    return () => clearTimeout(timer);
  }, [onDismiss]);

  const Icon = toast.tone === 'error' ? CircleAlert : CircleCheck;

  return (
    <div className="pointer-events-auto flex animate-toast items-start gap-3 rounded-lg border border-line-strong bg-muted p-3 pr-2 shadow-raised">
      <Icon
        aria-hidden="true"
        className={cx('mt-0.5 size-4 shrink-0', toast.tone === 'error' ? 'text-bad' : 'text-ok')}
      />
      <div className="min-w-0 flex-1 text-sm">
        <p className="font-medium text-fg">{toast.message}</p>
        {toast.description && <p className="mt-0.5 text-fg-muted">{toast.description}</p>}
      </div>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss"
        className="rounded p-0.5 text-fg-subtle transition-colors hover:bg-subtle hover:text-fg"
      >
        <X aria-hidden="true" className="size-4" />
      </button>
    </div>
  );
}
