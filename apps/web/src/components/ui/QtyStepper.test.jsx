import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QtyStepper } from './QtyStepper.jsx';

describe('QtyStepper', () => {
  it('increments and decrements within bounds', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<QtyStepper value={2} max={3} onChange={onChange} label="Drill" />);

    await user.click(screen.getByRole('button', { name: 'Increase quantity of Drill' }));
    expect(onChange).toHaveBeenLastCalledWith(3);
    await user.click(screen.getByRole('button', { name: 'Decrease quantity of Drill' }));
    expect(onChange).toHaveBeenLastCalledWith(1);
  });

  it('disables buttons at the limits', () => {
    render(<QtyStepper value={1} max={1} onChange={() => {}} label="Drill" />);
    expect(screen.getByRole('button', { name: /Decrease/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Increase/ })).toBeDisabled();
  });
});
