import React, { useCallback, useMemo } from 'react';
import type { Student } from '../types';
import { EnrollStudentModal, type EnrollStudentFormData } from './EnrollStudentModal';
import { useStudentEnrollments, notifyEnrollmentsChanged } from '../hooks/useStudentEnrollments';
import { useCoaches } from '../hooks/useCoaches';
import { getChangedFields } from '../utils/studentProfileUtils';
import apiClient from '../utils/apiClient';

/**
 * EditStudentModal Component
 * Reuses EnrollStudentModal (the same tabbed form used to enroll a new student) in edit mode,
 * pre-filled from the student's personal info and active enrollment — so personal details and
 * enrollment (batch timing, curriculum, coach, start date, fee) are edited in one place instead
 * of two separate flows.
 */

export interface EditStudentModalProps {
  isOpen: boolean;
  student: Student;
  onClose: () => void;
  onSuccess: () => void;
}

export const EditStudentModal: React.FC<EditStudentModalProps> = ({
  isOpen,
  student,
  onClose,
  onSuccess,
}) => {
  const { coaches } = useCoaches();
  const { activeEnrollment } = useStudentEnrollments(student.id);

  const initialData: Partial<EnrollStudentFormData> = useMemo(() => ({
    fullName: student.fullName,
    dateOfBirth: student.dateOfBirth,
    gender: student.gender,
    contactPhone: student.contactPhone,
    email: student.email || '',
    guardianName: student.guardianName || '',
    guardianPhone: student.guardianPhone || '',
    baidNumber: student.baidNumber || '',
    skillLevel: student.skillLevel,
    assignedCoachId: activeEnrollment?.coachId || student.assignedCoachId || '',
    batchTimeTemplateId: activeEnrollment?.batchTimeTemplateId || '',
    // No active enrollment yet ("Set up enrollment" case) — default to today, matching
    // EnrollStudentModal's own create-mode default, so the field's displayed value and its
    // underlying state agree (an empty string here would look like today but fail validation).
    startDate: activeEnrollment?.startDate || new Date().toISOString().slice(0, 10),
    monthlyFee: activeEnrollment?.monthlyFee ?? undefined,
    height: student.height ?? undefined,
    weight: student.weight ?? undefined,
    bloodGroup: student.bloodGroup || '',
    medicalConditions: student.medicalConditions || '',
    emergencyContact: student.emergencyContact || '',
    profilePhoto: student.profilePhoto || '',
    coachFeedback: student.coachFeedback || '',
    strengths: (student.strengths || []).join(', '),
    weaknesses: (student.weaknesses || []).join(', '),
  }), [student, activeEnrollment]);

  const handleSubmit = useCallback(async (data: EnrollStudentFormData) => {
    const updatedFields: Partial<Student> = {
      fullName: data.fullName,
      dateOfBirth: data.dateOfBirth,
      gender: data.gender,
      contactPhone: data.contactPhone,
      email: data.email || undefined,
      guardianName: data.guardianName || undefined,
      guardianPhone: data.guardianPhone || undefined,
      baidNumber: data.baidNumber || undefined,
      skillLevel: data.skillLevel,
      height: data.height,
      weight: data.weight,
      bloodGroup: data.bloodGroup || undefined,
      medicalConditions: data.medicalConditions || undefined,
      emergencyContact: data.emergencyContact || undefined,
      profilePhoto: data.profilePhoto || undefined,
      coachFeedback: data.coachFeedback || undefined,
      strengths: (data.strengths || '').split(',').map((s) => s.trim()).filter(Boolean),
      weaknesses: (data.weaknesses || '').split(',').map((s) => s.trim()).filter(Boolean),
    };
    const changedFields = getChangedFields(student, updatedFields);

    // Enrollment tab changed from the current active enrollment? Saving a new enrollment ends
    // the old one and starts a fresh one (same semantics as EnrollmentSection's "Change
    // enrollment"), so only do it when something in that tab actually moved.
    const enrollmentChanged =
      (data.batchTimeTemplateId || '') !== (activeEnrollment?.batchTimeTemplateId || '') ||
      (data.assignedCoachId || '') !== (activeEnrollment?.coachId || '') ||
      (data.startDate || '') !== (activeEnrollment?.startDate || '') ||
      (data.monthlyFee ?? null) !== (activeEnrollment?.monthlyFee ?? null);

    // Let EnrollStudentModal's own submit handler catch and display any failure — it already
    // classifies API errors into a field-level or general message (errors.submit), so tracking
    // a second error state here would just show the same message in a duplicate banner.
    if (Object.keys(changedFields).length > 0) {
      await apiClient.patch(`/students/${student.id}`, changedFields);
    }

    if (data.startDate && enrollmentChanged) {
      await apiClient.post(`/students/${student.id}/enrollments`, {
        batchTimeTemplateId: data.batchTimeTemplateId || null,
        // The line-up saves its own changes, so an enrolled student keeps their course
        curriculumId: (activeEnrollment ? activeEnrollment.curriculumId : data.courseIds?.[0]) || null,
        coachId: data.assignedCoachId || null,
        startDate: data.startDate,
        monthlyFee: data.monthlyFee ?? null,
      });
      const later = activeEnrollment ? [] : (data.courseIds ?? []).slice(1);
      if (later.length) await apiClient.put(`/practice/students/${student.id}/queue`, { courseIds: later });
      notifyEnrollmentsChanged();
    }

    onSuccess();
  }, [student, activeEnrollment, onSuccess]);

  return (
    <EnrollStudentModal
      isOpen={isOpen}
      mode="edit"
      initialData={initialData}
      studentId={activeEnrollment ? student.id : undefined}
      onClose={onClose}
      onSubmit={handleSubmit}
      coaches={coaches}
    />
  );
};

export default EditStudentModal;
