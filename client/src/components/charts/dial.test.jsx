import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DeployDial } from './DeployDial.jsx';
import { leadScale, tickStyle } from './dial.js';

describe('leadScale', () => {
  it('keeps a short floor and caps at a day', () => {
    expect(leadScale(0)).toBe(0.18);
    expect(leadScale(60)).toBe(0.18);
    expect(leadScale(86_400)).toBe(1);
    expect(leadScale(864_000)).toBe(1);
  });

  it('grows with lead time', () => {
    expect(leadScale(7_200)).toBeGreaterThan(leadScale(1_800));
  });
});

describe('tickStyle', () => {
  const failed = { failed: true, isHotfix: false };
  const shipped = { failed: false, isHotfix: false };

  it('makes failures long and red in the failures view', () => {
    expect(tickStyle(failed, 'failures')).toEqual({ scale: 0.95, colour: 'var(--color-bad)' });
    expect(tickStyle(shipped, 'failures').scale).toBeLessThan(0.5);
  });

  it('marks hotfixes in the rework view only', () => {
    expect(tickStyle({ ...shipped, isHotfix: true }, 'rework').colour).toBe('var(--color-hotfix)');
    expect(tickStyle(shipped, 'rework').colour).not.toBe('var(--color-hotfix)');
  });

  it('falls back to a quiet tick for unknown views', () => {
    expect(tickStyle(failed, 'none').scale).toBe(0.3);
  });
});

describe('DeployDial', () => {
  it('draws one tick per deployment and the centre value', () => {
    const deployments = Array.from({ length: 7 }, (_, i) => ({
      deployedAt: new Date(2026, 11, i + 1).toISOString(),
      failed: i === 3,
      isHotfix: false,
      leadSeconds: 3_600,
      recoverySeconds: i === 3 ? 1_800 : null,
    }));
    const { container, getByText } = render(
      <DeployDial deployments={deployments} level="high" value="14.3%" label="1 of 7 failed" />,
    );
    expect(container.querySelectorAll('[data-tick]')).toHaveLength(7);
    expect(getByText('14.3%')).toBeInTheDocument();
    expect(getByText('1 of 7 failed')).toBeInTheDocument();
  });
});
