import React, { useState } from 'react';

export default function AvatarBox({ src, name = '?', sm = false }) {
  const [failed, setFailed] = useState(false);
  const initials = (name || '?').slice(0, 2).toUpperCase();

  if (!src || failed) {
    return (
      <div className={`ml-avatar${sm ? ' sm' : ''}`} aria-label={name}>
        {initials}
      </div>
    );
  }

  return (
    <img
      className={`ml-avatar${sm ? ' sm' : ''}`}
      src={src}
      alt={name}
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}
