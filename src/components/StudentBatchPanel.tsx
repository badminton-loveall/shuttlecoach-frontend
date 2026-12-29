import React, { useState } from 'react';
import { LeaveRequestForm } from './LeaveRequestForm';
import { Modal } from './Modal';
import type { Student } from '../types';

/** The student's batch and coach, with the leave request action. */
export const StudentBatchPanel: React.FC<{ student: Student }> = ({ student }) => {
  const [showLeaveForm, setShowLeaveForm] = useState(false);

  return (
    <div className="card flex flex-wrap items-center justify-between" style={{ gap: 'var(--space-md)', marginBottom: 'var(--space-lg)' }}>
      <div>
        <p style={{ margin: 0, fontWeight: 'var(--weight-semibold)', color: 'var(--text-primary)' }}>
          {student.batchName || 'No batch assigned'}
        </p>
        <p className="text-sm" style={{ margin: 0, color: 'var(--text-secondary)' }}>
          Coach: {student.assignedCoachName || 'Not assigned'}
        </p>
      </div>

      {student.batchId && (
        <button type="button" className="btn btn-primary" onClick={() => setShowLeaveForm(true)}>
          Request Leave
        </button>
      )}

      {showLeaveForm && student.batchId && (
        <Modal title="Request Leave" onClose={() => setShowLeaveForm(false)}>
          <LeaveRequestForm
            studentId={student.id}
            batchId={student.batchId}
            onSuccess={() => setShowLeaveForm(false)}
            onCancel={() => setShowLeaveForm(false)}
          />
        </Modal>
      )}
    </div>
  );
};

export default StudentBatchPanel;
