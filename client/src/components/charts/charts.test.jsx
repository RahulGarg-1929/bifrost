import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { LevelGauge } from './LevelGauge.jsx';
import { Sparkline } from './Sparkline.jsx';

describe('Sparkline', () => {
  it('draws each run of known points as its own line and bridges a gap with a dashed one', () => {
    const { container } = render(<Sparkline values={[3, 4, null, 5, 6]} />);

    expect(container.querySelectorAll('polyline')).toHaveLength(2);
    const bridges = container.querySelectorAll('line[stroke-dasharray]');
    expect(bridges).toHaveLength(1);
    // From the last point before the gap (step 1 of 4) to the first one after it (step 3).
    expect(bridges[0].getAttribute('x1')).toBe('25');
    expect(bridges[0].getAttribute('x2')).toBe('75');
  });

  it('bridges gaps between lone points too', () => {
    const { container } = render(<Sparkline values={[null, 2, null, 4]} />);

    expect(container.querySelectorAll('polyline')).toHaveLength(0);
    expect(container.querySelectorAll('line[stroke-dasharray]')).toHaveLength(1);
  });

  it('draws no bridge when every step has data', () => {
    const { container } = render(<Sparkline values={[1, 2, 3]} />);

    expect(container.querySelectorAll('polyline')).toHaveLength(1);
    expect(container.querySelectorAll('line')).toHaveLength(0);
  });

  it('shows a dashed baseline when no step has data', () => {
    const { container } = render(<Sparkline values={[null, null]} />);

    expect(container.querySelector('svg')).toBeNull();
    expect(container.firstChild).toHaveClass('border-dashed');
  });
});

describe('LevelGauge', () => {
  it('colours only the band of the current level and leaves the rest a neutral track', () => {
    const { container } = render(<LevelGauge level="high" position={0.6} />);

    const strokes = [...container.querySelectorAll('path')].map((path) =>
      path.getAttribute('stroke'),
    );
    expect(strokes).toEqual([
      'var(--color-line)',
      'var(--color-line)',
      'var(--color-level-high)',
      'var(--color-line)',
    ]);
  });
});
