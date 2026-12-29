import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { EnrollStudentModal } from './EnrollStudentModal';

vi.mock('../hooks/useCourses', () => ({
  useCourses: () => ({
    courses: [{ id: 'c1', name: 'Toss', level: 'Beginner', schedule: { totalDays: 2, categories: [] } }],
  }),
}));
vi.mock('../hooks/useDrills', () => ({ useDrills: () => ({ drills: [] }) }));
vi.mock('./StudentCourses', () => ({ StudentCourses: () => <p>live line-up</p> }));
vi.mock('../utils/apiClient', () => ({ default: { get: vi.fn(() => Promise.resolve({ data: [] })) } }));

const open = (studentId?: string) => {
  render(<EnrollStudentModal isOpen coaches={[]} studentId={studentId} onClose={() => {}} onSubmit={() => {}} />);
  fireEvent.click(screen.getByRole('button', { name: 'Training & Fees' }));
};

describe('courses in the student form', () => {
  it('lines courses up for a new enrollment in place of the dropdown', () => {
    open();

    fireEvent.click(screen.getByRole('button', { name: 'Add Toss' }));

    expect(screen.getByRole('button', { name: 'Remove Toss' })).toBeInTheDocument();
    expect(screen.queryByLabelText(/curriculum/i)).not.toBeInTheDocument();
  });

  it('groups the fields under three tabs', () => {
    render(<EnrollStudentModal isOpen coaches={[]} onClose={() => {}} onSubmit={() => {}} />);

    for (const label of ['Full Name *', 'Email *', 'Guardian Phone *']) {
      expect(screen.getByLabelText(label)).toBeInTheDocument();
    }
    fireEvent.click(screen.getByRole('button', { name: 'Health & Notes' }));
    expect(screen.getByLabelText(/emergency contact/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/coach feedback/i)).toBeInTheDocument();
  });

  it('shows an enrolled student their real line-up', () => {
    open('s1');

    expect(screen.getByText('live line-up')).toBeInTheDocument();
  });
});
