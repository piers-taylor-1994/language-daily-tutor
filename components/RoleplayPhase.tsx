'use client';

import { useEffect, useRef, useState } from 'react';
import { post } from '@/lib/api';
import { speakLanguage } from '@/lib/speech';
import { languageName, type LanguageCode } from '@/lib/languages';
import type { LearnerSpriteArtAppearance } from '@/lib/user-sprite';
import { LearnerSprite } from './LearnerSprite';
import { RoleplaySprite } from './RoleplaySprite';
import type { ChatTurn, MessageFeedback, Pattern, RoleplayReply, Scenario } from '@/lib/types';
import { MicButton } from './Speak';
import { Waiting } from './Waiting';

const MAX_TURNS = 4;
const REPLY_REVEAL_PAUSE_MS = 1000;
const REPLY_REVEAL_FALLBACK_PAUSE_MS = 300;

type LearnerSpeechOutcome = { started: boolean; endedAt: number };

type Props = {
  language: LanguageCode;
  pattern: Pattern;
  scenario: Scenario;
  learnerAppearance: LearnerSpriteArtAppearance;
  tutorSpeechEnabled: boolean;
  learnerSpeechEnabled: boolean;
  learnerSpeechVoice: string;
  learnerSpeechRate: number;
  onDone: (transcript: ChatTurn[], feedbacks: MessageFeedback[]) => void;
};

export function RoleplayPhase({
  language,
  pattern,
  scenario,
  learnerAppearance,
  tutorSpeechEnabled,
  learnerSpeechEnabled,
  learnerSpeechVoice,
  learnerSpeechRate,
  onDone,
}: Props) {
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [feedbacks, setFeedbacks] = useState<MessageFeedback[]>([]);
  const [latest, setLatest] = useState<MessageFeedback | null>(null);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [speakingTurnIndex, setSpeakingTurnIndex] = useState<number | null>(null);
  const [learnerSpeakingIndex, setLearnerSpeakingIndex] = useState<number | null>(null);
  const [speechError, setSpeechError] = useState('');
  const [speechStatus, setSpeechStatus] = useState('');
  const started = useRef(false);
  const transcriptEnd = useRef<HTMLDivElement>(null);
  const playbackTokenRef = useRef(0);
  const revealTimerRef = useRef<number | null>(null);
  const revealResolveRef = useRef<(() => void) | null>(null);
  const disposedRef = useRef(false);
  const autoplayRef = useRef(tutorSpeechEnabled);

  const learnerTurns = turns.filter((t) => t.role === 'learner').length;
  const finished = learnerTurns >= MAX_TURNS;

  useEffect(() => {
    autoplayRef.current = tutorSpeechEnabled;
  }, [tutorSpeechEnabled]);

  useEffect(() => {
    disposedRef.current = false;
    return () => {
      disposedRef.current = true;
      playbackTokenRef.current += 1;
      if (revealTimerRef.current !== null) window.clearTimeout(revealTimerRef.current);
      revealTimerRef.current = null;
      revealResolveRef.current?.();
      revealResolveRef.current = null;
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  function beginPlayback(): number {
    playbackTokenRef.current += 1;
    const token = playbackTokenRef.current;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const synthesis = window.speechSynthesis;
      if (synthesis.speaking || synthesis.pending) synthesis.cancel();
    }
    setSpeakingTurnIndex(null);
    setLearnerSpeakingIndex(null);
    setSpeechError('');
    setSpeechStatus('');
    return token;
  }

  function speakTutorLine(text: string, turnIndex: number, token: number) {
    if (!text.trim()) return;
    speakLanguage(text, language, (message) => {
      if (playbackTokenRef.current === token) setSpeechError(message);
    }, (message) => {
      if (playbackTokenRef.current === token) setSpeechStatus(message);
    }, {
      onStart: () => {
        if (playbackTokenRef.current === token) setSpeakingTurnIndex(turnIndex);
      },
      onEnd: () => {
        if (playbackTokenRef.current === token) {
          setSpeakingTurnIndex((current) => current === turnIndex ? null : current);
        }
      },
    });
  }

  function speakLearnerLine(
    text: string,
    turnIndex: number,
    token: number,
    onEnd?: (started: boolean, endedAt: number) => void,
  ) {
    let startedSpeaking = false;
    speakLanguage(text, language, (message) => {
      if (playbackTokenRef.current === token) setSpeechError(message);
    }, (message) => {
      if (playbackTokenRef.current === token) setSpeechStatus(message);
    }, {
      onStart: () => {
        startedSpeaking = true;
        if (playbackTokenRef.current === token) setLearnerSpeakingIndex(turnIndex);
      },
      onEnd: () => {
        if (playbackTokenRef.current === token) {
          setLearnerSpeakingIndex((current) => current === turnIndex ? null : current);
        }
        onEnd?.(startedSpeaking, Date.now());
      },
    }, { voiceURI: learnerSpeechVoice, rate: learnerSpeechRate });
  }

  function waitForReveal(delayMs: number) {
    if (delayMs <= 0) return Promise.resolve();
    return new Promise<void>((resolve) => {
      revealResolveRef.current = resolve;
      revealTimerRef.current = window.setTimeout(() => {
        revealTimerRef.current = null;
        revealResolveRef.current = null;
        resolve();
      }, delayMs);
    });
  }

  async function waitBeforeReveal(learnerDone: Promise<LearnerSpeechOutcome | null>) {
    const outcome = await learnerDone;
    if (!outcome) return;
    const pause = outcome.started ? REPLY_REVEAL_PAUSE_MS : REPLY_REVEAL_FALLBACK_PAUSE_MS;
    await waitForReveal(outcome.endedAt + pause - Date.now());
  }

  function replayTutor(text: string, turnIndex: number) {
    const token = beginPlayback();
    speakTutorLine(text, turnIndex, token);
  }

  function replayLearner(text: string, turnIndex: number) {
    const token = beginPlayback();
    speakLearnerLine(text, turnIndex, token);
  }

  // previous = turns before this request. learnerMessage is the new message, if any.
  async function requestReply(previous: ChatTurn[], learnerMessage?: string, speakLearner = false) {
    const base: ChatTurn[] = learnerMessage ? [...previous, { role: 'learner', text: learnerMessage }] : previous;
    setTurns(base);
    setBusy(true);
    setError('');

    const token = beginPlayback();
    const learnerIndex = learnerMessage ? base.length - 1 : -1;
    let learnerDone: Promise<LearnerSpeechOutcome | null> = Promise.resolve(null);
    if (learnerMessage && speakLearner) {
      learnerDone = new Promise<LearnerSpeechOutcome>((resolve) => {
        speakLearnerLine(learnerMessage, learnerIndex, token, (didStart, endedAt) => resolve({ started: didStart, endedAt }));
      });
    }

    try {
      const data = await post<RoleplayReply>('/api/roleplay', {
        scenario,
        pattern: { target: pattern.target, english: pattern.english },
        history: previous,
        learnerMessage,
      });
      await waitBeforeReveal(learnerDone);
      if (disposedRef.current) return;
      const teacherTurn: ChatTurn = {
        role: 'teacher',
        text: data.reply.target,
        english: data.reply.english,
        mood: data.feedback?.mood ?? 'neutral',
      };
      setTurns([...base, teacherTurn]);
      if (data.feedback) {
        const judged: MessageFeedback = { ...data.feedback, said: learnerMessage ?? '' };
        setLatest(judged);
        setFeedbacks((f) => [...f, judged]);
      }
      if (autoplayRef.current) {
        const tutorToken = beginPlayback();
        speakTutorLine(data.reply.target, base.length, tutorToken);
      }
    } catch (e) {
      if (disposedRef.current) return;
      setError((e as Error).message);
      // A failed request did not use up a reply: undo the optimistic learner turn
      // and put the text back in the input so the learner can retry.
      setTurns(previous);
      if (learnerMessage) {
        setInput(learnerMessage);
        if (playbackTokenRef.current === token) {
          if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
            window.speechSynthesis.cancel();
          }
          playbackTokenRef.current += 1;
          setLearnerSpeakingIndex(null);
          setSpeakingTurnIndex(null);
        }
      }
    } finally {
      if (!disposedRef.current) setBusy(false);
    }
  }

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void requestReply([]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    transcriptEnd.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [turns, busy]);

  function send(text: string) {
    const message = text.trim();
    if (!message || busy || finished) return;
    setLatest(null);
    setInput('');
    void requestReply(turns, message, learnerSpeechEnabled);
  }

  return (
    <section className="panel">
      <div className="panel-head">
        <h2>{scenario.title}</h2>
      </div>
      <p className="muted small">{scenario.setting} Goal: {scenario.goal}</p>
      <p className="small">Try to use <strong className="target-text" lang={language}>{pattern.target}</strong> ({pattern.english}).</p>

      <div className="chat">
        {turns.map((turn, i) => turn.role === 'teacher' ? (
          <div key={i} className="roleplay-teacher-row">
            <RoleplaySprite language={language} speaking={speakingTurnIndex === i} mood={turn.mood ?? 'neutral'} />
            <div className="bubble teacher">
              <div className="target-text" lang={language}>{turn.text}</div>
              {turn.english && <div className="small muted">{turn.english}</div>}
              <button
                type="button"
                className="icon-btn"
                onClick={() => replayTutor(turn.text, i)}
                aria-label="Play tutor reply"
                title="Play tutor reply"
              >
                🔊
              </button>
            </div>
          </div>
        ) : (
          <div key={i} className="roleplay-learner-row">
            <div className="bubble learner">
              <div className="target-text" lang={language}>{turn.text}</div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => replayLearner(turn.text, i)}
                aria-label="Play my reply"
                title="Play my reply"
              >
                🔊
              </button>
            </div>
            <LearnerSprite appearance={learnerAppearance} speaking={learnerSpeakingIndex === i} />
          </div>
        ))}
        {busy && <div className="bubble teacher"><Waiting variant="dots" /></div>}
        <div ref={transcriptEnd} />
      </div>

      {speechStatus && <p className="muted small" role="status">{speechStatus}</p>}
      {speechError && <p className="error small" role="alert">{speechError}</p>}
      {error && <p className="error">{error}</p>}

      {latest && (
        <div className={`feedback ${latest.severity === 'awkward' ? 'awkward' : latest.ok ? 'good' : 'bad'}`}>
          <strong>{latest.severity === 'awkward' ? 'Understandable, just a little unusual.' : latest.ok ? 'Natural and correct.' : 'Let’s adjust that gently:'}</strong>
          {latest.ok && latest.note && <div className="muted">{latest.note}</div>}
          {latest.severity === 'awkward' && latest.target && <div className="small"><span className="muted">A more natural option:</span> <span className="target-text" lang={language}>{latest.target}</span></div>}
           {!latest.ok && (
            <>
              {latest.said && (
                <div className="small">
                  <span className="muted">You said:</span> <span className="target-text" lang={language}>{latest.said}</span>
                  {latest.saidMeaning && <span className="muted"> ({latest.saidMeaning})</span>}
                </div>
              )}
              {latest.problem && <div className="small"><span className="muted">What was wrong:</span> {latest.problem}</div>}
              {latest.target && (
                <div className="small">
                  <span className="muted">Say this instead:</span> <span className="target-text" lang={language}>{latest.target}</span>
                  {latest.betterMeaning && <span className="muted"> ({latest.betterMeaning})</span>}
                </div>
              )}
               {latest.whyBetter && <div className="small"><span className="muted">Why it is better:</span> {latest.whyBetter}</div>}
               {!latest.problem && latest.note && <div className="muted">{latest.note}</div>}
              </>
            )}
          </div>
       )}

      {finished ? (
       <div className="row">
          <div className="roleplay-result grow">
            <strong>{feedbacks.filter((feedback) => feedback.ok).length > 0 ? 'Target practice complete' : 'Target pattern needs another pass'}</strong>
            <p className="muted small">{feedbacks.filter((feedback) => feedback.ok).length} of {feedbacks.length} replies were natural or understandable. {scenario.goal}</p>
          </div>
          <button className="primary" onClick={() => onDone(turns, feedbacks)}>See feedback</button>
        </div>
      ) : (
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
        >
           <input
             className="grow"
            value={input}
            onChange={(e) => setInput(e.target.value)}
             placeholder={`Reply in ${languageName(language)} (or English if stuck)`}
            disabled={busy}
          />
          <MicButton language={language} onText={(text) => setInput(text)} disabled={busy} />
          <button type="submit" className="primary" disabled={busy || !input.trim()}>Send</button>
          {learnerTurns > 0 && (
            <button type="button" onClick={() => onDone(turns, feedbacks)} disabled={busy}>Finish</button>
          )}
        </form>
      )}
      <p className="muted small">Replies left: {MAX_TURNS - learnerTurns}</p>
    </section>
  );
}
