import React from 'react';
import { createPortal } from 'react-dom';
import './ConfirmDialog.css';

interface AlertDialogProps {
  /** Nothing is shown while this is empty. */
  message: React.ReactNode;
  tone?: 'success' | 'error';
  onClose: () => void;
  /** Offered beside OK when trying again makes sense. */
  onRetry?: () => void;
}

/** The outcome of an action, shown until dismissed. */
export const AlertDialog: React.FC<AlertDialogProps> = ({ message, tone = 'error', onClose, onRetry }) => {
  if (!message) return null;

  return createPortal(
    // Above any open modal, so a failure inside one is still seen.
    <div className="confirm-dialog__overlay" style={{ zIndex: 1100 }}>
      <div className="confirm-dialog__content" role={tone === 'error' ? 'alertdialog' : 'dialog'} aria-label={tone === 'error' ? 'Error' : 'Done'}>
        <div className="confirm-dialog__header">
          <h2 className="confirm-dialog__title">{tone === 'error' ? 'Something went wrong' : 'Done'}</h2>
        </div>
        <div className="confirm-dialog__body">
          <p className="confirm-dialog__message" role={tone === 'error' ? 'alert' : 'status'}>{message}</p>
        </div>
        <div className="confirm-dialog__actions">
          {onRetry && (
            <button type="button" className="btn btn-secondary" onClick={() => { onClose(); onRetry(); }}>Retry</button>
          )}
          <button type="button" className="btn btn-primary" autoFocus onClick={onClose}>OK</button>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default AlertDialog;
