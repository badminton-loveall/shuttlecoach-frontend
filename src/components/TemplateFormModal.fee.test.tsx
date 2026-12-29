import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import TemplateFormModal from './TemplateFormModal';
import apiClient from '../utils/apiClient';

vi.mock('../utils/apiClient', () => ({ default: { post: vi.fn(), patch: vi.fn() } }));

const slots = [{ day_of_week: 'Mon', start_time: '09:00', duration_hours: 1 }];
const open = (monthlyFee: number | null) =>
  render(
    <TemplateFormModal
      isOpen
      onClose={vi.fn()}
      onSuccess={vi.fn()}
      editingTemplate={{ id: 't', name: 'Morning', slots, monthlyFee }}
    />
  );

const save = async () => {
  fireEvent.click(screen.getByText('Save Changes'));
  await waitFor(() => expect(apiClient.patch).toHaveBeenCalled());
  return vi.mocked(apiClient.patch).mock.calls[0][1];
};

beforeEach(() => vi.clearAllMocks());

describe('TemplateFormModal monthly fee', () => {
  it('shows the saved fee and sends a new one', async () => {
    open(2000);
    const input = screen.getByLabelText('Monthly Fee (₹)');
    expect(input).toHaveValue(2000);
    fireEvent.change(input, { target: { value: '2500' } });
    expect(await save()).toMatchObject({ monthlyFee: 2500 });
  });

  it('sends null when the fee is cleared', async () => {
    open(2000);
    fireEvent.change(screen.getByLabelText('Monthly Fee (₹)'), { target: { value: '' } });
    expect(await save()).toMatchObject({ monthlyFee: null });
  });

  it('leaves the fee out when it was not touched', async () => {
    open(2000);
    expect(await save()).not.toHaveProperty('monthlyFee');
  });
});
