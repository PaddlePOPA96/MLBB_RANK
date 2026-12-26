import React, { useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { HStack } from '@astryxdesign/core/Layout';

export default function ProfileButton({ auth, onOpen }) {
  const loggedIn = Boolean(auth?.loggedIn);
  const p = auth?.profile || {};
  const r = p.rank || {};
  const [imgFailed, setImgFailed] = useState(false);

  if (!loggedIn) {
    return (
      <HStack gap={2} align="center">
        <Button label="Pengaturan Akun" variant="secondary" size="sm" onClick={onOpen} />
        <Button label="Login Moonton" variant="primary" size="sm" href="/login" />
      </HStack>
    );
  }

  return (
    <button type="button" className="ml-profile-btn" onClick={onOpen} aria-label="Buka pengaturan akun">
      {p.avatar && !imgFailed ? (
        <img
          src={p.avatar}
          alt={p.name || 'Profil'}
          className="ml-profile-avatar-sm"
          onError={() => setImgFailed(true)}
        />
      ) : (
        <span className="ml-profile-avatar-sm">{(p.name || 'ML').slice(0, 2).toUpperCase()}</span>
      )}
      <span className="ml-profile-meta">
        <span className="ml-profile-name">{p.name || 'Akun Moonton'}</span>
        <span className="ml-profile-sub">
          {r.name ? `${r.name} ★${r.stars}` : `ID ${p.roleId || auth?.roleId || '-'}`}
        </span>
      </span>
      <span aria-hidden="true" style={{ fontSize: '0.78rem', opacity: 0.75, paddingRight: 2 }}>▾</span>
    </button>
  );
}
