import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import {
  Alert,
  Button,
  SelectField,
  TextField,
  ToastProvider,
  Tooltip,
  useToast,
} from './index.js';

describe('Button', () => {
  it('does not submit a form unless asked to', async () => {
    const onSubmit = vi.fn((event) => event.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <Button>Cancel</Button>
        <Button type="submit">Save</Button>
      </form>,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onSubmit).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSubmit).toHaveBeenCalledOnce();
  });

  it('is disabled and busy while loading, so a request cannot be sent twice', async () => {
    const onClick = vi.fn();
    render(
      <Button isLoading onClick={onClick}>
        Save
      </Button>,
    );

    const button = screen.getByRole('button', { name: 'Save' });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');
    await userEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe('TextField', () => {
  it('links the label, hint and error to the input', () => {
    render(<TextField label="Email" hint="We never share it" error="Enter a valid email" />);

    const input = screen.getByLabelText('Email');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    // The error replaces the hint, and is what screen readers announce with the input.
    expect(input).toHaveAccessibleDescription('Enter a valid email');
    expect(screen.queryByText('We never share it')).not.toBeInTheDocument();
  });

  it('shows the hint when there is no error, and passes other props to the input', async () => {
    render(<TextField label="Name" hint="Shown on your profile" name="name" autoComplete="name" />);

    const input = screen.getByLabelText('Name');
    expect(input).not.toHaveAttribute('aria-invalid');
    expect(input).toHaveAccessibleDescription('Shown on your profile');
    expect(input).toHaveAttribute('autocomplete', 'name');

    await userEvent.type(input, 'Rahul');
    expect(input).toHaveValue('Rahul');
  });

  it('renders a textarea when multiline', () => {
    render(<TextField label="Description" multiline />);

    expect(screen.getByLabelText('Description').tagName).toBe('TEXTAREA');
  });
});

describe('SelectField', () => {
  it('renders the options and reports the chosen value', async () => {
    const onChange = vi.fn();
    render(
      <SelectField
        label="Severity"
        options={[
          { value: 'sev1', label: 'SEV1' },
          { value: 'sev2', label: 'SEV2' },
        ]}
        defaultValue="sev2"
        onChange={(event) => onChange(event.target.value)}
      />,
    );

    const select = screen.getByLabelText('Severity');
    expect(select).toHaveValue('sev2');
    await userEvent.selectOptions(select, 'sev1');
    expect(onChange).toHaveBeenCalledWith('sev1');
  });
});

describe('Alert', () => {
  it('announces errors immediately and other messages politely', () => {
    render(
      <>
        <Alert tone="error" title="Could not save" />
        <Alert tone="success">Saved</Alert>
      </>,
    );

    expect(screen.getByRole('alert')).toHaveTextContent('Could not save');
    expect(screen.getByRole('status')).toHaveTextContent('Saved');
  });
});

describe('Tooltip', () => {
  it('describes its control, so screen readers hear the label too', () => {
    render(
      <Tooltip content="Log out">
        <Button aria-label="Log out">x</Button>
      </Tooltip>,
    );

    expect(screen.getByRole('button', { name: 'Log out' })).toHaveAccessibleDescription('Log out');
  });
});

describe('Toast', () => {
  function SaveButton() {
    const toast = useToast();
    return <Button onClick={() => toast.show('Project created')}>Save</Button>;
  }

  it('reports an action in a polite live region, then goes away by itself', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    render(
      <ToastProvider>
        <SaveButton />
      </ToastProvider>,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    const region = screen.getByRole('region', { name: 'Notifications' });
    expect(region).toHaveAttribute('aria-live', 'polite');
    expect(region).toHaveTextContent('Project created');

    act(() => vi.advanceTimersByTime(5000));
    expect(region).not.toHaveTextContent('Project created');
    vi.useRealTimers();
  });

  it('can be dismissed by hand', async () => {
    render(
      <ToastProvider>
        <SaveButton />
      </ToastProvider>,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(screen.queryByText('Project created')).toBeNull();
  });

  it('keeps only the three newest toasts', async () => {
    function Burst() {
      const toast = useToast();
      return (
        <Button onClick={() => [1, 2, 3, 4].forEach((n) => toast.show(`Saved ${n}`))}>Burst</Button>
      );
    }
    render(
      <ToastProvider>
        <Burst />
      </ToastProvider>,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Burst' }));
    const region = screen.getByRole('region', { name: 'Notifications' });
    expect(region).not.toHaveTextContent('Saved 1');
    expect(screen.getAllByRole('button', { name: 'Dismiss' })).toHaveLength(3);
    expect(region).toHaveTextContent('Saved 4');
  });

  it('does nothing outside a provider instead of crashing', async () => {
    render(<SaveButton />);

    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.queryByRole('region', { name: 'Notifications' })).toBeNull();
  });
});
