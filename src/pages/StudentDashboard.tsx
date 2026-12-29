import React, { useMemo } from 'react';
import DashboardLayout from '../components/DashboardLayout';
import { useAuth } from '../contexts/AuthContext';
import { NextSessionCard } from '../components/NextSessionCard';
import { StudentCoachNotes } from '../components/StudentCoachNotes';
import { SkillRadarChart } from '../components/SkillRadarChart';
import { useStudent } from '../hooks/useStudent';
import { useAssessments } from '../hooks/useAssessments';
import { formatDate } from '../utils/formatters';
import { resolveAttributionName, toTitleCase } from '../utils/displayName';

/**
 * StudentDashboard Page
 * A greeting, the next session with its drills, the coach's notes, and the
 * latest skill assessment.
 * Everything else lives on the Calendar, Progress, Fees and Profile pages.
 */
export const StudentDashboard: React.FC = () => {
  const { user } = useAuth();

  // A student's users.id === students.id
  const { student, loading: studentLoading, error: studentError } = useStudent(user?.id);
  const studentId = student?.id ?? null;

  // Self-scoped server-side for the STUDENT role
  const { assessments, loading: assessmentsLoading } = useAssessments(studentId ? { studentId } : undefined);
  const latest = useMemo(
    () => [...assessments].sort((a, b) => b.recordedAt.getTime() - a.recordedAt.getTime())[0],
    [assessments]
  );

  if (!user || studentLoading || !student) {
    return (
      <DashboardLayout>
        <div style={{ padding: 'var(--space-lg)' }}>
          <p style={{ color: 'var(--text-tertiary)' }}>
            {!user
              ? 'Please log in to view your dashboard'
              : studentLoading
                ? 'Loading student data...'
                : studentError || 'Unable to load student data'}
          </p>
          {user && !studentLoading && (
            <p className="text-sm" style={{ color: 'var(--text-tertiary)', marginTop: 'var(--space-sm)' }}>
              Please contact your coach if this issue persists.
            </p>
          )}
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="page-container">
        <div className="section-stack">
          {/* Names are stored as typed, so title-case them for display only */}
          <h1 className="page-header-title">Hello {toTitleCase(student.fullName)}</h1>

          <NextSessionCard studentId={student.id} batchId={student.batchId} />

          <StudentCoachNotes student={student} />

          <div className="card" style={{ padding: '1.25rem' }}>
            <h2 style={{ fontSize: 'var(--font-lg)', fontWeight: 'var(--weight-semibold)', color: 'var(--text-primary)', margin: '0 0 var(--space-md) 0' }}>
              Latest Skill Assessment
            </h2>
            {assessmentsLoading ? (
              <p className="text-sm" style={{ color: 'var(--text-tertiary)' }}>Loading assessment...</p>
            ) : latest ? (
              <>
                <p className="text-sm" style={{ color: 'var(--text-secondary)', marginBottom: 'var(--space-md)' }}>
                  Recorded on {formatDate(latest.recordedAt)} by {resolveAttributionName(latest.recordedBy, user)}
                </p>
                <SkillRadarChart scores={latest.scores} />
              </>
            ) : (
              <p className="text-sm" style={{ color: 'var(--text-tertiary)' }}>No skill assessments recorded yet.</p>
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default StudentDashboard;
