'use client';

import { useEffect, useState } from 'react';
import { applyTheme, currentTheme, type Theme } from '@/lib/theme';
import { sfxEnabled, setSfxEnabled } from '@/lib/sfx';
import type { Progress } from '@/lib/types';
import { CheckpointPicker } from './CheckpointPicker';
import { VoicePicker } from './VoicePicker';

// Voice picker, dark/light, and sound toggles for the header.
export function Controls({ progress, onProgressChange, onHelp }: { progress?: Progress | null; onProgressChange?: (progress: Progress) => void; onHelp?: () => void }) {
  const [theme, setThemeState] = useState<Theme>('light');
  const [sound, setSound] = useState(true);

  useEffect(() => {
    setThemeState(currentTheme());
    setSound(sfxEnabled());
  }, []);

  function toggleTheme() {
    const next: Theme = theme === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    setThemeState(next);
  }

  function toggleSound() {
    setSfxEnabled(!sound);
    setSound(!sound);
  }

  return (
    <div className="controls">
      {onHelp && <button className="icon-btn" onClick={onHelp} aria-label="Ask the AI tutor for help" title="Ask the AI tutor">✨</button>}
      {progress && onProgressChange && (
        <>
          <VoicePicker progress={progress} onProgressChange={onProgressChange} />
          <CheckpointPicker progress={progress} onProgressChange={onProgressChange} />
        </>
      )}
      <button className="icon-btn" onClick={toggleSound} aria-label={sound ? 'Mute sounds' : 'Unmute sounds'} title={sound ? 'Sound on' : 'Sound off'}>
        {sound ? '🔔' : '🔕'}
      </button>
      <button className="icon-btn" onClick={toggleTheme} aria-label="Switch dark and light mode" title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}>
        {theme === 'dark' ? '☀️' : '🌙'}
      </button>
    </div>
  );
}
