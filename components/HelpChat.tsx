'use client';

import { useEffect, useRef, useState } from 'react';
import { post } from '@/lib/api';
import { Waiting } from './Waiting';

type Turn = { role: 'user' | 'assistant'; text: string };

function inlineMarkdown(text: string, keyPrefix: string) {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return parts.map((part, index) => {
    const key = `${keyPrefix}-${index}`;
    if (part.startsWith('**') && part.endsWith('**')) return <strong key={key}>{part.slice(2, -2)}</strong>;
    if (part.startsWith('`') && part.endsWith('`')) return <code key={key}>{part.slice(1, -1)}</code>;
    if (part.startsWith('*') && part.endsWith('*')) return <em key={key}>{part.slice(1, -1)}</em>;
    return part;
  });
}

function AssistantMessage({ text }: { text: string }) {
  const lines = text.trim().split(/\r?\n/);
  const content: React.ReactNode[] = [];
  let paragraph: string[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;

  const flushParagraph = () => {
    if (!paragraph.length) return;
    content.push(<p key={`p-${content.length}`}>{inlineMarkdown(paragraph.join(' '), `p-${content.length}`)}</p>);
    paragraph = [];
  };
  const flushList = () => {
    if (!list) return;
    const Tag = list.ordered ? 'ol' : 'ul';
    content.push(<Tag key={`list-${content.length}`}>{list.items.map((item, index) => <li key={index}>{inlineMarkdown(item, `li-${content.length}-${index}`)}</li>)}</Tag>);
    list = null;
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushParagraph();
      flushList();
      continue;
    }
    const heading = line.match(/^#{1,3}\s+(.+)$/);
    if (heading) {
      flushParagraph();
      flushList();
      content.push(<h3 key={`h-${content.length}`}>{inlineMarkdown(heading[1], `h-${content.length}`)}</h3>);
      continue;
    }
    const bullet = line.match(/^[-*]\s+(.+)$/);
    const numbered = line.match(/^\d+[.)]\s+(.+)$/);
    if (bullet || numbered) {
      flushParagraph();
      const ordered = !!numbered;
      if (list && list.ordered !== ordered) flushList();
      if (!list) list = { ordered, items: [] };
      list.items.push((bullet ?? numbered)![1]);
      continue;
    }
    flushList();
    paragraph.push(line);
  }
  flushParagraph();
  flushList();

  return <div className="assistant-message">{content}</div>;
}

export function HelpChat() {
  const [open, setOpen] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [question, setQuestion] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: 'smooth' });
  }, [turns, busy]);

  async function ask() {
    const text = question.trim();
    if (!text || busy) return;
    const next = [...turns, { role: 'user' as const, text }];
    setTurns(next);
    setQuestion('');
    setBusy(true);
    setError('');
    try {
      const result = await post<{ answer: string }>('/api/help', { question: text, history: turns });
      setTurns([...next, { role: 'assistant', text: result.answer }]);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button className="icon-btn" onClick={() => setOpen(true)} aria-label="Ask the AI tutor for help" title="Ask the AI tutor">✨ AI</button>
      {open && (
        <div className="modal-backdrop" onClick={() => setOpen(false)}>
          <div className="modal help-modal" role="dialog" aria-modal="true" aria-label="AI tutor help" onClick={(e) => e.stopPropagation()}>
            <div className="panel-head">
              <div><h2>Ask your AI tutor</h2><p className="muted small">Ask about spelling, grammar, pronunciation, or anything blocking your practice.</p></div>
              <button className="icon-btn" onClick={() => setOpen(false)} aria-label="Close AI tutor">✕</button>
            </div>
            <div className="chat help-chat">
              {turns.length === 0 && <p className="muted">What are you stuck on?</p>}
              {turns.map((turn, i) => (
                <div key={i} className={`bubble ${turn.role === 'user' ? 'learner' : 'teacher'}`}>
                  {turn.role === 'user' ? turn.text : <AssistantMessage text={turn.text} />}
                </div>
              ))}
              {busy && <div className="bubble teacher"><Waiting label="Thinking…" /></div>}
              <div ref={end} />
            </div>
            {error && <p className="error">{error}</p>}
            <form className="row" onSubmit={(e) => { e.preventDefault(); ask(); }}>
              <textarea
                className="grow"
                rows={2}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    ask();
                  }
                }}
                placeholder="e.g. Is this word correct here?"
                disabled={busy}
              />
              <button className="primary" type="submit" disabled={busy || !question.trim()}>Ask</button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
