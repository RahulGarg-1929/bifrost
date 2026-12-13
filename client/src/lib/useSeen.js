import { useEffect, useState } from 'react';

/**
 * True once the element has been on screen (by `threshold` of its area), and from then on.
 * Charts wait for it so they draw themselves where someone can see it. Without
 * IntersectionObserver (old browsers, tests) everything counts as seen at once.
 */
export function useSeen(ref, { threshold = 0.4, root = null } = {}) {
  const [seen, setSeen] = useState(() => typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    const element = ref.current;
    if (!element || seen) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setSeen(true);
      },
      { threshold, root },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, seen, threshold, root]);
  return seen;
}
