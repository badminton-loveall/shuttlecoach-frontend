import { useState, useEffect, forwardRef, useImperativeHandle } from 'react';
import apiClient from '../utils/apiClient';
import TemplateFormModal from './TemplateFormModal';
import BatchInviteLinkModal from './BatchInviteLinkModal';
import BatchCoursesModal from './BatchCoursesModal';
import BatchStudentsModal from './BatchStudentsModal';
import '../styles/pages.css';
import { AlertDialog } from './AlertDialog';

/**
 * TemplatesTab Component
 * Manages batch time templates for the Master Data (Settings) page.
 * Props: { readOnly: boolean }
 *
 * The "create" action is triggered from the parent page's header (see
 * BatchTimingsPage) rather than from a button inside this component, so the
 * create-modal trigger is exposed via a ref.
 *
 * Requirements: 1.1, 6.1, 6.2, 6.3, 6.4
 */

interface TemplateRecord {
  id: string;
  name: string;
  is_archived: boolean;
  slot_count: number;
  created_at: string;
  updated_at: string;
}

interface TemplatesTabProps {
  readOnly: boolean;
}

export interface TemplatesTabHandle {
  openCreateModal: () => void;
}

const TemplatesTab = forwardRef<TemplatesTabHandle, TemplatesTabProps>(({ readOnly }, ref) => {
  const [templates, setTemplates] = useState<TemplateRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Modal state
  const [showForm, setShowForm] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<TemplateRecord | null>(null);
  const [editingTemplateWithSlots, setEditingTemplateWithSlots] = useState<{
    id: string;
    name: string;
    slots: Array<{ day_of_week: string; start_time: string; duration_hours: number }>;
    monthlyFee?: number | null;
  } | null>(null);

  // Invite link modal state
  const [invitingTemplate, setInvitingTemplate] = useState<TemplateRecord | null>(null);

  const [planningTemplate, setPlanningTemplate] = useState<TemplateRecord | null>(null);

  const [studentsTemplate, setStudentsTemplate] = useState<TemplateRecord | null>(null);

  // Delete confirmation state
  const [deletingTemplate, setDeletingTemplate] = useState<TemplateRecord | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const fetchTemplates = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiClient.get('/batch-time-templates');
      const data = response.data;
      // API returns array or { templates: [...] }
      const templateList: TemplateRecord[] = Array.isArray(data)
        ? data
        : data.templates || [];
      setTemplates(templateList);
    } catch {
      setError('Failed to load templates. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTemplates();
  }, []);

  // Auto-dismiss success message after 3 seconds
  useEffect(() => {
    if (successMessage) {
      const timer = setTimeout(() => setSuccessMessage(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [successMessage]);

  const handleCreateClick = () => {
    setEditingTemplate(null);
    setEditingTemplateWithSlots(null);
    setShowForm(true);
  };

  useImperativeHandle(ref, () => ({ openCreateModal: handleCreateClick }));

  const handleEditClick = async (template: TemplateRecord) => {
    try {
      const response = await apiClient.get(`/batch-time-templates/${template.id}`);
      const fullTemplate = response.data;
      setEditingTemplate(template);
      setEditingTemplateWithSlots({
        id: fullTemplate.id,
        name: fullTemplate.name,
        monthlyFee: fullTemplate.monthlyFee,
        slots: (fullTemplate.slots || []).map((s: any) => ({
          day_of_week: s.day_of_week,
          start_time: typeof s.start_time === 'string' ? s.start_time.substring(0, 5) : s.start_time,
          duration_hours: s.duration_hours,
        })),
      });
      setShowForm(true);
    } catch {
      setError('Failed to load batch details.');
    }
  };

  const handleDeleteClick = (template: TemplateRecord) => {
    setDeletingTemplate(template);
  };

  const handleDeleteConfirm = async () => {
    if (!deletingTemplate) return;

    setDeleteLoading(true);
    try {
      await apiClient.delete(`/batch-time-templates/${deletingTemplate.id}`);
      setSuccessMessage('Batch deleted successfully');
      setDeletingTemplate(null);
      await fetchTemplates();
    } catch (err: any) {
      const serverError =
        err?.response?.data?.error || 'Failed to delete batch.';
      setError(serverError);
      setDeletingTemplate(null);
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleDeleteCancel = () => {
    setDeletingTemplate(null);
  };

  const handleFormClose = () => {
    setShowForm(false);
    setEditingTemplate(null);
    setEditingTemplateWithSlots(null);
  };

  const handleFormSuccess = () => {
    setShowForm(false);
    setEditingTemplate(null);
    setEditingTemplateWithSlots(null);
    setSuccessMessage(
      editingTemplate ? 'Batch updated successfully' : 'Batch created successfully'
    );
    fetchTemplates();
  };

  // Loading state
  if (loading) {
    return (
      <div className="card p-6">
        <div className="flex items-center justify-center py-8">
          <p className="text-[var(--text-secondary)]">Loading batches...</p>
        </div>
      </div>
    );
  }

  // Error state (no data loaded)
  if (error && templates.length === 0) {
    return (
      <div className="card p-6">
        <div className="flex flex-col items-center justify-center py-8">
          <p className="text-[var(--color-error,#dc2626)] mb-4">{error}</p>
          <button onClick={fetchTemplates} className="btn btn-secondary">
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Success message */}
      <AlertDialog message={successMessage} tone="success" onClose={() => setSuccessMessage(null)} />

      {/* Error banner (non-fatal, data still visible) */}
      <AlertDialog message={templates.length > 0 ? error : null} onClose={() => setError(null)} />

      {/* Template table */}
      {templates.length === 0 ? (
        <div className="table-filter-section">
          <div className="table-empty">No batches found.</div>
        </div>
      ) : (
        <div className="table-filter-section">
          <div className="table-container">
            <table className="table-styled">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Slots</th>
                  {!readOnly && <th>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {templates.map((template) => (
                  <tr key={template.id}>
                    <td className="text-bold">{template.name}</td>
                    <td className="text-muted">
                      {template.slot_count}{' '}
                      {template.slot_count === 1 ? 'slot' : 'slots'}
                    </td>
                    {!readOnly && (
                      <td>
                        <div className="flex gap-2">
                          <button
                            onClick={() => setPlanningTemplate(template)}
                            className="table-action-link table-action-link--info"
                            aria-label={`Courses for ${template.name}`}
                          >
                            Courses
                          </button>
                          <button
                            onClick={() => setStudentsTemplate(template)}
                            className="table-action-link table-action-link--info"
                            aria-label={`Students in ${template.name}`}
                          >
                            Students
                          </button>
                          <button
                            onClick={() => setInvitingTemplate(template)}
                            className="table-action-link table-action-link--success"
                            aria-label={`Invite link for ${template.name}`}
                          >
                            Invite Link
                          </button>
                          <button
                            onClick={() => handleEditClick(template)}
                            className="table-action-link table-action-link--info"
                            aria-label={`Edit ${template.name}`}
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => handleDeleteClick(template)}
                            className="table-action-link table-action-link--danger"
                            aria-label={`Delete ${template.name}`}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Template Create/Edit Modal */}
      <TemplateFormModal
        isOpen={showForm}
        onClose={handleFormClose}
        onSuccess={handleFormSuccess}
        editingTemplate={editingTemplateWithSlots}
      />

      {/* Shareable invite link for students to request to join */}
      {invitingTemplate && (
        <BatchInviteLinkModal
          key={invitingTemplate.id}
          batch={invitingTemplate}
          onClose={() => setInvitingTemplate(null)}
        />
      )}

      {planningTemplate && (
        <BatchCoursesModal
          key={planningTemplate.id}
          batch={planningTemplate}
          onClose={() => setPlanningTemplate(null)}
        />
      )}

      {studentsTemplate && (
        <BatchStudentsModal
          key={studentsTemplate.id}
          batch={studentsTemplate}
          onClose={() => setStudentsTemplate(null)}
        />
      )}

      {/* Delete confirmation dialog */}
      {deletingTemplate && (
        <div className="modal-overlay">
          <div
            className="modal-content modal-content--small"
          >
            <div className="modal-header">
              <h2 className="modal-title">Delete Batch?</h2>
              <button className="modal-close-btn" onClick={handleDeleteCancel}>
                ✕
              </button>
            </div>
            <div className="modal-body">
              <p className="text-sm text-[var(--text-secondary)]">
                Are you sure you want to delete{' '}
                <strong>{deletingTemplate.name}</strong>? This action will
                archive the batch.
              </p>
            </div>
            <div className="modal-footer">
              <button
                onClick={handleDeleteCancel}
                disabled={deleteLoading}
                className="btn btn-secondary"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteConfirm}
                disabled={deleteLoading}
                className="btn btn-danger"
              >
                {deleteLoading ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
});

TemplatesTab.displayName = 'TemplatesTab';

export default TemplatesTab;
