import React, { useState, useEffect, useCallback, useMemo } from 'react';
import DashboardLayout from '../components/DashboardLayout';
import { CurriculumDayGrid } from '../components/CurriculumDayGrid';
import { useCourses } from '../hooks/useCourses';
import type { Course } from '../hooks/useCourses';
import { ShareCourseDialog } from '../components/ShareCourseDialog';
import { useAuth } from '../contexts/AuthContext';
import type { CourseSchedule, Drill } from '../types';
import '../styles/pages.css';
import { AlertDialog } from '../components/AlertDialog';
import { askConfirm } from '../utils/askConfirm';

/**
 * CourseManagementPage
 *
 * Dedicated CRUD page for reusable curriculum course templates.
 * Master-detail layout: course list (left, grouped by Level) + the day-based
 * day-column editor (right), via CurriculumDayGrid.
 *
 * This page no longer reads or writes the old `weeks`/CourseWeek data — a
 * course's day-based `schedule` is the only thing the new editor touches.
 * Existing `weeks` data on older courses is left untouched in the database
 * (readable, just unused here) rather than migrated or deleted.
 */

const DEFAULT_SCHEDULE: CourseSchedule = { totalDays: 9, categories: [] };

const CourseManagementPage: React.FC = () => {
  // ─── State ─────────────────────────────────────────────────────────────────
  const [selectedCourseId, setSelectedCourseId] = useState<string>('');
  const [courseName, setCourseName] = useState<string>('');
  const [level, setLevel] = useState<string>('');
  const [schedule, setSchedule] = useState<CourseSchedule>(DEFAULT_SCHEDULE);
  const [isSharing, setIsSharing] = useState(false);
  const { user } = useAuth();
  const [access, setAccess] = useState<Course['access']>('owner');
  const [courseDrills, setCourseDrills] = useState<Record<string, Drill>>({});
  const [isDirty, setIsDirty] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [nameError, setNameError] = useState<string>('');
  const [apiError, setApiError] = useState<string>('');
  const [saveMessage, setSaveMessage] = useState<string>('');

  const {
    courses,
    loading,
    error,
    createCourse,
    updateCourse,
    deleteCourse,
    getCourseById,
  } = useCourses();

  // ─── Helpers ───────────────────────────────────────────────────────────────

  const resetEditor = useCallback(() => {
    setSelectedCourseId('');
    setCourseName('');
    setLevel('');
    setSchedule(DEFAULT_SCHEDULE);
    setAccess('owner');
    setCourseDrills({});
    setIsDirty(false);
    setNameError('');
    setApiError('');
    setSaveMessage('');
  }, []);

  const loadCourse = useCallback(async (courseId: string) => {
    if (!courseId) {
      resetEditor();
      return;
    }
    try {
      const course = await getCourseById(courseId);
      setSelectedCourseId(course.id);
      setCourseName(course.name);
      setLevel(course.level ?? '');
      setSchedule(course.schedule ?? DEFAULT_SCHEDULE);
      setAccess(course.access ?? 'owner');
      setCourseDrills(course.drills ?? {});
      setIsDirty(false);
      setNameError('');
      setApiError('');
      setSaveMessage('');
    } catch {
      setApiError('Failed to load course. Please try again.');
    }
  }, [getCourseById, resetEditor]);

  // Clear save message after timeout
  useEffect(() => {
    if (saveMessage) {
      const timer = setTimeout(() => setSaveMessage(''), 4000);
      return () => clearTimeout(timer);
    }
  }, [saveMessage]);

  // ─── Course List Selection ─────────────────────────────────────────────────

  const handleCourseSelect = async (courseId: string) => {
    if (courseId === selectedCourseId) return;
    if (isDirty && !await askConfirm('You have unsaved changes. Discard and switch course?')) return;
    void loadCourse(courseId);
  };

  const handleNewCourseClick = async () => {
    if (isDirty && !await askConfirm('You have unsaved changes. Discard and start a new course?')) return;
    resetEditor();
  };

  // ─── Level grouping + suggestions ──────────────────────────────────────────

  const groupedCourses = useMemo(() => {
    const groups = new Map<string, Course[]>();
    courses.forEach((c) => {
      const key = c.level?.trim() || 'Unspecified';
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(c);
    });
    const keys = Array.from(groups.keys()).sort((a, b) => {
      if (a === 'Unspecified') return 1;
      if (b === 'Unspecified') return -1;
      return a.localeCompare(b);
    });
    return keys.map((groupLevel) => ({ level: groupLevel, courses: groups.get(groupLevel)! }));
  }, [courses]);

  const levelSuggestions = useMemo(() => {
    const set = new Set<string>();
    courses.forEach((c) => { if (c.level) set.add(c.level); });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [courses]);

  // ─── Save / Delete ─────────────────────────────────────────────────────────

  const handleSave = async () => {
    // Validate
    const trimmedName = courseName.trim();
    if (!trimmedName) {
      setNameError('Course name is required');
      return;
    }
    setNameError('');

    setIsSaving(true);
    setApiError('');
    setSaveMessage('');

    const trimmedLevel = level.trim() || null;

    try {
      if (selectedCourseId) {
        // Update existing
        await updateCourse(selectedCourseId, { name: trimmedName, level: trimmedLevel, schedule });
        setSaveMessage('Course updated successfully.');
      } else {
        // Create new
        const created = await createCourse({ name: trimmedName, weeks: [], level: trimmedLevel, schedule });
        setSelectedCourseId(created.id);
        setSaveMessage('Course created successfully.');
      }
      setIsDirty(false);
    } catch (err: unknown) {
      // Handle 409 duplicate name
      if (err && typeof err === 'object' && 'response' in err) {
        const axiosErr = err as { response?: { status?: number; data?: { error?: string } } };
        if (axiosErr.response?.status === 409) {
          setApiError('A course with this name already exists. Please choose a different name.');
        } else {
          setApiError(axiosErr.response?.data?.error || 'Failed to save course. Please try again.');
        }
      } else {
        setApiError('Failed to save course. Please try again.');
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (courseId: string) => {
    if (!await askConfirm('Are you sure you want to delete this course? This action cannot be undone.')) return;

    try {
      await deleteCourse(courseId);
      if (courseId === selectedCourseId) resetEditor();
      setSaveMessage('Course deleted.');
    } catch {
      setApiError('Failed to delete course. Please try again.');
    }
  };

  // ─── Loading State ─────────────────────────────────────────────────────────

  if (loading && courses.length === 0) {
    return (
      <DashboardLayout>
        <div className="page-container">
          <div className="section-stack">
            <div className="page-header">
              <div>
                <h1 className="page-header-title">Curriculum</h1>
                <p className="page-header-subtitle">Loading courses...</p>
              </div>
            </div>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  // ─── Error State ───────────────────────────────────────────────────────────

  if (error && courses.length === 0) {
    return (
      <DashboardLayout>
        <div className="page-container">
          <div className="section-stack">
            <div className="page-header">
              <div>
                <h1 className="page-header-title">Curriculum</h1>
                <p className="page-header-subtitle">Create and manage reusable course templates</p>
              </div>
            </div>
            <div className="card">
              <div className="alert-base alert-warning">
                <span className="alert-title">Error</span>
                <span className="alert-message"> — {error}</span>
              </div>
            </div>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  // ─── Main Render ───────────────────────────────────────────────────────────

  return (
    <DashboardLayout>
      <div className="page-container">
        <div className="section-stack">

          {/* Page Header */}
          <div className="page-header">
            <div>
              <h1 className="page-header-title">Curriculum</h1>
              <p className="page-header-subtitle">Create and manage reusable course templates</p>
            </div>
          </div>

          {/* API Error / Save Message */}
          <AlertDialog message={apiError} onClose={() => setApiError('')} />
          <AlertDialog message={saveMessage} tone="success" onClose={() => setSaveMessage('')} />

          {/* Main: Course List | Editor */}
          <div className="curriculum-layout">
            {/* Left column: course list, grouped by level */}
            <div className="curriculum-library">
              <div className="course-list-panel">
                <div className="course-list-panel__header">
                  <span className="course-list-panel__title">Courses ({courses.length})</span>
                  <button
                    onClick={handleNewCourseClick}
                    className="btn-create-fee"
                    aria-label="New course"
                    title="New course"
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 5v14M5 12h14" /></svg>
                    New
                  </button>
                </div>

                <div className="course-list-panel__items">
                  {courses.length === 0 && (
                    <p className="text-small course-list-panel__empty">No courses yet — create your first one.</p>
                  )}
                  {groupedCourses.map((group) => (
                    <div key={group.level}>
                      <div className="course-list-panel__level-header">{group.level}</div>
                      {group.courses.map((course: Course) => (
                        <div
                          key={course.id}
                          className={`course-list-card${selectedCourseId === course.id ? ' course-list-card--active' : ''}`}
                          onClick={() => handleCourseSelect(course.id)}
                          role="button"
                          tabIndex={0}
                        >
                          <div className="course-list-card__main">
                            <span className="course-list-card__name">
                              {course.name}
                              {course.access && course.access !== 'owner' && (
                                <span className="text-small"> · {course.ownerName} ({course.access === 'edit' ? 'can edit' : 'view only'})</span>
                              )}
                            </span>
                            <span className="badge badge-secondary course-list-card__weeks">
                              {course.schedule?.totalDays ?? 0} days
                            </span>
                          </div>
                          {(course.access ?? 'owner') === 'owner' && (
                            <button
                              onClick={(e) => { e.stopPropagation(); void handleDelete(course.id); }}
                              className="course-list-card__delete"
                              aria-label={`Delete ${course.name}`}
                              title="Delete course"
                            >
                              ✕
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Course Editor */}
            <div className="curriculum-editor">
              <div className="card course-editor-header" style={{ marginBottom: 'var(--space-md)', flexWrap: 'wrap' }}>
                <div className="form-group-stack" style={{ flex: 1, minWidth: '200px' }}>
                  <label htmlFor="course-name" className="form-label">Course Title</label>
                  <input
                    id="course-name"
                    type="text"
                    value={courseName}
                    onChange={(e) => { setCourseName(e.target.value); setNameError(''); setIsDirty(true); }}
                    placeholder="e.g., Beginner 12-Week Program"
                    className="input course-editor-header__name-input"
                    maxLength={200}
                  />
                  {nameError && (
                    <span className="text-small" style={{ color: 'var(--color-danger)' }}>{nameError}</span>
                  )}
                </div>

                <div className="form-group-stack" style={{ width: '180px' }}>
                  <label htmlFor="course-level" className="form-label">Level</label>
                  <input
                    id="course-level"
                    type="text"
                    list="course-level-options"
                    value={level}
                    onChange={(e) => { setLevel(e.target.value); setIsDirty(true); }}
                    placeholder="Beginner, Intermediate…"
                    className="input"
                    maxLength={100}
                  />
                  <datalist id="course-level-options">
                    {levelSuggestions.map((l) => <option key={l} value={l} />)}
                  </datalist>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-sm)' }}>
                  {isDirty && (
                    <span className="course-editor-header__dirty">
                      <span className="course-editor-header__dirty-dot" />
                      Unsaved
                    </span>
                  )}
                  {selectedCourseId && access === 'owner' && (
                    <button
                      type="button"
                      onClick={() => setIsSharing(true)}
                      className="btn btn-secondary"
                      style={{ width: 'auto', whiteSpace: 'nowrap' }}
                    >
                      Share
                    </button>
                  )}
                  <button
                    onClick={handleSave}
                    disabled={isSaving || !courseName.trim() || access === 'view'}
                    className="btn btn-primary"
                    style={{ width: 'auto', whiteSpace: 'nowrap' }}
                  >
                    {isSaving ? 'Saving...' : 'Save'}
                  </button>
                </div>
              </div>

              {isSharing && selectedCourseId && (
                <ShareCourseDialog
                  courseId={selectedCourseId}
                  courseName={courses.find((c) => c.id === selectedCourseId)?.name ?? courseName}
                  ownerName={user?.name ?? 'You'}
                  onClose={() => setIsSharing(false)}
                />
              )}

              <CurriculumDayGrid
                disabled={access === 'view'}
                courseDrills={courseDrills}
                schedule={schedule}
                onScheduleChange={(next) => { setSchedule(next); setIsDirty(true); }}
              />
            </div>
          </div>

        </div>
      </div>
    </DashboardLayout>
  );
};

export default CourseManagementPage;
