import React, { useState } from 'react';
import { resizePhoto } from '../utils/resizePhoto';

interface Props {
  value: string;
  onChange: (photo: string) => void;
  disabled?: boolean;
}

/** Picks a profile photo from the device and previews it. */
export const PhotoUpload: React.FC<Props> = ({ value, onChange, disabled }) => {
  const [error, setError] = useState('');

  const pick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // the same file can be chosen again
    if (!file) return;
    setError('');
    try {
      onChange(await resizePhoto(file));
    } catch {
      setError('That file could not be read as a photo. Try a JPG or PNG.');
    }
  };

  return (
    <div className="form-group">
      <label htmlFor="profilePhoto" className="form-label">Profile Photo <span className="form-optional">(optional)</span></label>
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-sm)' }}>
        {value && (
          <img src={value} alt="Profile preview" width={56} height={56} style={{ borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }} />
        )}
        <input id="profilePhoto" type="file" accept="image/*" onChange={(e) => void pick(e)} disabled={disabled} style={{ minWidth: 0, fontSize: 'var(--font-sm)' }} />
      </div>
      {error && <span className="form-error-text" role="alert">{error}</span>}
    </div>
  );
};
