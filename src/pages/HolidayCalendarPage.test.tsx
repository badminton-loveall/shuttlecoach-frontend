import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import HolidayCalendarPage from './HolidayCalendarPage';
import apiClient from '../utils/apiClient';

vi.mock('../utils/apiClient', () => ({ default: { get: vi.fn(), post: vi.fn(), delete: vi.fn() } }));
vi.mock('../components/DashboardLayout', () => ({
  default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
const auth = { user: { id: 'me' }, activeRole: 'HEAD_COACH' };
vi.mock('../contexts/AuthContext', () => ({ useAuth: () => auth }));

const get = vi.mocked(apiClient.get);
const post = vi.mocked(apiClient.post);

describe('HolidayCalendarPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    auth.activeRole = 'HEAD_COACH';
    get.mockImplementation(async (url: string) =>
      url === '/coaches' ? { data: [{ id: 'c1', name: 'Asha' }] } : { data: { holidays: [] } }
    );
    post.mockResolvedValue({ data: { created: 1 } });
  });

  it('declares a range for one coach', async () => {
    render(<HolidayCalendarPage />);
    await screen.findByRole('option', { name: "Asha's classes" });

    fireEvent.change(screen.getByLabelText('From'), { target: { value: '2027-01-14' } });
    fireEvent.change(screen.getByLabelText('To'), { target: { value: '2027-01-15' } });
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Pongal' } });
    fireEvent.change(screen.getByLabelText('Type'), { target: { value: 'LOCAL' } });
    fireEvent.change(screen.getByLabelText('Applies to'), { target: { value: 'c1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Mark as holiday' }));

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith('/holidays', {
        startDate: '2027-01-14', endDate: '2027-01-15', name: 'Pongal', type: 'LOCAL', coachId: 'c1',
      })
    );
  });

  it("limits an assistant coach to their own classes", async () => {
    auth.activeRole = 'ASSISTANT_COACH';
    render(<HolidayCalendarPage />);
    expect(await screen.findByText('Applies to your own classes.')).toBeInTheDocument();
    expect(screen.queryByLabelText('Applies to')).not.toBeInTheDocument();
  });
});
