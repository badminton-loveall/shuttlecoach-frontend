import React, { useState } from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import DashboardLayout from '../components/DashboardLayout';
import { PersonalInfoForm } from '../components/PersonalInfoForm';
import { TrainingTab } from '../components/TrainingTab';
import { SkillRadarChart } from '../components/SkillRadarChart';
import { TrendLineChart } from '../components/TrendLineChart';
import { WeaknessTracker } from '../components/WeaknessTracker';
import { SkillHistory } from '../components/SkillHistory';
import { SkillAssessmentForm } from '../components/SkillAssessmentForm';
import { StudentFeeTab } from '../components/StudentFeeTab';
import { SkillProgressionTracker } from '../components/SkillProgressionTracker';
import { EditStudentModal } from '../components/EditStudentModal';
import { StudentPractice } from '../components/StudentPractice';
import { EnrollmentSection } from '../components/EnrollmentSection';
import { ArchiveConfirmDialog } from '../components/ArchiveConfirmDialog';
import { ResetPasswordModal } from '../components/ResetPasswordModal';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { useStudent } from '../hooks/useStudent';
import { useStudentEnrollments } from '../hooks/useStudentEnrollments';
import { useBatches } from '../hooks/useBatches';
import { useAssessments } from '../hooks/useAssessments';
import { useAttendanceRecords } from '../hooks/useAttendance';
import { StudentScheduleCalendar } from '../components/StudentScheduleCalendar';
import { AttendanceCalendarGrid } from '../components/AttendanceCalendarGrid';
import { deriveProgressState } from '../utils/progressState';
import { generateCycleKey } from '../utils/skillUtils';
import { canEditStudent, canArchiveStudent, canResetStudentPassword, classifyError } from '../utils/studentProfileUtils';
import apiClient from '../utils/apiClient';
import type { Student, AttendanceRecord } from '../types';
import '../styles/pages.css';

/**
 * StudentProfilePage
 * Displays a student's profile with a 3-tab layout: Profile, Training, Progress
 * Accepts student ID as route parameter and maintains active tab state in URL
 * Access Control: Assistant coaches can only view students assigned to them
 * Requirements: 5.6 (3-tab layout), 2.5 (navigate from student card), 3.4, 3.5 (access control)
 */

type TabId = 'profile' | 'schedule' | 'progress' | 'notes' | 'fees' | 'attendance' | 'skill-analytics';

interface TabConfig {
  id: TabId;
  label: string;
}

const TABS: TabConfig[] = [
  { id: 'profile', label: 'Profile' },
  { id: 'schedule', label: 'Schedule' },
  { id: 'progress', label: 'Progress' },
  { id: 'notes', label: 'Notes' }, // coaches only
  { id: 'skill-analytics', label: 'Skill Analytics' },
  { id: 'fees', label: 'Fees' },
  { id: 'attendance', label: 'Attendance' },
];

const DEFAULT_TAB: TabId = 'profile';

const getInitials = (name: string): string => {
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
};

const getSkillLevelColor = (skillLevel: string): string => {
  switch (skillLevel) {
    case 'Beginner':
      return 'blue';
    case 'Intermediate':
      return 'orange';
    case 'Advanced':
      return 'purple';
    case 'Professional':
      return 'green';
    default:
      return 'blue';
  }
};

export const StudentProfilePage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { user, role } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  // Get active tab from URL, default to 'profile'
  const activeTab = (searchParams.get('tab') as TabId) || DEFAULT_TAB;
  const isCoach = role === 'HEAD_COACH' || role === 'ASSISTANT_COACH';
  const tabs = isCoach ? TABS : TABS.filter((t) => t.id !== 'notes');
  const validTab = tabs.some((t) => t.id === activeTab) ? activeTab : DEFAULT_TAB;

  // Fetch single student directly by ID
  const { student, loading, error, refetch, applyUpdate } = useStudent(id);
  const { activeEnrollment } = useStudentEnrollments(id);
  const { getBatchName } = useBatches();
  const { showToast } = useToast();

  // Modal state
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isArchiveDialogOpen, setIsArchiveDialogOpen] = useState(false);
  const [isResetPasswordModalOpen, setIsResetPasswordModalOpen] = useState(false);
  const [isArchiving, setIsArchiving] = useState(false);
  const [isResendingInvite, setIsResendingInvite] = useState(false);

  // Handler for successful edit - refetch student data, show toast, close modal
  const handleEditSuccess = () => {
    refetch();
    showToast({ message: 'Student updated successfully', type: 'success' });
    setIsEditModalOpen(false);
  };

  // Handler for archive confirmation
  const handleArchiveConfirm = async () => {
    setIsArchiving(true);
    try {
      await apiClient.patch(`/students/${id}`, { status: 'archived' });
      showToast({ message: 'Student archived successfully', type: 'success' });
      navigate('/dashboard');
    } catch (err) {
      const classified = classifyError(err);
      showToast({ message: classified.message, type: 'error' });
      setIsArchiveDialogOpen(false);
    } finally {
      setIsArchiving(false);
    }
  };

  // Handler for re-sending the enrollment welcome email (fresh set-password link)
  const handleResendInvite = async () => {
    setIsResendingInvite(true);
    try {
      const response = await apiClient.post<{ message: string }>(`/students/${id}/resend-invite`);
      showToast({ message: response.data.message || 'Invite sent', type: 'success' });
    } catch (err) {
      const serverMessage = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      showToast({ message: serverMessage || classifyError(err).message, type: 'error' });
    } finally {
      setIsResendingInvite(false);
    }
  };

  // Handle tab change - update URL query parameter for deep linking
  const handleTabChange = (tabId: TabId) => {
    const newParams = new URLSearchParams(searchParams);
    newParams.set('tab', tabId);
    setSearchParams(newParams, { replace: true });
  };

  const handleBack = () => {
    navigate('/students');
  };

  // Loading state
  if (loading) {
    return (
      <DashboardLayout>
        <div className="page-container">
          <div className="section-stack">
            <div className="card">
              <div className="animate-pulse" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-md)' }}>
                <div className="h-4 w-3/4" style={{ backgroundColor: 'var(--surface-hover)', borderRadius: 'var(--radius-sm)' }}></div>
                <div className="h-4" style={{ backgroundColor: 'var(--surface-hover)', borderRadius: 'var(--radius-sm)' }}></div>
                <div className="h-4 w-5/6" style={{ backgroundColor: 'var(--surface-hover)', borderRadius: 'var(--radius-sm)' }}></div>
              </div>
            </div>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  // Student not found
  if (!loading && !student && !error) {
    return (
      <DashboardLayout>
        <div className="page-container">
          <div className="section-stack">
            <div className="sp-empty-state">
              <h2 className="text-h3">Student Not Found</h2>
              <p className="text-small">The student with ID "{id}" could not be found.</p>
              <button className="btn btn-secondary" onClick={handleBack}>← Back to Students</button>
            </div>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  // Error state
  if (error && !student) {
    return (
      <DashboardLayout>
        <div className="page-container">
          <div className="section-stack">
            <div className="sp-empty-state">
              <h2 className="text-h3">Error Loading Student</h2>
              <p className="text-small">{error}</p>
              <button className="btn btn-secondary" onClick={handleBack}>← Back to Students</button>
            </div>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  // If student is still null at this point (shouldn't happen after above guards), bail out
  if (!student) {
    return null;
  }

  // Access Control: Assistant coaches can only view students assigned to them
  const hasAccess = role === 'HEAD_COACH' || student.assignedCoachId === user?.id;

  if (!hasAccess) {
    return (
      <DashboardLayout>
        <div className="page-container">
          <div className="section-stack">
            <div className="sp-empty-state">
              <h2 className="text-h3">Access Denied</h2>
              <p className="text-small">You do not have permission to view this student's profile.</p>
              <p className="text-small">This student is not assigned to you. Please contact the Head Coach if you believe this is an error.</p>
              <button className="btn btn-secondary" onClick={handleBack}>← Back to Students</button>
            </div>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  const skillColor = getSkillLevelColor(student.skillLevel);

  // Permission derivation for edit and archive actions
  const canEdit = canEditStudent(role || '', user?.id || '', student);
  const canArchive = canArchiveStudent(role || '');
  const canResetPassword = canResetStudentPassword(role || '');

  return (
    <DashboardLayout>
      <div className="page-container">
        <div className="section-stack">

          {/* Student Header */}
          <div className="sp-header card">
            <button
              type="button"
              className="sp-back-arrow"
              onClick={handleBack}
              aria-label="Back to Students"
              title="Back to Students"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M19 12H5M5 12l7 7M5 12l7-7" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            <div className={`sp-avatar sp-avatar--${skillColor}`}>
              {student.profilePhoto ? (
                <img src={student.profilePhoto} alt={student.fullName} />
              ) : (
                <span>{getInitials(student.fullName)}</span>
              )}
            </div>
            <div className="sp-header-info">
              <h1 className="sp-student-name">{student.fullName}</h1>
              <div className="sp-header-meta">
                {student.batchId && (
                  <span className="text-small">{getBatchName(student.batchId)}</span>
                )}
                <span className={`badge badge-${skillColor === 'blue' ? 'info' : skillColor === 'orange' ? 'warning' : skillColor === 'green' ? 'success' : 'primary'}`}>
                  {student.skillLevel}
                </span>
                {student.baidNumber && (
                  <span className="badge badge-secondary" title="BAID Registered">
                    {student.baidNumber}
                  </span>
                )}
              </div>
            </div>
            <div className="sp-header-actions">
              {canEdit && (
                <button
                  className="sp-header-icon-btn"
                  onClick={() => setIsEditModalOpen(true)}
                  aria-label="Edit student"
                  title="Edit student"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 20h9" />
                    <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
                  </svg>
                </button>
              )}
              {canResetPassword && (
                <button
                  className="sp-header-icon-btn"
                  onClick={() => setIsResetPasswordModalOpen(true)}
                  aria-label="Reset student password"
                  title="Reset student password"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                  </svg>
                </button>
              )}
              {canResetPassword && student?.email && (
                <button
                  className="sp-header-icon-btn"
                  onClick={handleResendInvite}
                  disabled={isResendingInvite}
                  aria-label="Resend invite email"
                  title={isResendingInvite ? 'Sending invite...' : 'Resend invite email'}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                    <polyline points="22,6 12,13 2,6" />
                  </svg>
                </button>
              )}
              {canArchive && (
                <button
                  className="sp-header-icon-btn sp-header-icon-btn--danger"
                  onClick={() => setIsArchiveDialogOpen(true)}
                  aria-label="Archive student"
                  title="Archive student"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="21 8 21 21 3 21 3 8" />
                    <rect x="1" y="3" width="22" height="5" />
                    <line x1="10" y1="12" x2="14" y2="12" />
                  </svg>
                </button>
              )}
              <button className="btn btn-primary" onClick={() => navigate(`/curriculum/student/${student.id}`)}>
                Personalise Curriculum
              </button>
            </div>

            {activeEnrollment && (
              <div className="sp-header-enrollment">
                <div className="sp-header-enrollment-field">
                  <span className="sp-header-enrollment-label">Batch</span>
                  <span className="sp-header-enrollment-value">{activeEnrollment.templateName || '—'}</span>
                </div>
                <div className="sp-header-enrollment-field">
                  <span className="sp-header-enrollment-label">Curriculum</span>
                  <span className="sp-header-enrollment-value">{activeEnrollment.curriculumName || '—'}</span>
                </div>
                <div className="sp-header-enrollment-field">
                  <span className="sp-header-enrollment-label">Coach</span>
                  <span className="sp-header-enrollment-value">{activeEnrollment.coachName || '—'}</span>
                </div>
                <div className="sp-header-enrollment-field">
                  <span className="sp-header-enrollment-label">Start Date</span>
                  <span className="sp-header-enrollment-value">
                    {new Date(`${activeEnrollment.startDate}T00:00:00`).toLocaleDateString()}
                  </span>
                </div>
                {activeEnrollment.monthlyFee != null && (
                  <div className="sp-header-enrollment-field">
                    <span className="sp-header-enrollment-label">Monthly Fee</span>
                    <span className="sp-header-enrollment-value">₹{activeEnrollment.monthlyFee}</span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Tab Navigation */}
          <nav className="sp-tab-nav" role="tablist" aria-label="Student profile tabs">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                role="tab"
                aria-selected={validTab === tab.id}
                aria-controls={`tabpanel-${tab.id}`}
                className={`sp-tab${validTab === tab.id ? ' sp-tab--active' : ''}`}
                onClick={() => handleTabChange(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </nav>

          {/* Tab Content */}
          <div
            className="card sp-tab-content"
            role="tabpanel"
            id={`tabpanel-${validTab}`}
            aria-labelledby={`tab-${validTab}`}
          >
            <h2 className="text-h3" style={{ marginBottom: 'var(--space-lg)', marginTop: 0 }}>
              {TABS.find((tab) => tab.id === validTab)?.label}
            </h2>
            {validTab === 'profile' && <ProfileTabContent student={student} />}
            {validTab === 'schedule' && <ScheduleTabContent key={activeEnrollment?.id} student={student} />}
            {validTab === 'progress' && <ProgressTabContent student={student} />}
            {validTab === 'notes' && <NotesTabContent student={student} onNotesSaved={applyUpdate} />}
            {validTab === 'fees' && <FeesTabContent student={student} />}
            {validTab === 'attendance' && <AttendanceTabContent student={student} />}
            {validTab === 'skill-analytics' && <SkillAnalyticsTabContent student={student} />}
          </div>

        </div>
      </div>

      {/* Edit Student Modal */}
      {student && (
        <EditStudentModal
          isOpen={isEditModalOpen}
          student={student}
          onClose={() => setIsEditModalOpen(false)}
          onSuccess={handleEditSuccess}
        />
      )}

      {/* Archive Confirmation Dialog */}
      {student && (
        <ArchiveConfirmDialog
          isOpen={isArchiveDialogOpen}
          studentName={student.fullName}
          onConfirm={handleArchiveConfirm}
          onCancel={() => setIsArchiveDialogOpen(false)}
          isLoading={isArchiving}
        />
      )}

      {/* Reset Password Modal (HEAD_COACH only) */}
      {student && isResetPasswordModalOpen && (
        <ResetPasswordModal
          targetName={student.fullName}
          apiPath={`/students/${student.id}/reset-password`}
          sendEmailApiPath={`/students/${student.id}/send-reset-email`}
          onClose={() => setIsResetPasswordModalOpen(false)}
        />
      )}
    </DashboardLayout>
  );
};

/**
 * Profile Tab - displays comprehensive personal information form
 */
const ProfileTabContent: React.FC<{ student: Student }> = ({ student }) => (
  <>
    <PersonalInfoForm student={student} />
    <EnrollmentSection student={student} />
  </>
);

/**
 * Schedule Tab — training calendar for the student's current batch.
 * Batch assignment itself is managed via the enrollment flow (Profile tab), not here.
 */
const ScheduleTabContent: React.FC<{ student: Student }> = ({ student }) => {
  return (
    <StudentScheduleCalendar batchId={student.batchId || ''} skillLevel={student.skillLevel} studentId={student.id} />
  );
};

/**
 * Notes Tab - the coach's strengths, areas to improve and feedback.
 */
const NotesTabContent: React.FC<{
  student: Student;
  onNotesSaved: (changes: Partial<Student>) => void;
}> = ({ student, onNotesSaved }) => {
  const handleSaveTrainingNotes = async (updates: {
    strengths?: string[];
    weaknesses?: string[];
    coachFeedback?: string;
  }) => {
    await apiClient.patch(`/students/${student.id}`, updates);
    onNotesSaved(updates);
  };

  return (
    <div className="card-base">
      <TrainingTab student={student} onSave={handleSaveTrainingNotes} />
    </div>
  );
};

/**
 * Progress Tab - skill assessment input (scores).
 * All charts live in the Skill Analytics tab.
 */
const ProgressTabContent: React.FC<{ student: Student }> = ({ student }) => {
  const { role } = useAuth();
  const isCoach = role === 'HEAD_COACH' || role === 'ASSISTANT_COACH';
  const { assessments, loading, error, refetch } = useAssessments({ studentId: student.id });
  const [showForm, setShowForm] = useState(false);

  // The form must PATCH an assessment that already exists for the active
  // cycle rather than always POSTing a new one — currentAssessment is just
  // the most recently recorded assessment overall, which may be from a past
  // cycle, so it can't be used directly here.
  const activeCycleAssessment = assessments.find((a) => a.cycleKey === generateCycleKey());

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin"></div>
          <p className="text-sm text-[var(--text-secondary)]">Loading assessments...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center py-12">
        <p className="text-sm" style={{ color: 'var(--color-danger)' }}>{error}</p>
      </div>
    );
  }

  return (
    <div className="progress-tab-stack">
      {isCoach && !showForm && (
        <div className="progress-tab-action-corner">
          <button
            type="button"
            className="btn-create-fee"
            onClick={() => setShowForm(true)}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 5v14M5 12h14" />
            </svg>
            Record Assessment
          </button>
        </div>
      )}

      {/* Card 1: Skill Assessment form (only while recording) */}
      {showForm && isCoach && (
        <div className="card-base">
          <SkillAssessmentForm
            studentId={student.id}
            existingAssessment={activeCycleAssessment}
            onCancel={() => setShowForm(false)}
            onSave={() => {
              setShowForm(false);
              void refetch();
            }}
          />
        </div>
      )}

      {assessments.length === 0 && !showForm && (
        <p className="text-sm" style={{ color: 'var(--text-tertiary)' }}>
          No assessments recorded yet for {student.fullName}.
        </p>
      )}

      {isCoach && <StudentPractice studentId={student.id} />}

      {/* Coaches have these on their own Notes tab */}
      {!isCoach && (
        <div className="card-base">
          <TrainingTab student={student} />
        </div>
      )}
    </div>
  );
};

/**
 * Fees Tab - manage student fees, payments, and payment status
 */
const FeesTabContent: React.FC<{ student: Student }> = ({ student }) => (
  <StudentFeeTab student={student} />
);

/**
 * Attendance Tab - displays attendance history for the student
 * Uses useAttendanceRecords hook filtered by studentId
 * Requirements: 13.5
 */
const AttendanceTabContent: React.FC<{ student: Student }> = ({ student }) => {
  const { records, loading, error } = useAttendanceRecords({ studentId: student.id });

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 'var(--space-xl)' }}>
        <p style={{ fontSize: 'var(--font-sm)', color: 'var(--text-secondary)' }}>Loading attendance…</p>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 'var(--space-xl)' }}>
        <p style={{ fontSize: 'var(--font-sm)', color: 'var(--color-danger)' }}>{error}</p>
      </div>
    );
  }

  if (records.length === 0) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 'var(--space-xl)' }}>
        <p style={{ fontSize: 'var(--font-sm)', color: 'var(--text-secondary)' }}>
          No attendance records found for {student.fullName}.
        </p>
      </div>
    );
  }

  // Sort records by date descending (most recent first)
  const sortedRecords = [...records].sort(
    (a, b) => new Date(b.sessionDate).getTime() - new Date(a.sessionDate).getTime()
  );

  // Compute summary stats
  const totalSessions = records.length;
  const presentCount = records.filter((r: AttendanceRecord) => r.status === 'PRESENT').length;
  const lateCount = records.filter((r: AttendanceRecord) => r.status === 'LATE').length;
  const absentCount = records.filter((r: AttendanceRecord) => r.status === 'ABSENT').length;
  const attendancePercentage = totalSessions > 0
    ? ((presentCount + lateCount) / totalSessions * 100).toFixed(1)
    : '0.0';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-md)' }}>
      {/* Calendar heatmap — 6 months of attendance at a glance, tabular detail below */}
      <AttendanceCalendarGrid records={records} monthsToShow={6} />

      {/* Compact summary row — inline stats, not cards */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-lg)', flexWrap: 'wrap', padding: 'var(--space-sm) 0' }}>
        <span style={{ fontSize: 'var(--font-sm)', color: 'var(--text-secondary)' }}>
          Sessions: <strong style={{ color: 'var(--text-primary)' }}>{totalSessions}</strong>
        </span>
        <span style={{ fontSize: 'var(--font-sm)', color: 'var(--color-success)' }}>
          Present: <strong>{presentCount}</strong>
        </span>
        {lateCount > 0 && (
          <span style={{ fontSize: 'var(--font-sm)', color: 'var(--color-warning)' }}>
            Late: <strong>{lateCount}</strong>
          </span>
        )}
        <span style={{ fontSize: 'var(--font-sm)', color: 'var(--color-danger)' }}>
          Absent: <strong>{absentCount}</strong>
        </span>
        <span style={{
          fontSize: 'var(--font-sm)',
          fontWeight: 600,
          color: Number(attendancePercentage) >= 75 ? 'var(--color-success)' : 'var(--color-danger)',
        }}>
          Rate: {attendancePercentage}%
        </span>
      </div>

      {/* Records Table — primary focus */}
      <div style={{ border: '1px solid var(--border-default)', borderRadius: 'var(--radius-md)', overflow: 'hidden', backgroundColor: 'var(--surface-card)' }}>
        <table style={{ width: '100%', fontSize: 'var(--font-sm)', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--border-default)', backgroundColor: 'var(--surface-hover)' }}>
              <th style={{ padding: 'var(--space-sm) var(--space-md)', textAlign: 'left', fontSize: 'var(--font-xs)', fontWeight: 500, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Date</th>
              <th style={{ padding: 'var(--space-sm) var(--space-md)', textAlign: 'left', fontSize: 'var(--font-xs)', fontWeight: 500, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Status</th>
              <th style={{ padding: 'var(--space-sm) var(--space-md)', textAlign: 'left', fontSize: 'var(--font-xs)', fontWeight: 500, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Leave Type</th>
            </tr>
          </thead>
          <tbody>
            {sortedRecords.map((record: AttendanceRecord) => (
              <tr key={record.id} style={{ borderBottom: '1px solid var(--border-default)' }}>
                <td style={{ padding: 'var(--space-sm) var(--space-md)', color: 'var(--text-primary)' }}>
                  {new Date(record.sessionDate).toLocaleDateString('en-IN', {
                    weekday: 'short',
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                </td>
                <td style={{ padding: 'var(--space-sm) var(--space-md)' }}>
                  <span style={{
                    display: 'inline-flex',
                    padding: '2px var(--space-sm)',
                    borderRadius: 'var(--radius-sm)',
                    fontSize: 'var(--font-xs)',
                    fontWeight: 600,
                    backgroundColor: record.status === 'PRESENT'
                      ? 'var(--feedback-success-light)'
                      : record.status === 'LATE'
                        ? 'var(--feedback-warning-light)'
                        : 'var(--feedback-danger-light)',
                    color: record.status === 'PRESENT'
                      ? 'var(--color-success-text)'
                      : record.status === 'LATE'
                        ? 'var(--color-warning-text)'
                        : 'var(--color-danger-text)',
                  }}>
                    {record.status}
                  </span>
                </td>
                <td style={{ padding: 'var(--space-sm) var(--space-md)', color: 'var(--text-secondary)' }}>
                  {record.leaveType
                    ? record.leaveType.replace('_', ' ')
                    : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

/**
 * Skill Analytics Tab - all skill charts and graphs for this student: weekly
 * progression, radar/trend charts, assessment history, and category
 * weaknesses. The Progress tab is input-only; every visualization lives
 * here instead.
 */
const SkillAnalyticsTabContent: React.FC<{ student: Student }> = ({ student }) => {
  const { assessments, loading, error } = useAssessments({ studentId: student.id });

  const { currentScores, currentAssessment, previousAssessment } = deriveProgressState(assessments);
  const historicalAssessments = [...assessments].sort(
    (a, b) => new Date(a.recordedAt).getTime() - new Date(b.recordedAt).getTime()
  );

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 'var(--space-2xl) 0' }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 'var(--space-sm)' }}>
          <div
            className="animate-spin"
            style={{
              width: '32px',
              height: '32px',
              borderRadius: '50%',
              border: '4px solid var(--border-default)',
              borderTopColor: 'var(--color-primary)',
            }}
          />
          <p style={{ fontSize: 'var(--font-sm)', color: 'var(--text-secondary)' }}>Loading skill analytics…</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 'var(--space-xl)' }}>
        <p style={{ fontSize: 'var(--font-sm)', color: 'var(--color-danger)' }}>{error}</p>
      </div>
    );
  }

  return (
    <div className="progress-tab-stack">
      {assessments.length === 0 ? (
        <p className="text-sm" style={{ color: 'var(--text-tertiary)' }}>
          No assessments recorded yet for {student.fullName}.
        </p>
      ) : (
        <>
          {/* Weekly Progression — shows only if this student has weekly drill
              scores recorded; recording itself happens in the Progress tab,
              so this component owns its own card/heading and renders nothing
              when there's nothing here that isn't already covered there. */}
          <SkillProgressionTracker studentId={student.id} readOnly />

          {/* Progress Overview */}
          <div className="card-base">
            <p className="text-sm" style={{ color: 'var(--text-secondary)', marginBottom: 'var(--space-md)' }}>
              Skill progress for <strong>{student.fullName}</strong> — {student.skillLevel}
            </p>
            <SkillRadarChart scores={currentScores} />
            <TrendLineChart assessments={historicalAssessments} />
            <SkillHistory assessments={historicalAssessments} />
          </div>

          {/* Skill Assessment by Category */}
          <div className="card-base">
            <WeaknessTracker
              currentAssessment={currentAssessment}
              previousAssessment={previousAssessment}
            />
          </div>
        </>
      )}
    </div>
  );
};

export default StudentProfilePage;
