import React, { useEffect, useRef } from 'react';

export default function PreviewIframe({ src, title, state, large = false }) {
  const ref = useRef(null);

  const push = () => {
    if (!state || !ref.current?.contentWindow) return;
    try {
      ref.current.contentWindow.postMessage({ type: 'mlbb-state', state }, window.location.origin);
    } catch {
      // Frame not ready
    }
  };

  useEffect(push, [state]);

  return (
    <div className={`ml-preview-stage${large ? ' lg' : ''}`}>
      <iframe ref={ref} src={src} title={title} onLoad={push} />
    </div>
  );
}
