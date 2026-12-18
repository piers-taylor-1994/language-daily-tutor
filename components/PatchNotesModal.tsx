'use client';

import { useEffect, useState } from 'react';
import { api, post } from '@/lib/api';

type PatchNotesData = {
  version: string;
  title: string;
  sections: { heading: string; items: string[] }[];
  unseen: boolean;
};

export function PatchNotesModal() {
  const [notes, setNotes] = useState<PatchNotesData | null>(null);

  useEffect(() => {
    let cancelled = false;
    api<PatchNotesData>('/api/patch-notes')
      .then((data) => {
        if (!cancelled && data.unseen) setNotes(data);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  if (!notes) return null;

  function dismiss() {
    setNotes(null);
    void post('/api/patch-notes', {}).catch(() => undefined);
  }

  return <PatchNotesDialog notes={notes} onDismiss={dismiss} />;
}

function PatchNotesDialog({ notes, onDismiss }: { notes: PatchNotesData; onDismiss: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onDismiss();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onDismiss]);

  return (
    <div className="modal-backdrop" onClick={onDismiss}>
      <div className="modal patch-notes-modal" role="dialog" aria-modal="true" aria-labelledby="patch-notes-title" onClick={(e) => e.stopPropagation()}>
        <div className="panel-head">
          <div className="patch-notes-heading">
            <span className="pill">{notes.version}</span>
            <h2 id="patch-notes-title">What&apos;s new</h2>
          </div>
          <button className="icon-btn" onClick={onDismiss} aria-label="Close patch notes" title="Close">✕</button>
        </div>
        <p className="muted small">{notes.title}</p>
        {notes.sections.map((section) => (
          <section className="patch-notes-section" key={section.heading}>
            <h3>{section.heading}</h3>
            <ul className="patch-notes-list">
              {section.items.map((item) => <li key={item}>{item}</li>)}
            </ul>
          </section>
        ))}
        <div className="patch-notes-footer">
          <button className="primary" onClick={onDismiss}>Got it</button>
        </div>
      </div>
    </div>
  );
}
