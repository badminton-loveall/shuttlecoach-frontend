import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import CenterSwitcher from './CenterSwitcher';

const switchCenter = vi.fn();
vi.mock('../contexts/AuthContext', () => ({
  useAuth: () => ({
    activeCenterId: 'a',
    memberships: [
      { centerId: 'a', centerName: 'Plumeria', role: 'HEAD_COACH' },
      { centerId: 'b', centerName: 'Academy', role: 'HEAD_COACH' },
    ],
  }),
  useSwitchCenter: () => switchCenter,
}));

describe('switching center', () => {
  it('reloads the app, and only when the center changes', () => {
    const assign = vi.fn();
    vi.stubGlobal('location', { ...window.location, assign });
    render(<CenterSwitcher />);

    fireEvent.click(screen.getByRole('button', { name: /switch center/i }));
    fireEvent.click(screen.getByRole('option', { name: 'Plumeria' }));
    expect(assign).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /switch center/i }));
    fireEvent.click(screen.getByRole('option', { name: 'Academy' }));
    expect(switchCenter).toHaveBeenCalledWith('b');
    expect(assign).toHaveBeenCalledWith('/dashboard');
    vi.unstubAllGlobals();
  });
});
