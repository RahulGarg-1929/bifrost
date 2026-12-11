import { useEffect, useState } from 'react';
import { Button } from './ui/index.js';

const RESET_AFTER_MS = 2000;

/**
 * Copies text to the clipboard and says so for a moment. The clipboard API needs a secure
 * context (https or localhost), so a failure says to copy by hand instead of failing quietly.
 */
export function CopyButton({ text, label = 'Copy', size = 'sm', variant = 'secondary' }) {
  const [state, setState] = useState('idle');

  useEffect(() => {
    if (state === 'idle') return undefined;
    const timer = setTimeout(() => setState('idle'), RESET_AFTER_MS);
    return () => clearTimeout(timer);
  }, [state]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setState('copied');
    } catch {
      setState('failed');
    }
  }

  return (
    <span className="inline-flex items-center gap-2">
      <Button size={size} variant={variant} onClick={copy}>
        {label}
      </Button>
      <span role="status" className="text-xs text-slate-600">
        {state === 'copied' && 'Copied'}
        {state === 'failed' && 'Could not copy. Select the text and copy it by hand.'}
      </span>
    </span>
  );
}
