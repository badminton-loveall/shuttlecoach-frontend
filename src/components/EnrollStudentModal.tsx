import React, { useState, useEffect } from 'react';
import type { Gender, SkillLevel } from '../types';
import { StudentCourses } from './StudentCourses';
import { NewCourseLineUp } from './NewCourseLineUp';
import apiClient from '../utils/apiClient';
import './EnrollStudentModal.css';

interface EnrollStudentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (studentData: EnrollStudentFormData) => void | Promise<void>;
  coaches: Array<{ id: string; name: string }>;
  error?: string | null;
  /** 'edit' pre-fills from initialData, and swaps the title/button copy accordingly. */
  mode?: 'create' | 'edit';
  initialData?: Partial<EnrollStudentFormData>;
  /** An enrolled student, whose courses are then edited in place. */
  studentId?: string;
}

export interface EnrollStudentFormData {
  fullName: string;
  dateOfBirth: Date;
  gender: Gender;
  contactPhone: string;
  email: string;
  guardianName?: string;
  guardianPhone?: string;
  baidNumber?: string;
  skillLevel: SkillLevel;
  assignedCoachId: string;
  monthlyFee?: number;
  batchTimeTemplateId?: string;
  /** Courses in the order they are taken, for a new enrollment. */
  courseIds?: string[];
  startDate?: string;
  height?: number;
  weight?: number;
  bloodGroup?: string;
  medicalConditions?: string;
  emergencyContact?: string;
  profilePhoto?: string;
  coachFeedback?: string;
  /** Comma-separated in the UI; callers split into a string[] for the API. */
  strengths?: string;
  /** Comma-separated in the UI; callers split into a string[] for the API. */
  weaknesses?: string;
}

const todayIso = (): string => new Date().toISOString().slice(0, 10);

const emptyFormData = (): EnrollStudentFormData => ({
  fullName: '',
  dateOfBirth: new Date(),
  gender: 'Male',
  contactPhone: '',
  email: '',
  guardianName: '',
  guardianPhone: '',
  baidNumber: '',
  skillLevel: 'Beginner',
  assignedCoachId: '',
  batchTimeTemplateId: '',
  courseIds: [],
  startDate: todayIso(),
  height: undefined,
  weight: undefined,
  bloodGroup: '',
  medicalConditions: '',
  emergencyContact: '',
  profilePhoto: '',
  coachFeedback: '',
  strengths: '',
  weaknesses: '',
});

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

export const EnrollStudentModal: React.FC<EnrollStudentModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  coaches,
  error,
  mode = 'create',
  initialData,
  studentId,
}) => {
  const [formData, setFormData] = useState<EnrollStudentFormData>({
    ...emptyFormData(),
    ...initialData,
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeSection, setActiveSection] = useState<'student' | 'training' | 'health'>('student');

  // Re-fill from initialData every time the modal transitions closed -> open, so a stale edit
  // from a previous open (or the create-mode defaults) never leaks into the next one. Adjusting
  // state during render (React's supported pattern for "reset on prop change") rather than in an
  // effect, since the parent keeps this component mounted the whole time and just toggles isOpen.
  const [wasOpen, setWasOpen] = useState(isOpen);
  if (isOpen !== wasOpen) {
    setWasOpen(isOpen);
    if (isOpen) {
      setFormData({ ...emptyFormData(), ...initialData });
      setErrors({});
      setActiveSection('student');
    }
  }

  const [templates, setTemplates] = useState<Array<{ id: string; name: string }>>([]);
  useEffect(() => {
    apiClient
      .get('/batch-time-templates')
      .then((r) => {
        const data = r.data;
        setTemplates(Array.isArray(data) ? data : data.templates || []);
      })
      .catch(() => setTemplates([]));
  }, []);

  // Calculate age from date of birth
  const calculateAge = (dob: Date): number => {
    const today = new Date();
    let age = today.getFullYear() - dob.getFullYear();
    const monthDiff = today.getMonth() - dob.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())) {
      age--;
    }
    return age;
  };

  // Validate form
  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!formData.fullName.trim()) {
      newErrors.fullName = 'Full name is required';
    }

    if (!formData.dateOfBirth) {
      newErrors.dateOfBirth = 'Date of birth is required';
    } else {
      const age = calculateAge(formData.dateOfBirth);
      if (age < 5) {
        newErrors.dateOfBirth = 'Student must be at least 5 years old';
      }
      if (age > 100) {
        newErrors.dateOfBirth = 'Please enter a valid date of birth';
      }
    }

    if (!formData.contactPhone.trim()) {
      newErrors.contactPhone = 'Contact phone is required';
    } else if (!/^\d{10}$/.test(formData.contactPhone.replace(/\D/g, ''))) {
      newErrors.contactPhone = 'Phone number must be 10 digits';
    }

    if (!formData.email || !formData.email.trim()) {
      newErrors.email = 'Email is required to create the student\'s login account';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = 'Please enter a valid email address';
    }

    // Guardian fields required only if student is under 18
    const age = calculateAge(formData.dateOfBirth);
    if (age < 18) {
      if (!formData.guardianName || !formData.guardianName.trim()) {
        newErrors.guardianName = 'Guardian name is required for students under 18';
      }

      if (!formData.guardianPhone || !formData.guardianPhone.trim()) {
        newErrors.guardianPhone = 'Guardian phone is required for students under 18';
      } else if (!/^\d{10}$/.test(formData.guardianPhone.replace(/\D/g, ''))) {
        newErrors.guardianPhone = 'Guardian phone must be 10 digits';
      }
    } else {
      // For adults, validate phone format only if provided
      if (formData.guardianPhone && formData.guardianPhone.trim() && !/^\d{10}$/.test(formData.guardianPhone.replace(/\D/g, ''))) {
        newErrors.guardianPhone = 'Guardian phone must be 10 digits';
      }
    }

    if (!formData.startDate) {
      newErrors.startDate = 'Start date is required';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Handle form submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    setIsSubmitting(true);

    try {
      await onSubmit(formData);

      // Reset form only on success
      setFormData(emptyFormData());
      setErrors({});
    } catch (error: unknown) {
      // Parse field-level validation errors from API response
      const apiError = error as { response?: { data?: { details?: Array<{ field: string; message: string }>, error?: string } } };
      const details = apiError?.response?.data?.details;
      if (details && Array.isArray(details)) {
        const fieldErrors: Record<string, string> = {};
        for (const detail of details) {
          fieldErrors[detail.field] = detail.message;
        }
        setErrors(fieldErrors);

        // Navigate to the tab containing the first error
        const errorFields = details.map(d => d.field);
        const training = ['batchTimeTemplateId', 'assignedCoachId', 'skillLevel', 'startDate', 'monthlyFee'];
        const student = ['fullName', 'dateOfBirth', 'gender', 'contactPhone', 'email', 'guardianName', 'guardianPhone'];
        if (errorFields.some((f) => student.includes(f))) {
          setActiveSection('student');
        } else if (errorFields.some((f) => training.includes(f))) {
          setActiveSection('training');
        }
      } else {
        const message = apiError?.response?.data?.error
          || (mode === 'edit' ? 'Failed to save changes. Please try again.' : 'Failed to enroll student. Please try again.');
        setErrors({ submit: message });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle close
  const handleClose = () => {
    setFormData(emptyFormData());
    setErrors({});
    setActiveSection('student');
    onClose();
  };

  if (!isOpen) return null;

  const sections = [
    {
      id: 'student' as const,
      label: 'Student Details',
      hasError: !!(errors.fullName || errors.dateOfBirth || errors.contactPhone || errors.email || errors.guardianName || errors.guardianPhone),
    },
    { id: 'training' as const, label: 'Training & Fees', hasError: !!errors.startDate },
    { id: 'health' as const, label: 'Health & Notes', hasError: false },
  ];

  return (
    <div className="modal-overlay">
      <div className="modal-content modal-content--large modal-content--wide">
        {/* Modal Header */}
        <div className="modal-header">
          <div>
            <h2 className="modal-title">{mode === 'edit' ? 'Edit Student' : 'Enroll New Student'}</h2>
            <p className="modal-subtitle">
              {mode === 'edit'
                ? `Update ${formData.fullName || 'this student'}'s details and training`
                : 'Add a new student to the academy and assign them to a coach'}
            </p>
          </div>
          <button
            type="button"
            className="modal-close-btn"
            onClick={handleClose}
            disabled={isSubmitting}
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-form">
          {/* External API error (from parent) */}
          {error && (
            <div className="form-error-banner">{error}</div>
          )}
          {/* General form submission error */}
          {errors.submit && (
            <div className="form-error-banner">{errors.submit}</div>
          )}

          {/* Tabs across the top, fields in three columns below */}
          <div className="enroll-tabbed-body">
            <nav className="enroll-section-nav">
              {sections.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setActiveSection(s.id)}
                  className={`enroll-nav-item${activeSection === s.id ? ' enroll-nav-item--active' : ''}`}
                >
                  <span className="enroll-nav-label">{s.label}</span>
                  {s.hasError && <span className="enroll-nav-error-dot" aria-label="has errors" />}
                </button>
              ))}
            </nav>

            <div className="enroll-section-content">
              {activeSection === 'student' && (
                <>
                  <div className="enroll-columns">
                  <section className="enroll-column">
                    <h3 className="enroll-column__title">Personal</h3>
                    <div className="form-group">
                      <label htmlFor="fullName" className="form-label">Full Name *</label>
                      <input
                        id="fullName"
                        type="text"
                        value={formData.fullName}
                        onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                        className={`form-input ${errors.fullName ? 'form-input-error' : ''}`}
                        placeholder="John Doe"
                        disabled={isSubmitting}
                      />
                      {errors.fullName && <span className="form-error-text">{errors.fullName}</span>}
                    </div>
                    <div className="form-group">
                      <label htmlFor="dateOfBirth" className="form-label">Date of Birth *</label>
                      <input
                        id="dateOfBirth"
                        type="date"
                        value={formData.dateOfBirth instanceof Date && !isNaN(formData.dateOfBirth.getTime())
                          ? formData.dateOfBirth.toISOString().split('T')[0]
                          : ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val) {
                            const parsed = new Date(val);
                            if (!isNaN(parsed.getTime())) {
                              setFormData({ ...formData, dateOfBirth: parsed });
                            }
                          }
                        }}
                        className={`form-input ${errors.dateOfBirth ? 'form-input-error' : ''}`}
                        disabled={isSubmitting}
                      />
                      {errors.dateOfBirth && <span className="form-error-text">{errors.dateOfBirth}</span>}
                    </div>
                    <div className="form-group">
                      <label htmlFor="gender" className="form-label">Gender *</label>
                      <select
                        id="gender"
                        value={formData.gender}
                        onChange={(e) => setFormData({ ...formData, gender: e.target.value as Gender })}
                        className="form-input"
                        disabled={isSubmitting}
                      >
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>
                    <div className="form-group">
                      <label htmlFor="baidNumber" className="form-label">BAID Number <span className="form-optional">(optional)</span></label>
                      <input
                        id="baidNumber"
                        type="text"
                        value={formData.baidNumber || ''}
                        onChange={(e) => setFormData({ ...formData, baidNumber: e.target.value })}
                        className="form-input"
                        placeholder="BAD-XXXXXX"
                        disabled={isSubmitting}
                      />
                    </div>
                  </section>
                  <section className="enroll-column">
                    <h3 className="enroll-column__title">Contact</h3>
                    <div className="form-group">
                      <label htmlFor="contactPhone" className="form-label">Student Phone *</label>
                      <input
                        id="contactPhone"
                        type="tel"
                        value={formData.contactPhone}
                        onChange={(e) => setFormData({ ...formData, contactPhone: e.target.value })}
                        className={`form-input ${errors.contactPhone ? 'form-input-error' : ''}`}
                        placeholder="9876543210"
                        disabled={isSubmitting}
                      />
                      {errors.contactPhone && <span className="form-error-text">{errors.contactPhone}</span>}
                    </div>
                    <div className="form-group">
                      <label htmlFor="email" className="form-label">Email *</label>
                      <input
                        id="email"
                        type="email"
                        value={formData.email || ''}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        className={`form-input ${errors.email ? 'form-input-error' : ''}`}
                        placeholder="john@example.com"
                        disabled={isSubmitting}
                        required
                      />
                      {errors.email && <span className="form-error-text">{errors.email}</span>}
                    </div>
                  </section>
                  <section className="enroll-column">
                    <h3 className="enroll-column__title">Guardian</h3>
                    <div className="form-group">
                      <label htmlFor="guardianName" className="form-label">
                        Guardian Name {calculateAge(formData.dateOfBirth) < 18 ? '*' : <span className="form-optional">(optional)</span>}
                      </label>
                      <input
                        id="guardianName"
                        type="text"
                        value={formData.guardianName}
                        onChange={(e) => setFormData({ ...formData, guardianName: e.target.value })}
                        className={`form-input ${errors.guardianName ? 'form-input-error' : ''}`}
                        placeholder="Jane Doe"
                        disabled={isSubmitting}
                      />
                      {errors.guardianName && <span className="form-error-text">{errors.guardianName}</span>}
                    </div>
                    <div className="form-group">
                      <label htmlFor="guardianPhone" className="form-label">
                        Guardian Phone {calculateAge(formData.dateOfBirth) < 18 ? '*' : <span className="form-optional">(optional)</span>}
                      </label>
                      <input
                        id="guardianPhone"
                        type="tel"
                        value={formData.guardianPhone}
                        onChange={(e) => setFormData({ ...formData, guardianPhone: e.target.value })}
                        className={`form-input ${errors.guardianPhone ? 'form-input-error' : ''}`}
                        placeholder="9876543210"
                        disabled={isSubmitting}
                      />
                      {errors.guardianPhone && <span className="form-error-text">{errors.guardianPhone}</span>}
                    </div>
                  </section>
                  </div>
                </>
              )}

              {activeSection === 'training' && (
                <>
                  <div className="enroll-columns">
                  <section className="enroll-column">
                    <h3 className="enroll-column__title">Batch</h3>
                    <div className="form-group">
                      <label htmlFor="batchTimeTemplateId" className="form-label">Batch <span className="form-optional">(optional)</span></label>
                      <select
                        id="batchTimeTemplateId"
                        value={formData.batchTimeTemplateId || ''}
                        onChange={(e) => setFormData({ ...formData, batchTimeTemplateId: e.target.value })}
                        className="form-input"
                        disabled={isSubmitting}
                      >
                        <option value="">No timing template</option>
                        {templates.map((t) => (
                          <option key={t.id} value={t.id}>{t.name}</option>
                        ))}
                      </select>
                    </div>
                    <div className="form-group">
                      <label htmlFor="assignedCoachId" className="form-label">Coach <span className="form-optional">(optional)</span></label>
                      <select
                        id="assignedCoachId"
                        value={formData.assignedCoachId}
                        onChange={(e) => setFormData({ ...formData, assignedCoachId: e.target.value })}
                        className="form-input"
                        disabled={isSubmitting}
                      >
                        <option value="">No coach</option>
                        {coaches.map((c) => (
                          <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                      </select>
                    </div>
                  </section>
                  <section className="enroll-column">
                    <h3 className="enroll-column__title">Level</h3>
                    <div className="form-group">
                      <label htmlFor="skillLevel" className="form-label">Skill Level</label>
                      <select
                        id="skillLevel"
                        value={formData.skillLevel}
                        onChange={(e) => setFormData({ ...formData, skillLevel: e.target.value as SkillLevel })}
                        className="form-input"
                        disabled={isSubmitting}
                      >
                        <option value="Beginner">Beginner</option>
                        <option value="Intermediate">Intermediate</option>
                        <option value="Advanced">Advanced</option>
                        <option value="Professional">Professional</option>
                      </select>
                    </div>
                    <div className="form-group">
                      <label htmlFor="startDate" className="form-label">Joining Date *</label>
                      <input
                        id="startDate"
                        type="date"
                        value={formData.startDate || todayIso()}
                        onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                        className={`form-input ${errors.startDate ? 'form-input-error' : ''}`}
                        disabled={isSubmitting}
                      />
                      {errors.startDate && <span className="form-error-text">{errors.startDate}</span>}
                    </div>
                  </section>
                  <section className="enroll-column">
                    <h3 className="enroll-column__title">Fees</h3>
                    <div className="form-group">
                      <label htmlFor="monthlyFee" className="form-label">Monthly Fee (₹)</label>
                      <input
                        id="monthlyFee"
                        type="number"
                        min="0"
                        value={formData.monthlyFee || ''}
                        onChange={(e) => setFormData({ ...formData, monthlyFee: e.target.value ? Number(e.target.value) : undefined })}
                        className="form-input"
                        placeholder="e.g. 3000"
                        disabled={isSubmitting}
                      />
                    </div>
                  </section>
                  </div>

                  {studentId ? (
                    // Their real courses; changes here save straight away
                    <StudentCourses studentId={studentId} />
                  ) : (
                    <div className="form-group">
                      <span className="form-label">Courses <span className="form-optional">(optional)</span></span>
                      <p className="text-small">Drag a course onto the days, or press +. With none, the batch's courses are used.</p>
                      <NewCourseLineUp
                        courseIds={formData.courseIds ?? []}
                        onChange={(courseIds) => setFormData({ ...formData, courseIds })}
                      />
                    </div>
                  )}
                </>
              )}

              {activeSection === 'health' && (
                <>
                  <div className="enroll-columns">
                  <section className="enroll-column">
                    <h3 className="enroll-column__title">Body</h3>
                    <div className="form-group">
                      <label htmlFor="height" className="form-label">Height (cm) <span className="form-optional">(optional)</span></label>
                      <input
                        id="height"
                        type="number"
                        min="0"
                        step="0.1"
                        value={formData.height ?? ''}
                        onChange={(e) => setFormData({ ...formData, height: e.target.value ? Number(e.target.value) : undefined })}
                        className="form-input"
                        placeholder="e.g. 150"
                        disabled={isSubmitting}
                      />
                    </div>
                    <div className="form-group">
                      <label htmlFor="weight" className="form-label">Weight (kg) <span className="form-optional">(optional)</span></label>
                      <input
                        id="weight"
                        type="number"
                        min="0"
                        step="0.1"
                        value={formData.weight ?? ''}
                        onChange={(e) => setFormData({ ...formData, weight: e.target.value ? Number(e.target.value) : undefined })}
                        className="form-input"
                        placeholder="e.g. 45"
                        disabled={isSubmitting}
                      />
                    </div>
                    <div className="form-group">
                      <label htmlFor="bloodGroup" className="form-label">Blood Group <span className="form-optional">(optional)</span></label>
                      <select
                        id="bloodGroup"
                        value={formData.bloodGroup || ''}
                        onChange={(e) => setFormData({ ...formData, bloodGroup: e.target.value })}
                        className="form-input"
                        disabled={isSubmitting}
                      >
                        <option value="">Not specified</option>
                        {BLOOD_GROUPS.map((bg) => (
                          <option key={bg} value={bg}>{bg}</option>
                        ))}
                      </select>
                    </div>
                  </section>
                  <section className="enroll-column">
                    <h3 className="enroll-column__title">Safety</h3>
                    <div className="form-group">
                      <label htmlFor="emergencyContact" className="form-label">Emergency Contact <span className="form-optional">(optional)</span></label>
                      <input
                        id="emergencyContact"
                        type="text"
                        value={formData.emergencyContact || ''}
                        onChange={(e) => setFormData({ ...formData, emergencyContact: e.target.value })}
                        className="form-input"
                        placeholder="Name and phone number"
                        disabled={isSubmitting}
                      />
                    </div>
                    <div className="form-group">
                      <label htmlFor="medicalConditions" className="form-label">Medical Conditions <span className="form-optional">(optional)</span></label>
                      <textarea
                        id="medicalConditions"
                        value={formData.medicalConditions || ''}
                        onChange={(e) => setFormData({ ...formData, medicalConditions: e.target.value })}
                        className="form-input"
                        rows={2}
                        placeholder="Allergies, injuries, or other conditions coaches should know about"
                        disabled={isSubmitting}
                      />
                    </div>
                    <div className="form-group">
                      <label htmlFor="profilePhoto" className="form-label">Profile Photo URL <span className="form-optional">(optional)</span></label>
                      <input
                        id="profilePhoto"
                        type="text"
                        value={formData.profilePhoto || ''}
                        onChange={(e) => setFormData({ ...formData, profilePhoto: e.target.value })}
                        className="form-input"
                        placeholder="https://..."
                        disabled={isSubmitting}
                      />
                    </div>
                  </section>
                  <section className="enroll-column">
                    <h3 className="enroll-column__title">Coach notes</h3>
                    <div className="form-group">
                      <label htmlFor="strengths" className="form-label">Strengths <span className="form-optional">(optional, comma-separated)</span></label>
                      <input
                        id="strengths"
                        type="text"
                        value={formData.strengths || ''}
                        onChange={(e) => setFormData({ ...formData, strengths: e.target.value })}
                        className="form-input"
                        placeholder="e.g. Footwork, Smash"
                        disabled={isSubmitting}
                      />
                    </div>
                    <div className="form-group">
                      <label htmlFor="weaknesses" className="form-label">Areas to Improve <span className="form-optional">(optional, comma-separated)</span></label>
                      <input
                        id="weaknesses"
                        type="text"
                        value={formData.weaknesses || ''}
                        onChange={(e) => setFormData({ ...formData, weaknesses: e.target.value })}
                        className="form-input"
                        placeholder="e.g. Net play, Backhand"
                        disabled={isSubmitting}
                      />
                    </div>
                    <div className="form-group">
                      <label htmlFor="coachFeedback" className="form-label">Coach Feedback <span className="form-optional">(optional)</span></label>
                      <textarea
                        id="coachFeedback"
                        value={formData.coachFeedback || ''}
                        onChange={(e) => setFormData({ ...formData, coachFeedback: e.target.value })}
                        className="form-input"
                        rows={3}
                        placeholder="General notes on this student's progress"
                        disabled={isSubmitting}
                      />
                    </div>
                  </section>
                  </div>
                </>
              )}

            </div>
          </div>

          {/* Form Actions */}
          <div className="form-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleClose}
              disabled={isSubmitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={isSubmitting}
            >
              {mode === 'edit'
                ? (isSubmitting ? 'Saving...' : 'Save Changes')
                : (isSubmitting ? 'Enrolling...' : 'Enroll Student')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default EnrollStudentModal;
