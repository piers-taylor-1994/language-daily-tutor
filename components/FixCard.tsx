'use client';

import { useState, type FormEvent } from 'react';
import { post } from '@/lib/api';
import type { DeckCard } from '@/lib/types';
import { useTargetLanguage } from '@/lib/use-target-language';
import { Waiting } from './Waiting';

type Proposal = { verdict: 'fix' | 'keep'; target: string; english: string; mnemonic?: string; explanation: string };

// Lets the learner say a card is wrong. The AI proposes a fix, and nothing is saved until they accept it.
export function FixCard({ card, onSaved }: { card: DeckCard; onSaved: (card: DeckCard) => void }) {
  const language = useTargetLanguage();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState<'check' | 'save' | null>(null);
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [error, setError] = useState('');

  function close() {
    setOpen(false);
    setText('');
    setProposal(null);
    setError('');
  }

  async function check(e: FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    setBusy('check');
    setError('');
    try {
      const data = await post<Proposal>('/api/fix-card', {
        card: { target: card.target, english: card.english, mnemonic: card.mnemonic },
        correction: text,
      });
      setProposal(data);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function accept(p: Proposal) {
    setBusy('save');
    setError('');
    try {
      // Romanization belongs to the old target text, so drop it if the text changed.
      const romanization = p.target === card.target ? card.romanization : undefined;
      await post('/api/progress', {
        action: 'edit-card',
        id: card.id,
        card: { target: p.target, english: p.english, mnemonic: p.mnemonic, romanization, emoji: card.emoji },
      });
      onSaved({ ...card, target: p.target, english: p.english, mnemonic: p.mnemonic, romanization });
      close();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(null);
    }
  }

  if (!open) return <button type="button" className="ghost" onClick={() => setOpen(true)}>This card is wrong</button>;

  return (
    <div className="fix-card">
      {!proposal && (
        <form onSubmit={check} className="stack">
          <p className="muted small">What should this card mean? For example: &quot;Give me rice&quot;</p>
          <div className="row">
            <input className="grow" value={text} onChange={(e) => setText(e.target.value)} maxLength={300} autoFocus disabled={busy !== null} />
            <button type="submit" className="primary" disabled={busy !== null || !text.trim()}>
              {busy === 'check' ? <Waiting label="Checking…" /> : 'Check'}
            </button>
          </div>
          <button type="button" className="ghost" onClick={close}>Cancel</button>
        </form>
      )}

      {proposal?.verdict === 'keep' && (
        <div className="stack">
          <p className="small">The card looks right to me. {proposal.explanation}</p>
          <button onClick={close}>OK</button>
        </div>
      )}

      {proposal?.verdict === 'fix' && (
        <div className="stack">
          <p className="muted small">Proposed change</p>
          <div className="target-text" lang={language}>{proposal.target}</div>
          <div className="english">{proposal.english}</div>
          {proposal.mnemonic && <div className="mnemonic">🧠 {proposal.mnemonic}</div>}
          {proposal.explanation && <p className="small">{proposal.explanation}</p>}
          <div className="row">
            <button onClick={close} disabled={busy !== null}>Reject</button>
            <button className="primary" onClick={() => accept(proposal)} disabled={busy !== null}>
              {busy === 'save' ? <Waiting label="Saving…" /> : 'Accept'}
            </button>
          </div>
        </div>
      )}

      {error && <p className="error">{error}</p>}
    </div>
  );
}
