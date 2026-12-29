'use client';

import { useEffect, useRef, useState } from 'react';
import { post } from '@/lib/api';
import { XP } from '@/lib/game';
import { useTargetLanguage } from '@/lib/use-target-language';
import type { ChatTurn, DrillResult, LessonMode, MessageFeedback, Pattern, Summary } from '@/lib/types';
import { Waiting } from './Waiting';

type Props = {
  mode: LessonMode;
  pattern: Pattern;
  transcript: ChatTurn[];
  feedbacks: MessageFeedback[];
  drills: DrillResult;
  repeat?: boolean;
  sessionId?: string;
  onFinish: () => void;
};

export function SummaryPhase({ mode, pattern, transcript, feedbacks, drills, repeat = false, sessionId, onFinish }: Props) {
  const language = useTargetLanguage();
  const [summary, setSummary] = useState<Summary | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    post<Summary>('/api/summary', {
      pattern: { title: pattern.title, target: pattern.target, english: pattern.english },
      transcript,
      feedbacks,
      drills,
    })
      .then(setSummary)
      .catch((e) => setError((e as Error).message));
  }, [pattern, transcript, feedbacks, drills]);

  const roleplayXp = feedbacks.filter((f) => f.ok).length * XP.roleplayReply;
  const sessionXp = drills.xp + roleplayXp;

  async function save() {
    if (!summary) return;
    setSaving(true);
    setError('');
    try {
      // Phrases here are shown for reference only. They are not added to the deck,
      // because the learner did not practise them.
      if (!repeat) {
        await post('/api/progress', {
          action: 'finish-session',
          record: {
            mode,
            patternTitle: pattern.title,
            patternTarget: pattern.target,
            patternEnglish: pattern.english,
            summary,
            drillsCorrect: drills.correct,
            drillsTotal: drills.total,
            xp: sessionXp,
            sessionId,
          },
        });
      }
      onFinish();
    } catch (e) {
      setError((e as Error).message);
      setSaving(false);
    }
  }

  if (error && !summary) return <section className="panel"><p className="error">{error}</p></section>;
  if (!summary) return <section className="panel"><Waiting label="Writing your feedback…" /></section>;

  return (
    <section className="panel">
      <h2>{repeat ? 'Practice feedback' : 'Today’s feedback'}</h2>
      <div className="summary-grid">
        <div className="summary-card good"><h3>What went well</h3><p>{summary.wentWell}</p></div>
        <div className="summary-card bad"><h3>What to fix</h3><p>{summary.toFix}</p></div>
        <div className="summary-card"><h3>One thing to remember</h3><p>{summary.remember}</p></div>
      </div>
      <p className="muted small">Quest: {drills.correct} of {drills.total} levels solved, {drills.firstTry} first try.{repeat ? ' This practice did not change your path or rewards.' : <> Earned <strong>+{sessionXp} XP</strong>.</>}</p>

      {summary.phrases.length > 0 && (
        <>
          <h3>Phrases from today (not added to your library)</h3>
          <ul className="examples">
            {summary.phrases.map((p) => (
              <li key={p.target}>
                <span>
                  {p.emoji && <span className="emoji-inline">{p.emoji} </span>}
                  <strong className="target-text" lang={language}>{p.target}</strong>
                  {p.romanization && <span className="muted small"> ({p.romanization})</span>}
                  <span className="muted"> — {p.english}</span>
                  {p.mnemonic && <div className="mnemonic small">🧠 {p.mnemonic}</div>}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}

      {error && <p className="error">{error}</p>}
      <button className="primary" onClick={save} disabled={saving}>
        {saving ? 'Saving…' : repeat ? 'Finish practice' : 'Save and finish'}
      </button>
    </section>
  );
}
