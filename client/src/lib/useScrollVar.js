import { useEffect } from 'react';

/**
 * Writes how far the page has scrolled through an element into its CSS variable `--p`, from 0
 * to 1, so CSS can drive the motion without React re-rendering on every scroll event.
 *   mode 'pin'  : 0 when the element's top reaches the top of the screen, 1 when its bottom
 *                 reaches the bottom (for tall sections with a sticky child).
 *   mode 'pass' : 0 when its top enters at the bottom of the screen, 1 when its bottom leaves
 *                 at the top.
 * `onChange` gets the same number, for the few things CSS cannot do (like a step counter).
 * Under "reduce motion" it writes 1 once and stops, so everything shows in its final place.
 */
export function useScrollVar(ref, { mode = 'pin', onChange } = {}) {
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce) {
      element.style.setProperty('--p', '1');
      onChange?.(1);
      return;
    }
    let frame = 0;
    const measure = () => {
      frame = 0;
      const box = element.getBoundingClientRect();
      const height = window.innerHeight;
      const raw =
        mode === 'pin'
          ? -box.top / Math.max(1, box.height - height)
          : (height - box.top) / Math.max(1, box.height + height);
      const p = Math.min(1, Math.max(0, raw));
      element.style.setProperty('--p', p.toFixed(4));
      onChange?.(p);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      cancelAnimationFrame(frame);
    };
  }, [ref, mode, onChange]);
}

/** True when the visitor asked for less motion. */
export function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
    : false;
}
