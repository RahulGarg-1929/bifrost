import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Alert, Button, SelectField, TextField } from './index.js';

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
