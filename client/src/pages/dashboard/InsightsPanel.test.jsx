import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { InsightsPanel } from './InsightsPanel.jsx';

describe('InsightsPanel', () => {
  it('lists each finding with its tone in words', () => {
    render(
      <InsightsPanel
        insights={[
          {
            id: 'weekday-failures',
            tone: 'risk',
            title: 'Friday deployments fail more often',
            detail: '4 of 9 Friday deployments failed (44%), against 9% on other days.',
          },
          {
            id: 'failure-free-streak',
            tone: 'good',
            title: '9 days without a failed deployment',
            detail: '14 deployments in a row have gone out cleanly since the last failure.',
          },
        ]}
      />,
    );

    const panel = screen.getByRole('region', { name: 'What stands out' });
    const items = within(panel).getAllByRole('listitem');
    expect(items[0]).toHaveTextContent('Risk: Friday deployments fail more often');
    expect(items[0]).toHaveTextContent('4 of 9 Friday deployments failed');
    expect(items[1]).toHaveTextContent('Good: 9 days without a failed deployment');
  });

  it('says plainly when nothing stands out', () => {
    render(<InsightsPanel insights={[]} />);
    expect(screen.getByText(/Nothing stands out in this window/)).toBeInTheDocument();
  });

  it('renders nothing when the API sent no insights', () => {
    const { container } = render(<InsightsPanel />);
    expect(container).toBeEmptyDOMElement();
  });
});
