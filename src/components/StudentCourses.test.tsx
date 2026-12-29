import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { StudentCourses } from './StudentCourses';
import apiClient from '../utils/apiClient';
import { askConfirm } from '../utils/askConfirm';

vi.mock('../utils/askConfirm', () => ({ askConfirm: vi.fn(() => Promise.resolve(true)) }));
vi.mock('../hooks/useCourses', () => ({
  useCourses: () => ({
    courses: [
      { id: 'c1', name: 'Toss', level: 'Beginner', schedule: { totalDays: 9 } },
      { id: 'c2', name: 'Jump', level: 'Beginner', schedule: { totalDays: 6 } },
      { id: 'c3', name: 'Smash', level: 'Advanced', schedule: { totalDays: 4 } },
    ],
  }),
}));
vi.mock('../utils/apiClient', () => ({
  default: {
    get: vi.fn(() =>
      Promise.resolve({
        data: {
          current: { courseId: 'c1', name: 'Toss', dayNumber: 1, totalDays: 9 },
          queue: [{ courseId: 'c2', name: 'Jump', drills: ['Scissor jump'] }],
          fromBatch: false,
          past: [],
        },
      })
    ),
    put: vi.fn(() => Promise.resolve({})),
    post: vi.fn(() => Promise.resolve({})),
  },
}));

/** jsdom has no PointerEvent or layout, so send plain events and name the drop target. */
const dragTo = (from: Element, slot: string) => {
  document.elementFromPoint = () => document.querySelector(`[data-slot="${slot}"]`);
  const event = (type: string, x: number) =>
    Object.assign(new MouseEvent(type, { bubbles: true, clientX: x }), { pointerType: 'mouse' });
  fireEvent(from, event('pointerdown', 0));
  fireEvent(window, event('pointermove', 50));
  fireEvent(window, event('pointerup', 50));
};

describe('StudentCourses', () => {
  beforeEach(() => vi.clearAllMocks());

  it('shows the running course, the next ones and the rest in the library', async () => {
    render(<StudentCourses studentId="s1" />);

    expect(await screen.findByText('Day 1 of 9')).toBeInTheDocument();
    expect(screen.getByText('Scissor jump')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add Smash' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add Jump' })).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  });

  it('adds, inserts by dragging, and removes', async () => {
    render(<StudentCourses studentId="s1" />);
    const url = '/practice/students/s1/queue';

    fireEvent.click(await screen.findByRole('button', { name: 'Add Smash' }));
    expect(apiClient.put).toHaveBeenLastCalledWith(url, { courseIds: ['c2', 'c3'] });

    dragTo(screen.getByText('Smash'), '0');
    expect(apiClient.put).toHaveBeenLastCalledWith(url, { courseIds: ['c3', 'c2'] });

    fireEvent.click(screen.getByRole('button', { name: 'Remove Jump' }));
    expect(apiClient.put).toHaveBeenLastCalledWith(url, { courseIds: [] });
  });

  it('starts a course dropped on Now, after confirming', async () => {
    render(<StudentCourses studentId="s1" />);

    dragTo(await screen.findByText('Smash'), 'now');

    await waitFor(() =>
      expect(apiClient.post).toHaveBeenCalledWith('/practice/students/s1/start', expect.objectContaining({ courseId: 'c3' }))
    );
    expect(askConfirm).toHaveBeenCalledWith('Toss is not finished. Start Smash today?');
  });
});
