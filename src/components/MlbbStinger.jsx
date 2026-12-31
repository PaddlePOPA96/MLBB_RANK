import React from 'react';

export default function MlbbStinger({ visible = true, exiting = false }) {
  if (!visible && !exiting) return null;

  return (
    <div
      className={`ml-stinger${exiting ? ' is-exiting' : ''}`}
      aria-hidden="true"
    >
      <div className="ml-stinger-backdrop" />
      <div className="ml-stinger-sweep" />
      <div className="ml-stinger-center">
        <div className="ml-stinger-glow" />
        <img
          src="/bg/mlbb-logo.png"
          alt="Mobile Legends: Bang Bang"
          className="ml-stinger-logo"
        />
      </div>
    </div>
  );
}
