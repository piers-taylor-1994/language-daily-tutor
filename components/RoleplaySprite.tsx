'use client';

import { useEffect, useState } from 'react';
import { languageDefinition, type LanguageCode } from '@/lib/languages';

const MOUTH_FRAMES = ['□', 'o', '▱'] as const;

export function RoleplaySprite({ language, speaking }: { language: LanguageCode; speaking: boolean }) {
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
    const timer = window.setInterval(() => setFrame((current) => (current + 1) % MOUTH_FRAMES.length), 130);
    return () => window.clearInterval(timer);
  }, [speaking, reducedMotion]);

  return (
    <div className={`roleplay-sprite${speaking ? ' is-speaking' : ''}`} aria-hidden="true">
      <pre className="roleplay-sprite-art">{`    ${definition.spriteHatArt ?? ' /‾‾\\\n/____\\'}\n  .---.\n / o o \\\n|   ${speaking ? MOUTH_FRAMES[frame] : '▱'}   |\n \\_____/`}</pre>
    </div>
  );
}
