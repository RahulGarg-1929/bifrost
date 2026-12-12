import { createContext, useContext } from 'react';

export const ToastContext = createContext(null);

// Outside a provider (a component rendered on its own in a test) toasts are simply dropped.
const NO_TOASTS = { show: () => undefined, dismiss: () => undefined };

/** `const toast = useToast(); toast.show('Project created')`, or with { tone: 'error' }. */
export function useToast() {
  return useContext(ToastContext) ?? NO_TOASTS;
}
