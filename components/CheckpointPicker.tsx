'use client';

import { useEffect, useState } from 'react';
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

export function CheckpointPicker({ progress, onProgressChange }: { progress: Progress; onProgressChange: (progress: Progress) => void }) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState<number | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const saved = normalizeCheckpointEvery(progress.settings.checkpointEvery || DEFAULT_CHECKPOINT_EVERY);
  const interval = draft ?? saved;

  function close() {
    setOpen(false);
    setError('');
    setDraft(null);
  }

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
      <button className="icon-btn" onClick={() => setOpen(true)} aria-label="Checkpoint settings" title="Checkpoint settings">🎯</button>
      {open && (
        <div className="modal-backdrop" onClick={close}>
          <div className="modal checkpoint-modal" role="dialog" aria-modal="true" aria-labelledby="checkpoint-modal-title" onClick={(e) => e.stopPropagation()}>
            <div className="panel-head">
              <div>
                <h2 id="checkpoint-modal-title">Checkpoints</h2>
                <p className="muted small">Quick hard-recall checks from your saved words and phrases.</p>
              </div>
              <button className="icon-btn" onClick={close} aria-label="Close checkpoint settings" title="Close">✕</button>
            </div>
            <CheckpointSettingsContent
              interval={interval}
              statusText={statusText(progress)}
              onChange={(next) => void change(next)}
              disabled={saving}
            />
            {error && <p className="error small" role="alert">{error}</p>}
            <div className="patch-notes-footer">
              <button className="primary" onClick={close}>Done</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
