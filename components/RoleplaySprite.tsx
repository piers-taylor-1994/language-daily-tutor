'use client';

import { useEffect, useState } from 'react';
import { languageDefinition, type LanguageCode } from '@/lib/languages';
import { buildRoleplaySpriteArt } from '@/lib/roleplay-sprite';
import type { RoleplayMood } from '@/lib/types';

export function RoleplaySprite({
  language,
  speaking,
  mood = 'neutral',
}: {
  language: LanguageCode;
  speaking: boolean;
  mood?: RoleplayMood;
}) {
  const definition = languageDefinition(language);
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
    <div className={`roleplay-sprite roleplay-sprite-${mood}${speaking ? ' is-speaking' : ''}`} aria-hidden="true">
      <pre className="roleplay-sprite-art">{buildRoleplaySpriteArt(definition, mood, speaking ? frame : undefined)}</pre>
    </div>
  );
}
