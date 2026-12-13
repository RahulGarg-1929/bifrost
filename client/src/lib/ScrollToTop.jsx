import { useLayoutEffect } from 'react';
import { useLocation } from 'react-router';

/**
 * Opens every new page at the top. Without it the browser keeps the old scroll position, so
 * clicking "Open the demo" at the bottom of the front page landed on the projects page's
 * footer. Only the path counts: changing a filter (?days=90) or a #section keeps your place.
 */
export function ScrollToTop() {
  const { pathname } = useLocation();
  useLayoutEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [pathname]);
  return null;
}
