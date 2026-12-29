import React, { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import type { Student } from '../types';
import { Modal } from './Modal';
import './TrainingTab.css';

/**
 * TrainingTab Component
 * Lists a student's strengths, weaknesses and coach feedback. Coaches add and
 * edit them in a dialog.
 * Skill assessment is done in the Progress tab.
 */

export interface TrainingNotes {
  strengths: string[];
  weaknesses: string[];
  coachFeedback: string;
}

interface TrainingTabProps {
  student: Student;
  onSave?: (notes: TrainingNotes) => Promise<void>;
}

type Kind = 'strength' | 'weakness';

const Tags: React.FC<{ kind: Kind; items: string[]; onRemove?: (item: string) => void }> = ({ kind, items, onRemove }) => (
  <div className="tag-list">
    {items.map((item) => (
      <span key={item} className={`tag-${kind}`} data-testid={`${kind}-tag`}>
        {item}
        {onRemove && (
          <button className="tag-remove" onClick={() => onRemove(item)} aria-label={`Remove ${kind}: ${item}`} type="button">×</button>
        )}
      </span>
    ))}
    {items.length === 0 && (
      <span className="tag-empty">No {kind === 'strength' ? 'strengths' : 'weaknesses'} added yet</span>
    )}
  </div>
);

const withTag = (items: string[], value: string): string[] => {
  const tag = value.trim();
  return !tag || items.includes(tag) ? items : [...items, tag];
};

const TagEditor: React.FC<{
  kind: Kind;
  title: string;
  items: string[];
  draft: string;
  onDraft: (value: string) => void;
  onChange: (items: string[]) => void;
}> = ({ kind, title, items, draft, onDraft, onChange }) => {
  const add = () => {
    onChange(withTag(items, draft));
    onDraft('');
  };

  return (
    <div className="tag-section">
      <h4 className="training-tab-heading">{title}</h4>
      <Tags kind={kind} items={items} onRemove={(item) => onChange(items.filter((i) => i !== item))} />
      <div className="tag-input-group" data-testid={`add-${kind}-input`}>
        <input
          type="text"
          className="tag-input"
          placeholder={`Add a ${kind}...`}
          value={draft}
          onChange={(e) => onDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }}
          aria-label={`New ${kind}`}
        />
        <button className={`tag-add-btn tag-add-btn-${kind}`} onClick={add} type="button" disabled={!draft.trim()}>
          Add
        </button>
      </div>
    </div>
  );
};

/** Edits a copy of the notes; nothing changes until Save succeeds. */
const EditNotesModal: React.FC<{
  notes: TrainingNotes;
  onSave: (notes: TrainingNotes) => Promise<void>;
  onClose: () => void;
}> = ({ notes, onSave, onClose }) => {
  const [strengths, setStrengths] = useState(notes.strengths);
  const [weaknesses, setWeaknesses] = useState(notes.weaknesses);
  const [feedback, setFeedback] = useState(notes.coachFeedback);
  const [newStrength, setNewStrength] = useState('');
  const [newWeakness, setNewWeakness] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async () => {
    setIsSaving(true);
    setError(null);
    try {
      // Include anything typed but not yet added, so it isn't silently lost
      await onSave({
        strengths: withTag(strengths, newStrength),
        weaknesses: withTag(weaknesses, newWeakness),
        coachFeedback: feedback,
      });
      onClose();
    } catch {
      setError('Failed to save. Please try again.');
      setIsSaving(false);
    }
  };

  return (
    <Modal title="Edit Coach Notes" onClose={onClose} size="large">
      <div className="training-tab-sections">
        <TagEditor kind="strength" title="Strengths" items={strengths} draft={newStrength} onDraft={setNewStrength} onChange={setStrengths} />
        <TagEditor kind="weakness" title="Areas to Improve" items={weaknesses} draft={newWeakness} onDraft={setNewWeakness} onChange={setWeaknesses} />
        <div className="feedback-section">
          <h4 className="training-tab-heading">Coach Feedback</h4>
          <textarea
            className="coach-feedback-textarea"
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            placeholder="Write feedback for this student..."
            rows={5}
            aria-label="Coach feedback"
            data-testid="coach-feedback-textarea"
          />
        </div>
        {error && <p className="training-tab-save-msg training-tab-save-msg--err" role="alert">{error}</p>}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-sm)' }}>
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={isSaving}>Cancel</button>
          <button type="button" className="btn btn-primary" onClick={handleSave} disabled={isSaving}>
            {isSaving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>
    </Modal>
  );
};

export const TrainingTab: React.FC<TrainingTabProps> = ({ student, onSave }) => {
  const { role } = useAuth();
  const isCoach = role === 'HEAD_COACH' || role === 'ASSISTANT_COACH';

  const [notes, setNotes] = useState<TrainingNotes>({
    strengths: student.strengths ?? [],
    weaknesses: student.weaknesses ?? [],
    coachFeedback: student.coachFeedback ?? '',
  });
  const [isEditing, setIsEditing] = useState(false);

  const isEmpty = !notes.strengths.length && !notes.weaknesses.length && !notes.coachFeedback;

  return (
    <div className="training-tab" data-testid="training-tab">
      <div className="training-tab-header">
        <h3 className="training-tab-title">Coach Notes</h3>
        {isCoach && onSave && (
          <button type="button" className="btn-create-fee" onClick={() => setIsEditing(true)}>
            {isEmpty ? 'Add Notes' : 'Edit Notes'}
          </button>
        )}
      </div>

      <div className="training-tab-sections">
        {/* Strengths + Areas to Improve side by side */}
        <div className="training-tab-columns">
          <div className="tag-section" data-testid="strengths-section">
            <h4 className="training-tab-heading">Strengths</h4>
            <Tags kind="strength" items={notes.strengths} />
          </div>
          <div className="tag-section" data-testid="weaknesses-section">
            <h4 className="training-tab-heading">Areas to Improve</h4>
            <Tags kind="weakness" items={notes.weaknesses} />
          </div>
        </div>

        <div className="feedback-section" data-testid="feedback-section">
          <h4 className="training-tab-heading">Coach Feedback</h4>
          <p className="coach-feedback-text" style={{ whiteSpace: 'pre-wrap' }} data-testid="coach-feedback-readonly">
            {notes.coachFeedback || 'No feedback available yet.'}
          </p>
        </div>
      </div>

      {isEditing && onSave && (
        <EditNotesModal
          notes={notes}
          onSave={async (next) => {
            await onSave(next);
            setNotes(next);
          }}
          onClose={() => setIsEditing(false)}
        />
      )}
    </div>
  );
};

export default TrainingTab;
