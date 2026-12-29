import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { StudentsByBatch } from './StudentsByBatch';
import type { Student } from '../types';

const student = (i: number, batchId?: string) =>
  ({ id: `s${i}`, fullName: `Student ${i}`, batchId, profilePhoto: i === 1 ? 'data:image/jpeg;base64,a' : undefined }) as Student;

const students = [student(0), ...Array.from({ length: 8 }, (_, i) => student(i + 1, 'b1'))];

describe('students by batch', () => {
  it('shows a row per batch, with the rest behind More', () => {
    const onClick = vi.fn();
    render(<StudentsByBatch students={students} getBatchName={() => 'Morning'} onStudentClick={onClick} />);

    expect(screen.getAllByRole('region').map((r) => r.getAttribute('aria-label'))).toEqual(['Morning', 'No batch']);
    const morning = within(screen.getByRole('region', { name: 'Morning' }));
    expect(morning.queryByText('Student 7')).not.toBeInTheDocument();

    fireEvent.click(morning.getByRole('button', { name: 'More' }));
    fireEvent.click(morning.getByRole('button', { name: 'Student 7' }));
    expect(onClick).toHaveBeenCalledWith('s7');

    fireEvent.click(morning.getByRole('button', { name: 'Less' }));
    expect(morning.queryByText('Student 7')).not.toBeInTheDocument();
  });
});
