import { Component } from 'react';
import { Button } from './ui/index.js';

// Catches errors thrown while rendering, so one broken component shows a friendly
// message instead of a blank page. (Errors from API calls are handled by TanStack Query.)
export class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    // eslint-disable-next-line no-console -- keep the stack visible in the browser console
    console.error('Render error', error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;

    return (
      <div
        role="alert"
        className="mx-auto mt-24 max-w-md rounded-xl border border-slate-200 bg-white p-8 text-center"
      >
        <h1 className="text-lg font-semibold">Something went wrong</h1>
        <p className="mt-2 text-sm text-slate-600">
          The page hit an unexpected error. Reloading usually fixes it.
        </p>
        <Button onClick={() => window.location.reload()} className="mt-6">
          Reload
        </Button>
      </div>
    );
  }
}
