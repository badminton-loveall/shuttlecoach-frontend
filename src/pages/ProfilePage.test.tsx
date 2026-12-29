import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ProfilePage from './ProfilePage';
import apiClient from '../utils/apiClient';

const auth = vi.hoisted(() => ({ role: 'STUDENT' }));

vi.mock('../contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'user-004', username: 'student1', name: 'Arjun Verma', email: 'arjun.v@email.com' },
    role: auth.role,
    isAuthenticated: true,
  }),
}));

// Navigation and theme controls need providers that are irrelevant here
vi.mock('../components/DashboardLayout', () => ({
  default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock('../components/ThemeToggle', () => ({ default: () => null }));

vi.mock('../utils/apiClient', () => ({
  default: {
    get: vi.fn(() =>
      Promise.resolve({
        data: {
          id: 'user-004',
          fullName: 'arjun verma',
          dateOfBirth: '2012-05-15',
          gender: 'Male',
          contactPhone: '9876543210',
          email: 'arjun.v@email.com',
          guardianName: 'Rajesh Verma',
          guardianPhone: '9876543200',
          baidNumber: 'BAID-2026-001',
          height: 155,
          weight: 48,
          bmi: 20,
          bloodGroup: 'O+',
          emergencyContact: '9876500000',
          medicalConditions: 'Mild asthma',
          strengths: ['Quick footwork'],
          weaknesses: [],
          coachFeedback: 'Work on the service.',
        },
      })
    ),
  },
}));

const renderPage = () =>
  render(
    <MemoryRouter>
      <ProfilePage />
    </MemoryRouter>
  );

describe('ProfilePage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    auth.role = 'STUDENT';
  });

  it('shows a student their personal details without repeating name or email', async () => {
    renderPage();

    expect(await screen.findByText('BAID-2026-001')).toBeInTheDocument();
    for (const label of [
      'Age', 'Gender', 'Contact Phone', 'Guardian Name', 'Guardian Phone', 'Blood Group',
      'Height', 'Weight', 'BMI', 'Emergency Contact', 'Medical Conditions',
    ]) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
    expect(screen.queryByText('Full Name')).not.toBeInTheDocument();
    expect(screen.getAllByText('arjun.v@email.com')).toHaveLength(1);
  });

  it('shows a student their strengths, and says when none are recorded', async () => {
    renderPage();

    expect(await screen.findByText('Quick footwork')).toBeInTheDocument();
    expect(screen.getByText('Areas to Improve')).toBeInTheDocument();
    expect(screen.getByText('Work on the service.')).toBeInTheDocument();
    expect(screen.getByText("Your coach hasn't added any yet.")).toBeInTheDocument();
  });

  it('does not load student details for other roles', () => {
    auth.role = 'HEAD_COACH';
    renderPage();

    expect(screen.queryByText('Personal Details')).not.toBeInTheDocument();
    expect(apiClient.get).not.toHaveBeenCalled();
  });
});
