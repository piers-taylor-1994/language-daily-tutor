'use client';

import { useEffect, useState } from 'react';
import type { LearnerSpriteArtAppearance } from '@/lib/user-sprite';
import { LearnerSpriteIllustration } from './LearnerSpriteIllustration';

export function LearnerSprite({
  appearance,
  speaking,
  large = false,
  className = '',
}: {
  appearance: LearnerSpriteArtAppearance;
  speaking: boolean;
  large?: boolean;
  className?: string;
}) {
  const [frame, setFrame] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReducedMotion(preference.matches);
    update();
    preference.addEventListener('change', update);
    return () => preference.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    if (!speaking || reducedMotion) {
      setFrame(0);
      return;
    }
    const timer = window.setInterval(() => setFrame((current) => (current + 1) % 3), 130);
    return () => window.clearInterval(timer);
  }, [speaking, reducedMotion]);

  return (
    <div
      className={`roleplay-sprite learner-sprite learner-accent-${appearance.accent}${large ? ' learner-sprite-large' : ''}${speaking ? ' is-speaking' : ''}${className ? ` ${className}` : ''}`}
      aria-hidden="true"
    >
      <LearnerSpriteIllustration
        appearance={appearance}
        mouthFrame={speaking ? (reducedMotion ? 1 : frame) : 0}
      />
    </div>
  );
}
