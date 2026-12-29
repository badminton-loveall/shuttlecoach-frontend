import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import BatchCoursesModal from './BatchCoursesModal';
import BatchStudentsModal from './BatchStudentsModal';
import apiClient from '../utils/apiClient';

vi.mock('../hooks/useCourses', () => ({
  useCourses: () => ({ courses: [{ id: 'c2', name: 'Jump', level: 'Beginner', schedule: { totalDays: 6 } }] }),
}));
vi.mock('../utils/apiClient', () => ({
  default: {
    get: vi.fn(() =>
      Promise.resolve({
        data: {
          plan: [{ courseId: 'c1', name: 'Toss', days: [['Toss high']] }],
          students: [{ id: 's', name: 'Avani', course: null, ownPlan: false }],
        },
      })
    ),
    put: vi.fn(() => Promise.resolve({})),
  },
}));

const batch = { id: 't', name: 'Morning' };

describe('batch modals', () => {
  it('lines courses up without a start control or a student list', async () => {
    render(<BatchCoursesModal batch={batch} onClose={() => {}} />);

    fireEvent.click(await screen.findByRole('button', { name: 'Add Jump' }));

    expect(apiClient.put).toHaveBeenCalledWith('/practice/batches/t/plan', expect.objectContaining({ courseIds: ['c1', 'c2'] }));
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    expect(screen.queryByText('Avani')).not.toBeInTheDocument();
  });

  it('lists the students and their courses on their own', async () => {
    render(<BatchStudentsModal batch={batch} onClose={() => {}} />);

    expect(await screen.findByText('Avani')).toBeInTheDocument();
    expect(screen.getByText('No course')).toBeInTheDocument();
  });
});
