'use client';

import { useEffect, useState } from 'react';
import { post } from '@/lib/api';
import { pathStatus } from '@/lib/path';
import { languageDefinition } from '@/lib/languages';
import { MAX_PRACTICE_WORDS, MIN_PRACTICE_WORDS } from '@/lib/practice';
import type { Block, Phrase, Progress, Stage } from '@/lib/types';
import { SpeakButton } from './Speak';
import { Waiting } from './Waiting';

type Props = {
  stages: Stage[];
  progress: Progress;
  onChanged: () => Promise<unknown>;
  onRepeat: (target: string) => void;
  onPracticeSet: (words: Phrase[]) => void;
  onClose: () => void;
};

// Your learning path: the route you're on, plus options to offer new routes or switch.
export function PathPanel({ stages, progress, onChanged, onRepeat, onPracticeSet, onClose }: Props) {
  const [routes, setRoutes] = useState<Stage[] | null>(null);
  const [request, setRequest] = useState('');
  const [busy, setBusy] = useState<'routes' | 'choose' | null>(null);
  const [error, setError] = useState('');
  // The block whose replacement inbox is open, and what the learner wants instead.
  const [replacing, setReplacing] = useState<string | null>(null);
  const [want, setWant] = useState('');
  const [swapping, setSwapping] = useState(false);
  const [suggestion, setSuggestion] = useState('');
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState('');
  const [suggestions, setSuggestions] = useState<Block[] | null>(null);
  const [suggesting, setSuggesting] = useState(false);
  const [dragging, setDragging] = useState<string | null>(null);
  const [dropping, setDropping] = useState<string | null>(null);
  // Learned phrases the learner is picking to drill together as a set.
  const [practice, setPractice] = useState<Record<string, Phrase>>({});
  const learned = new Set(progress.pieces.map((p) => p.target));
  const learnedByTarget = new Map(progress.pieces.map((piece) => [piece.target, piece]));
  const practiceWords = Object.values(practice);
  const canPractice = practiceWords.length >= MIN_PRACTICE_WORDS;
  const { current, currentLearned, currentTotal, complete } = pathStatus(stages, progress.pieces);
  const leaving = !!current && !complete && currentLearned < currentTotal;
  // The first unlearned block is the next intro lesson, so it gets the marker.
  const nextUp = current?.blocks.find((block) => !learned.has(block.target))?.target;
  const language = languageDefinition(progress.settings.targetLanguage);
  const wordExample = language.promptExamples.word.split('=')[0].trim();
  const replacementExample = wordExample;
  const addExample = wordExample;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  async function offerRoutes() {
    setError('');
    setBusy('routes');
    try {
      const data = await post<{ routes: Stage[] }>('/api/curriculum', { action: 'routes', request: request.trim() });
      setRoutes(data.routes);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function replaceBlock(stageId: string, target: string) {
    setError('');
    setSwapping(true);
    try {
      await post('/api/curriculum', { action: 'replace-block', stageId, target, request: want.trim() });
      await onChanged();
      setReplacing(null);
      setWant('');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSwapping(false);
    }
  }

  async function dropBlock(stageId: string, target: string) {
    setAddError('');
    setDropping(target);
    try {
      await post('/api/curriculum', { action: 'remove-block', stageId, target });
      await onChanged();
      setReplacing(null);
    } catch (e) {
      setAddError((e as Error).message);
    } finally {
      setDropping(null);
    }
  }

  async function addToRoute(stageId: string) {
    setAddError('');
    setAdding(true);
    try {
      await post('/api/curriculum', { action: 'add-blocks', stageId, request: suggestion.trim() });
      await onChanged();
      setSuggestion('');
    } catch (e) {
      setAddError((e as Error).message);
    } finally {
      setAdding(false);
    }
  }

  async function getSuggestions() {
    setError('');
    setSuggesting(true);
    try {
      const data = await post<{ blocks: Block[] }>('/api/curriculum', { action: 'suggestions' });
      setSuggestions(data.blocks);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSuggesting(false);
    }
  }

  async function addSuggestion(block: Block) {
    setAddError('');
    setAdding(true);
    try {
      await post('/api/curriculum', { action: 'add-block', stageId: current?.id, block });
      setSuggestions((items) => items?.filter((item) => item.target !== block.target) ?? []);
      await onChanged();
    } catch (e) {
      setAddError((e as Error).message);
    } finally {
      setAdding(false);
    }
  }

  // Moves an unlearned block one place up or down among the upcoming blocks.
  async function moveBlock(stageId: string, target: string, direction: 'up' | 'down') {
    setError('');
    try {
      await post('/api/curriculum', { action: 'move-block', stageId, target, direction });
      await onChanged();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function reorderBlocks(stageId: string, from: string, to: string) {
    if (from === to) return;
    const upcoming = current?.blocks.filter((block) => !learned.has(block.target)).map((block) => block.target) ?? [];
    const fromIndex = upcoming.indexOf(from);
    const toIndex = upcoming.indexOf(to);
    if (fromIndex < 0 || toIndex < 0) return;
    upcoming.splice(fromIndex, 1);
    upcoming.splice(toIndex, 0, from);
    setDragging(null);
    try {
      await post('/api/curriculum', { action: 'reorder-blocks', stageId, order: upcoming });
      await onChanged();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function take(route: Stage) {
    setError('');
    setBusy('choose');
    try {
      await post('/api/curriculum', { action: 'choose', route });
      await onChanged();
      onClose();
    } catch (e) {
      setError((e as Error).message);
      setBusy(null);
    }
  }

  function togglePractice(phrase: Phrase) {
    setPractice((current) => {
      if (current[phrase.target]) {
        const next = { ...current };
        delete next[phrase.target];
        return next;
      }
      if (Object.keys(current).length >= MAX_PRACTICE_WORDS) return current;
      return { ...current, [phrase.target]: phrase };
    });
  }

  function startPractice() {
    if (!canPractice) return;
    onPracticeSet(practiceWords);
    onClose();
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-label="My learning path" onClick={(e) => e.stopPropagation()}>
        <div className="panel-head">
          <h2>My learning path</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close learning path">✕</button>
        </div>

        {current ? (
          <>
            <p>
              <strong>{current.title}</strong>
              <span className="muted small"> · {currentLearned}/{currentTotal} learned</span>
            </p>
            <p className="muted small">{current.summary}</p>
            {current.units && current.units.length > 0 && (
              <div className="path-units">
                {current.units.map((unit, index) => {
                  const unitBlocks = unit.blocks.filter((target) => current.blocks.some((block) => block.target === target));
                  const completed = unitBlocks.filter((target) => learned.has(target)).length;
                  const activeUnit = unitBlocks.some((target) => !learned.has(target))
                    && !current.units!.slice(0, index).some((previous) => previous.blocks.some((target) => !learned.has(target)));
                  return (
                    <div className={`path-unit${activeUnit ? ' active' : completed === unitBlocks.length ? ' complete' : ''}`} key={unit.title}>
                      <div className="panel-head"><strong>{unit.title}</strong><span className="muted small">{completed}/{unitBlocks.length}</span></div>
                      <p className="muted small">{unit.goal}</p>
                    </div>
                  );
                })}
              </div>
            )}
            <p className="muted small">Tick learned phrases to practise them together, in the context you learned them.</p>
            <ul className="word-list">
              {current.blocks.map((block) => {
                const piece = learnedByTarget.get(block.target);
                return (
                <li
                  key={block.target}
                  className={`word-row${dragging === block.target ? ' dragging' : ''}${practice[block.target] ? ' selected' : ''}`}
                  draggable={!learned.has(block.target)}
                  title={learned.has(block.target) ? undefined : 'Drag to reorder'}
                  onDragStart={() => setDragging(block.target)}
                  onDragOver={(e) => { if (dragging && !learned.has(block.target)) e.preventDefault(); }}
                  onDrop={(e) => { e.preventDefault(); if (dragging) reorderBlocks(current.id, dragging, block.target); }}
                  onDragEnd={() => setDragging(null)}
                >
                  {piece ? (
                    <label className="practice-check">
                      <input
                        type="checkbox"
                        checked={!!practice[block.target]}
                        disabled={!practice[block.target] && practiceWords.length >= MAX_PRACTICE_WORDS}
                        onChange={() => togglePractice(piece)}
                        aria-label={`Select ${block.target} for practice`}
                      />
                      <span className="word-emoji">{block.emoji || '🧱'}</span>
                    </label>
                  ) : (
                    <div className="word-emoji">{block.emoji || '🧱'}</div>
                  )}
                  <div className="word-body">
                    <div className="word-top">
                      <strong className="target-text" lang={progress.settings.targetLanguage}>{block.target}</strong>
                      <span className="muted small">{block.english}</span>
                      {learned.has(block.target) && <span className="stage solid">Learned</span>}
                      {block.target === nextUp && <span className="stage learning">Next up</span>}
                    </div>
                    {block.mnemonic && <div className="mnemonic small">🧠 {block.mnemonic}</div>}
                    {learned.has(block.target) && (
                      <button className="link" onClick={() => { onRepeat(block.target); onClose(); }}>
                        Repeat lesson
                      </button>
                    )}
                    {replacing === block.target && (
                      <form
                        className="stack"
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (want.trim()) replaceBlock(current.id, block.target);
                        }}
                      >
                        <p className="small">What do you want to replace it with? <span className="muted">e.g. {replacementExample}</span></p>
                        <div className="row">
                          <input className="grow" value={want} onChange={(e) => setWant(e.target.value)} maxLength={200} autoFocus disabled={swapping} />
                          <button type="submit" className="primary" disabled={swapping || !want.trim()}>
                            {swapping ? <Waiting label="Changing…" /> : 'Replace'}
                          </button>
                          <button type="button" className="link" onClick={() => { setReplacing(null); setWant(''); }} disabled={swapping}>Cancel</button>
                        </div>
                        {error && <p className="error small">{error}</p>}
                      </form>
                    )}
                  </div>
                  <div className="path-row-actions">
                    {!learned.has(block.target) && (
                      <>
                        {replacing !== block.target && (
                          <>
                            <button className="path-edit-button replace" onClick={() => { setReplacing(block.target); setWant(''); setError(''); }}>
                              <span aria-hidden="true">↻</span> Replace
                            </button>
                            <button className="path-edit-button drop" onClick={() => dropBlock(current.id, block.target)} disabled={dropping === block.target}>
                              <span aria-hidden="true">{dropping === block.target ? '…' : '×'}</span> {dropping === block.target ? 'Dropping…' : 'Drop'}
                            </button>
                          </>
                        )}
                        <button className="icon-btn" aria-label={`Move ${block.target} up`} onClick={() => moveBlock(current.id, block.target, 'up')}>▲</button>
                        <button className="icon-btn" aria-label={`Move ${block.target} down`} onClick={() => moveBlock(current.id, block.target, 'down')}>▼</button>
                      </>
                    )}
                    <SpeakButton text={block.target} />
                  </div>
                </li>
                );
              })}
            </ul>
            {progress.pieces.length > 0 && (
              <div className="practice-picker">
                <span className="muted small">
                  {practiceWords.length}/{MAX_PRACTICE_WORDS} selected
                </span>
                <div className="row">
                  {practiceWords.length > 0 && <button className="link" onClick={() => setPractice({})}>Clear</button>}
                  <button className="primary" onClick={startPractice} disabled={!canPractice}>
                    Practice selected{practiceWords.length ? ` (${practiceWords.length})` : ''}
                  </button>
                </div>
              </div>
            )}
          </>
        ) : (
          <p className="muted">No route yet. Offer some below to start.</p>
        )}

        {complete && <p className="rule">You&apos;ve finished this route. Pick what comes next.</p>}

        {current && (
          <>
            <div className="suggested-lessons">
              <div className="panel-head">
                <div><h3>✨ Suggested lessons</h3><p className="muted small">Optional ideas built from what you know and what is coming next. They join your route only if you choose one.</p></div>
                <button onClick={getSuggestions} disabled={suggesting}>{suggesting ? 'Thinking…' : suggestions ? 'Refresh' : 'Suggest some'}</button>
              </div>
              {suggestions?.map((block) => (
                <div className="suggestion-card" key={block.target}>
                  <span className="word-emoji">{block.emoji || '💡'}</span>
                  <div className="word-body"><strong className="target-text" lang={progress.settings.targetLanguage}>{block.target}</strong><span className="muted small">{block.english}</span>{block.mnemonic && <span className="muted small">🧠 {block.mnemonic}</span>}</div>
                  <button className="primary" onClick={() => addSuggestion(block)} disabled={adding}>Add lesson</button>
                </div>
              ))}
              {suggestions?.length === 0 && <p className="muted small">No new suggestions right now.</p>}
            </div>
            <h3>Add to this route</h3>
            <form
              className="stack"
              onSubmit={(e) => {
                e.preventDefault();
                if (suggestion.trim()) addToRoute(current.id);
              }}
            >
              <div className="row">
                <input
                  className="grow"
                  placeholder={`Suggest a ${language.name} word, e.g. ${addExample}, or describe what you want in English`}
                  value={suggestion}
                  onChange={(e) => setSuggestion(e.target.value)}
                  maxLength={200}
                  disabled={adding}
                />
                <button type="submit" className="primary" disabled={adding || !suggestion.trim()}>
                  {adding ? <Waiting label="Adding…" /> : 'Add'}
                </button>
              </div>
              {addError && <p className="error small">{addError}</p>}
            </form>
          </>
        )}

        <h3>{complete ? 'Next route' : 'Change direction'}</h3>
        <input
          placeholder="What do you want to learn? (optional, e.g. ordering food, talking about our weekend)"
          value={request}
          onChange={(e) => setRequest(e.target.value)}
          maxLength={300}
        />
        <div className="row">
          <button onClick={offerRoutes} disabled={busy !== null}>
            {busy === 'routes' ? <Waiting label="Thinking…" /> : request.trim() ? 'Build routes from this' : 'Offer me 3 routes'}
          </button>
        </div>
        {leaving && routes && (
          <p className="muted small">Taking a new route sets aside the {currentTotal - currentLearned} blocks you haven&apos;t learned yet. The words you&apos;ve learned stay.</p>
        )}
        {error && <p className="error">{error}</p>}

        {routes?.map((route) => (
          <div key={route.id} className="summary-card">
            <h3>{route.title}</h3>
            <p className="muted small">{route.summary}</p>
            <div className="learned-chips">
              {route.blocks.map((block) => (
                <span key={block.target} className="pill">{block.emoji} {block.target} — {block.english}</span>
              ))}
            </div>
            <button className="primary" onClick={() => take(route)} disabled={busy !== null}>
              {busy === 'choose' ? 'Saving…' : 'Take this route'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
