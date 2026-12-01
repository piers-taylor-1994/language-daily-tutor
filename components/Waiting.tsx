'use client';

import { useEffect, useState } from 'react';

// Same glyph set Claude uses for its spinner, cycled in place.
const SPARK_FRAMES = ['·', '✢', '✳', '✶', '✻', '✽'];

// Shown while the model is working. `spark` for labelled waits, `dots` for chat bubbles.
export function Waiting({ label, variant = 'spark' }: { label?: string; variant?: 'spark' | 'dots' }) {
  const [frame, setFrame] = useState(0);

  useEffect(() => {
    if (variant !== 'spark') return;
    const id = setInterval(() => setFrame((f) => (f + 1) % SPARK_FRAMES.length), 140);
    return () => clearInterval(id);
  }, [variant]);

  return (
    <span className="waiting" role="status" aria-live="polite">
      {variant === 'dots' ? (
        <span className="waiting-dots" aria-hidden="true"><i /><i /><i /></span>
      ) : (
        <span className="waiting-spark" aria-hidden="true">{SPARK_FRAMES[frame]}</span>
      )}
      {label && <span>{label}</span>}
    </span>
  );
}
