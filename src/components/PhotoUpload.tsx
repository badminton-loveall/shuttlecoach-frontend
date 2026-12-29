import React, { useEffect, useState } from 'react';
import { PhotoCropper } from './PhotoCropper';
import './PhotoUpload.css';

interface Props {
  value: string;
  onChange: (photo: string) => void;
  disabled?: boolean;
  /** Shown in the badge while there is no photo, e.g. initials */
  fallback?: React.ReactNode;
  /** Leaves out the "Profile Photo" heading */
  bare?: boolean;
}

/** Picks a profile photo from the device, lets it be cropped, and previews it. */
export const PhotoUpload: React.FC<Props> = ({ value, onChange, disabled, fallback, bare }) => {
  const [picked, setPicked] = useState('');
  const [error, setError] = useState('');

  // Release the picked file once it is no longer on screen
  useEffect(() => () => { if (picked) URL.revokeObjectURL?.(picked); }, [picked]);

  const pick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // the same file can be chosen again
    if (!file) return;
    setError('');
    setPicked(URL.createObjectURL(file));
  };

  return (
    // The reset undoes the boxed look that other pages' global .form-group rules give it
    <div className="form-group" style={{ border: 0, padding: 0, background: 'none', boxShadow: 'none', transform: 'none' }}>
      {!bare && <span className="form-label">Profile Photo <span className="form-optional">(optional)</span></span>}
      <div style={{ display: 'flex', justifyContent: bare ? 'center' : 'flex-start' }}>
        <input id="profilePhoto" className="photo-badge__input" type="file" accept="image/*" aria-label="Change profile photo" onChange={pick} disabled={disabled} />
        <label htmlFor="profilePhoto" className="photo-badge" title="Change photo">
          {value ? (
            <img className="photo-badge__picture" src={value} alt="Profile preview" />
          ) : (
            <span className="photo-badge__picture" aria-hidden="true">{fallback}</span>
          )}
          <span className="photo-badge__pencil" aria-hidden="true">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 20h9" />
              <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
            </svg>
          </span>
        </label>
      </div>
      {error && <span className="form-error-text" role="alert">{error}</span>}
      {picked && (
        <PhotoCropper
          src={picked}
          onCancel={() => setPicked('')}
          onError={() => {
            setPicked('');
            setError('That file could not be read as a photo. Try a JPG or PNG.');
          }}
          onCrop={(photo) => {
            setPicked('');
            onChange(photo);
          }}
        />
      )}
    </div>
  );
};
