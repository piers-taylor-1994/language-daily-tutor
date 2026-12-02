'use client';

import { useEffect, useState } from 'react';
import { post } from '@/lib/api';
import { pathStatus } from '@/lib/path';
import { LANGUAGES } from '@/lib/languages';
import type { Block, Progress, Stage } from '@/lib/types';
import { SpeakButton } from './Speak';
import { Waiting } from './Waiting';

type Props = {
  stages: Stage[];
  progress: Progress;
  onChanged: () => Promise<unknown>;
  onRepeat: (korean: string) => void;
  onClose: () => void;
};

// Your learning path: the route you're on, plus options to offer new routes or switch.
export function PathPanel({ stages, progress, onChanged, onRepeat, onClose }: Props) {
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
  const learned = new Set(progress.pieces.map((p) => p.korean));
  const { current, currentLearned, currentTotal, complete } = pathStatus(stages, progress.pieces);
  const leaving = !!current && !complete && currentLearned < currentTotal;
  // The first unlearned block is the next intro lesson, so it gets the marker.
  const nextUp = current?.blocks.find((block) => !learned.has(block.korean))?.korean;
  const language = LANGUAGES[progress.settings.targetLanguage];
  const replacementExample = progress.settings.targetLanguage === 'zh' ? '喝 (drink)' : '마시 (drink)';
  const addExample = progress.settings.targetLanguage === 'zh' ? '喝茶 (drink tea)' : '마시다 (drink)';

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

  async function replaceBlock(stageId: string, korean: string) {
    setError('');
    setSwapping(true);
    try {
      await post('/api/curriculum', { action: 'replace-block', stageId, korean, request: want.trim() });
      await onChanged();
      setReplacing(null);
      setWant('');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSwapping(false);
    }
  }

  async function dropBlock(stageId: string, korean: string) {
    setAddError('');
    setDropping(korean);
    try {
      await post('/api/curriculum', { action: 'remove-block', stageId, korean });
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
      setSuggestions((items) => items?.filter((item) => item.korean !== block.korean) ?? []);
      await onChanged();
    } catch (e) {
      setAddError((e as Error).message);
    } finally {
      setAdding(false);
    }
  }

  // Moves an unlearned block one place up or down among the upcoming blocks.
  async function moveBlock(stageId: string, korean: string, direction: 'up' | 'down') {
    setError('');
    try {
      await post('/api/curriculum', { action: 'move-block', stageId, korean, direction });
      await onChanged();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function reorderBlocks(stageId: string, from: string, to: string) {
    if (from === to) return;
    const upcoming = current?.blocks.filter((block) => !learned.has(block.korean)).map((block) => block.korean) ?? [];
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
                  const unitBlocks = unit.blocks.filter((korean) => current.blocks.some((block) => block.korean === korean));
                  const completed = unitBlocks.filter((korean) => learned.has(korean)).length;
                  const activeUnit = unitBlocks.some((korean) => !learned.has(korean))
                    && !current.units!.slice(0, index).some((previous) => previous.blocks.some((korean) => !learned.has(korean)));
                  return (
                    <div className={`path-unit${activeUnit ? ' active' : completed === unitBlocks.length ? ' complete' : ''}`} key={unit.title}>
                      <div className="panel-head"><strong>{unit.title}</strong><span className="muted small">{completed}/{unitBlocks.length}</span></div>
                      <p className="muted small">{unit.goal}</p>
                    </div>
                  );
                })}
              </div>
            )}
            <ul className="word-list">
              {current.blocks.map((block) => (
                <li
                  key={block.korean}
                  className={`word-row${dragging === block.korean ? ' dragging' : ''}`}
                  draggable={!learned.has(block.korean)}
                  title={learned.has(block.korean) ? undefined : 'Drag to reorder'}
                  onDragStart={() => setDragging(block.korean)}
                  onDragOver={(e) => { if (dragging && !learned.has(block.korean)) e.preventDefault(); }}
                  onDrop={(e) => { e.preventDefault(); if (dragging) reorderBlocks(current.id, dragging, block.korean); }}
                  onDragEnd={() => setDragging(null)}
                >
                  <div className="word-emoji">{block.emoji || '🧱'}</div>
                  <div className="word-body">
                    <div className="word-top">
                      <strong className="korean">{block.korean}</strong>
                      <span className="muted small">{block.english}</span>
                      {learned.has(block.korean) && <span className="stage solid">Learned</span>}
                      {block.korean === nextUp && <span className="stage learning">Next up</span>}
                    </div>
                    {block.mnemonic && <div className="mnemonic small">🧠 {block.mnemonic}</div>}
                    {learned.has(block.korean) && (
                      <button className="link" onClick={() => { onRepeat(block.korean); onClose(); }}>
                        Repeat lesson
                      </button>
                    )}
                    {replacing === block.korean && (
                      <form
                        className="stack"
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (want.trim()) replaceBlock(current.id, block.korean);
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
                    {!learned.has(block.korean) && (
                      <>
                        {replacing !== block.korean && (
                          <>
                            <button className="path-edit-button replace" onClick={() => { setReplacing(block.korean); setWant(''); setError(''); }}>
                              <span aria-hidden="true">↻</span> Replace
                            </button>
                            <button className="path-edit-button drop" onClick={() => dropBlock(current.id, block.korean)} disabled={dropping === block.korean}>
                              <span aria-hidden="true">{dropping === block.korean ? '…' : '×'}</span> {dropping === block.korean ? 'Dropping…' : 'Drop'}
                            </button>
                          </>
                        )}
                        <button className="icon-btn" aria-label={`Move ${block.korean} up`} onClick={() => moveBlock(current.id, block.korean, 'up')}>▲</button>
                        <button className="icon-btn" aria-label={`Move ${block.korean} down`} onClick={() => moveBlock(current.id, block.korean, 'down')}>▼</button>
                      </>
                    )}
                    <SpeakButton text={block.korean} />
                  </div>
                </li>
              ))}
            </ul>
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
                <div className="suggestion-card" key={block.korean}>
                  <span className="word-emoji">{block.emoji || '💡'}</span>
                  <div className="word-body"><strong className="korean">{block.korean}</strong><span className="muted small">{block.english}</span>{block.mnemonic && <span className="muted small">🧠 {block.mnemonic}</span>}</div>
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
                <span key={block.korean} className="pill">{block.emoji} {block.korean} — {block.english}</span>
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
