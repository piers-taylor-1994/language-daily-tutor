'use client';

import { useEffect, useRef, useState } from 'react';
import { post } from '@/lib/api';
import { speakLanguage } from '@/lib/speech';
import { languageName } from '@/lib/languages';
import { useTargetLanguage } from '@/lib/use-target-language';
import type { ChatTurn, MessageFeedback, Pattern, RoleplayReply, Scenario } from '@/lib/types';
import { MicButton, SpeakButton } from './Speak';
import { Waiting } from './Waiting';

const MAX_TURNS = 4;

type Props = {
  pattern: Pattern;
  scenario: Scenario;
  onDone: (transcript: ChatTurn[], feedbacks: MessageFeedback[]) => void;
};

export function RoleplayPhase({ pattern, scenario, onDone }: Props) {
  const language = useTargetLanguage();
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [feedbacks, setFeedbacks] = useState<MessageFeedback[]>([]);
  const [latest, setLatest] = useState<MessageFeedback | null>(null);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [autoplay, setAutoplay] = useState(true);
  const started = useRef(false);
  const transcriptEnd = useRef<HTMLDivElement>(null);

  const learnerTurns = turns.filter((t) => t.role === 'learner').length;
  const finished = learnerTurns >= MAX_TURNS;

  // previous = turns before this request. learnerMessage is the new message, if any.
  async function requestReply(previous: ChatTurn[], learnerMessage?: string) {
    const base: ChatTurn[] = learnerMessage ? [...previous, { role: 'learner', text: learnerMessage }] : previous;
    setTurns(base);
    setBusy(true);
    setError('');
    try {
      const data = await post<RoleplayReply>('/api/roleplay', {
        scenario,
        pattern: { target: pattern.target, english: pattern.english },
        history: previous,
        learnerMessage,
      });
      const teacherTurn: ChatTurn = { role: 'teacher', text: data.reply.target, english: data.reply.english };
      setTurns([...base, teacherTurn]);
      if (data.feedback) {
        const judged: MessageFeedback = { ...data.feedback, said: learnerMessage ?? '' };
        setLatest(judged);
        setFeedbacks((f) => [...f, judged]);
      }
      if (autoplay) speakLanguage(data.reply.target, language);
    } catch (e) {
      setError((e as Error).message);
      // A failed request did not use up a reply: undo the optimistic learner turn
      // and put the text back in the input so the learner can retry.
      setTurns(previous);
      if (learnerMessage) setInput(learnerMessage);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    requestReply([]);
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
    requestReply(turns, message);
  }

  return (
    <section className="panel">
      <div className="panel-head">
        <h2>{scenario.title}</h2>
        <label className="muted toggle">
          <input type="checkbox" checked={autoplay} onChange={(e) => setAutoplay(e.target.checked)} /> Read replies aloud
        </label>
      </div>
      <p className="muted small">{scenario.setting} Goal: {scenario.goal}</p>
      <p className="small">Try to use <strong className="target-text" lang={language}>{pattern.target}</strong> ({pattern.english}).</p>

      <div className="chat">
        {turns.map((turn, i) => (
          <div key={i} className={`bubble ${turn.role}`}>
            <div className="target-text" lang={language}>{turn.text}</div>
            {turn.role === 'teacher' && turn.english && (
              <div className="small muted">{turn.english}</div>
            )}
            {turn.role === 'teacher' && <SpeakButton text={turn.text} />}
          </div>
        ))}
        {busy && <div className="bubble teacher"><Waiting variant="dots" /></div>}
        <div ref={transcriptEnd} />
      </div>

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
          <MicButton onText={(text) => setInput(text)} disabled={busy} />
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
