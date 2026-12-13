import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterAll, afterEach, beforeAll } from 'vitest';
import { server } from './server.js';

// Fail loudly if a component calls an endpoint no test has mocked.
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));

afterEach(() => {
  server.resetHandlers();
  cleanup();
});

afterAll(() => server.close());

// jsdom has no layout, so scrolling is a no-op; ScrollToTop calls it on every route change.
window.scrollTo = () => {};
