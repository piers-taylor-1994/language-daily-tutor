'use client';

import { useState } from 'react';
import { post } from '@/lib/api';
import {
  checkpointStatus,
  DEFAULT_CHECKPOINT_EVERY,
  MAX_CHECKPOINT_EVERY,
  normalizeCheckpointEvery,
} from '@/lib/checkpoint';
import type { Progress, Settings } from '@/lib/types';

type SettingsContentProps = {
  interval: number;
  statusText?: string;
  onChange: (interval: number) => void;
  disabled?: boolean;
  inputId?: string;
};

export function CheckpointSettingsContent({ interval, statusText, onChange, disabled, inputId = 'checkpoint-every' }: SettingsContentProps) {
  return (
    <div className="checkpoint-frequency">
      <div className="checkpoint-frequency-head">
        <label htmlFor={inputId}>Checkpoint every</label>
        <output htmlFor={inputId}>{interval} lesson{interval === 1 ? '' : 's'}</output>
      </div>
      <select
        id={inputId}
        value={interval}
        onChange={(e) => onChange(normalizeCheckpointEvery(e.target.value))}
        disabled={disabled}
      >
        {Array.from({ length: MAX_CHECKPOINT_EVERY }, (_, index) => index + 1).map((count) => (
          <option key={count} value={count}>{count} lesson{count === 1 ? '' : 's'}</option>
        ))}
      </select>
      {statusText && <p className="muted small checkpoint-status">{statusText}</p>}
      <p className="muted small checkpoint-explain">
        Only completed normal lessons count. Each checkpoint asks you to type 10 saved words or phrases from memory, then may add up to 4 related follow-ups. Answers are revealed at the end.
      </p>
    </div>
  );
}

function statusText(progress: Progress) {
  const status = checkpointStatus(progress);
  if (status.snoozedUntil) return `Skipped until ${status.snoozedUntil}.`;
  if (status.due) {
    return status.waitingForWords
      ? `Due now — waiting for 10 distinct saved items (you have ${status.savedCount}).`
      : 'Due now.';
  }
  return `Next checkpoint after ${status.lessonsUntilDue} more lesson${status.lessonsUntilDue === 1 ? '' : 's'}.`;
}

type PanelProps = {
  progress: Progress;
  onProgressChange: (progress: Progress) => void;
  inputId?: string;
};

export function CheckpointSettingsPanel({ progress, onProgressChange, inputId = 'checkpoint-every' }: PanelProps) {
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState<number | null>(null);
  const [error, setError] = useState('');

  const saved = normalizeCheckpointEvery(progress.settings.checkpointEvery || DEFAULT_CHECKPOINT_EVERY);
  const interval = draft ?? saved;

  async function change(next: number) {
    if (saving) return;
    const normalized = normalizeCheckpointEvery(next);
    if (normalized === saved) {
      setDraft(null);
      return;
    }
    setDraft(normalized);
    setError('');
    setSaving(true);
    try {
      const settings: Settings = { ...progress.settings, checkpointEvery: normalized };
      onProgressChange(await post<Progress>('/api/progress', { action: 'settings', settings }));
      setDraft(null);
    } catch (e) {
      setDraft(null);
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <CheckpointSettingsContent
        interval={interval}
        statusText={statusText(progress)}
        onChange={(next) => void change(next)}
        disabled={saving}
        inputId={inputId}
      />
      {error && <p className="error small" role="alert">{error}</p>}
    </>
  );
}
