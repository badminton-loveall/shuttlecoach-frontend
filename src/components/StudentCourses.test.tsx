import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { StudentCourses } from './StudentCourses';
import apiClient from '../utils/apiClient';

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
          current: { courseId: 'c1', name: 'Toss', dayNumber: 2, totalDays: 2, days: [['Toss high'], ['Toss low']] },
          queue: [{ courseId: 'c2', name: 'Jump', drills: ['Scissor jump'], days: [['Scissor jump']] }],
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

  it('runs the next course on from the current days', async () => {
    render(<StudentCourses studentId="s1" />);

    expect(await screen.findByText('Day 2 · Next class')).toBeInTheDocument();
    expect(screen.getByText('Scissor jump').closest('[data-slot]')).toBeInTheDocument();
    expect(screen.getByText('Day 3')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add Smash' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add Jump' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /start/i })).not.toBeInTheDocument();
  });

  it('opens the search from its icon and clears it on closing', async () => {
    render(<StudentCourses studentId="s1" />);
    const icon = await screen.findByRole('button', { name: 'Search courses' });
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();

    fireEvent.click(icon);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'zzz' } });
    expect(screen.getByText('No courses to add')).toBeInTheDocument();

    fireEvent.click(icon);
    expect(screen.getByRole('button', { name: 'Add Smash' })).toBeInTheDocument();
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

  it('never starts a course while one is running', async () => {
    render(<StudentCourses studentId="s1" />);

    dragTo(await screen.findByText('Smash'), '0');

    expect(apiClient.post).not.toHaveBeenCalled();
  });

  it('begins today when nothing is running', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: { current: null, queue: [], fromBatch: false, past: [] } });
    render(<StudentCourses studentId="s1" />);

    fireEvent.click(await screen.findByRole('button', { name: 'Add Smash' }));

    await waitFor(() =>
      expect(apiClient.post).toHaveBeenCalledWith('/practice/students/s1/start', expect.objectContaining({ courseId: 'c3' }))
    );
  });
});
