'use client';

import { useEffect, useMemo, useState } from 'react';
import type { DeckCard, Progress } from '@/lib/types';
import { FixCard } from './FixCard';
import { SpeakButton } from './Speak';
import { useTargetLanguage } from '@/lib/use-target-language';
import { languageDefinition } from '@/lib/languages';

type Tab = 'blocks' | 'words' | 'lessons';

// Maps the Leitner box to a friendly stage name.
function stageOf(card: DeckCard): { label: string; className: string } {
  if (card.box === 0) return { label: 'Relearning', className: 'relearn' };
  if (card.box <= 2) return { label: 'Learning', className: 'learning' };
  if (card.box <= 4) return { label: 'Familiar', className: 'familiar' };
  return { label: 'Solid', className: 'solid' };
}

export function Library({ progress, onClose }: { progress: Progress; onClose: () => void }) {
  const language = useTargetLanguage();
  const [tab, setTab] = useState<Tab>('blocks');
  const [query, setQuery] = useState('');
  // Cards the learner has corrected here. Shown in place of the stored copy until the page reloads.
  const [edited, setEdited] = useState<Record<string, DeckCard>>({});

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const words = useMemo(() => {
    const q = query.trim().toLowerCase();
    return progress.deck
      .map((c) => edited[c.id] ?? c)
      .sort((a, b) => b.addedOn.localeCompare(a.addedOn) || a.target.localeCompare(b.target))
      .filter((c) => !q || c.target.toLowerCase().includes(q) || c.english.toLowerCase().includes(q) || (c.romanization ?? '').toLowerCase().includes(q));
  }, [progress.deck, query, edited]);

  const lessons = useMemo(() => [...progress.sessions].reverse(), [progress.sessions]);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-label="My library" onClick={(e) => e.stopPropagation()}>
        <div className="panel-head">
          <h2>My library</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close library">✕</button>
        </div>

        <div className="tabs" role="tablist">
          <button role="tab" aria-selected={tab === 'blocks'} className={tab === 'blocks' ? 'tab active' : 'tab'} onClick={() => setTab('blocks')}>
            Building blocks ({progress.pieces.length})
          </button>
          <button role="tab" aria-selected={tab === 'words'} className={tab === 'words' ? 'tab active' : 'tab'} onClick={() => setTab('words')}>
            Words &amp; phrases ({progress.deck.length})
          </button>
          <button role="tab" aria-selected={tab === 'lessons'} className={tab === 'lessons' ? 'tab active' : 'tab'} onClick={() => setTab('lessons')}>
            Lessons ({progress.sessions.length})
          </button>
        </div>

        {tab === 'blocks' && (
          <>
            <p className="muted small">Pieces you practised. Puzzle lessons put them together into sentences.</p>
            {progress.pieces.length === 0 && <p className="muted">Finish a new building block quest and it will appear here.</p>}
            <ul className="word-list">
              {progress.pieces.map((piece) => (
                <li key={piece.target} className="word-row">
                  <div className="word-emoji">{piece.emoji || '🧱'}</div>
                  <div className="word-body">
                    <div className="word-top">
                      <strong className="target-text" lang={language}>{piece.target}</strong>
                      {piece.romanization && <span className="muted small">{piece.romanization}</span>}
                      <span className="pill">{piece.kind}</span>
                    </div>
                    <div className="english">{piece.english}</div>
                    {piece.mnemonic && <div className="mnemonic small">🧠 {piece.mnemonic}</div>}
                    <div className="muted small">Learned {piece.addedOn}</div>
                  </div>
                  <SpeakButton text={piece.target} />
                </li>
              ))}
            </ul>
          </>
        )}

        {tab === 'words' && (
          <>
            <input placeholder={`Search ${languageDefinition(language).name}, English or ${languageDefinition(language).romanization}`} value={query} onChange={(e) => setQuery(e.target.value)} />
            {words.length === 0 && (
              <p className="muted">{progress.deck.length ? 'Nothing matches that search.' : 'Finish a quest and your words will appear here.'}</p>
            )}
            <ul className="word-list">
              {words.map((card) => {
                const stage = stageOf(card);
                return (
                  <li key={card.id} className="word-row">
                    <div className="word-emoji">{card.emoji || '✨'}</div>
                    <div className="word-body">
                      <div className="word-top">
                        <strong className="target-text" lang={language}>{card.target}</strong>
                        {card.romanization && <span className="muted small">{card.romanization}</span>}
                        <span className={`stage ${stage.className}`}>{stage.label}</span>
                      </div>
                      <div className="english">{card.english}</div>
                      {card.mnemonic && <div className="mnemonic small">🧠 {card.mnemonic}</div>}
                      <div className="muted small">Added {card.addedOn} · reviewed {card.reps}×{card.lapses ? ` · missed ${card.lapses}×` : ''}</div>
                      <FixCard card={card} onSaved={(c) => setEdited((e) => ({ ...e, [c.id]: c }))} />
                    </div>
                    <SpeakButton text={card.target} />
                  </li>
                );
              })}
            </ul>
          </>
        )}

        {tab === 'lessons' && (
          <>
            {lessons.length === 0 && <p className="muted">Your finished quests will show up here, with their feedback.</p>}
            <ul className="lesson-list">
              {lessons.map((s, i) => (
                <li key={`${s.date}-${i}`} className="lesson-card">
                  <div className="panel-head">
                    <div>
                      <strong>{s.patternTitle}</strong>
                      {s.patternTarget && <span className="target-text" lang={language}> · {s.patternTarget}</span>}
                    </div>
                    <span className="muted small">{s.date}</span>
                  </div>
                  <div className="small muted">
                    {s.drillsCorrect}/{s.drillsTotal} levels · +{s.xp ?? 0} XP
                  </div>
                  <div className="lesson-notes">
                    <p><strong>Went well:</strong> {s.summary.wentWell}</p>
                    <p><strong>To fix:</strong> {s.summary.toFix}</p>
                    <p><strong>Remember:</strong> {s.summary.remember}</p>
                  </div>
                  {s.summary.phrases?.length > 0 && (
                    <div className="row small">
                      {s.summary.phrases.map((p) => (
                        <span key={p.target} className="pill">{p.emoji ? `${p.emoji} ` : ''}{p.target} — {p.english}</span>
                      ))}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
