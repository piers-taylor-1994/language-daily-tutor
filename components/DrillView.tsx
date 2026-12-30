'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { languageDefinition, languageInputPlaceholder, languageName, type LanguageCode } from '@/lib/languages';
import { shuffle } from '@/lib/normalize';
import { speakLanguage } from '@/lib/speech';
import type { Drill, DrillKind } from '@/lib/types';
import { Waiting } from './Waiting';

type Props = {
  drill: Drill;
  kind: DrillKind;
  strict: boolean;
  locked: boolean;
  checking: boolean;
  language: LanguageCode;
  onSubmit: (guess: string) => void;
};

export function DrillView({ drill, kind, strict, locked, checking, language, onSubmit }: Props) {
  const [typed, setTyped] = useState('');
  const [picked, setPicked] = useState<number[]>([]);
  const tiles = useMemo(() => shuffle(drill.answer.split(/\s+/).filter(Boolean)), [drill.answer]);

  if (kind === 'translate' || kind === 'listen') {
    return (
      <EnglishTranslationDrill
        drill={drill}
        kind={kind}
        strict={strict}
        locked={locked}
        checking={checking}
        language={language}
        onSubmit={onSubmit}
      />
    );
  }

  if (kind === 'picture' || kind === 'choose') {
    return (
      <div className="drill">
        {kind === 'picture' ? (
          <>
            {drill.emoji && <div className="emoji-big">{drill.emoji}</div>}
            <p className="prompt">{drill.prompt}</p>
            {!strict && drill.hint && <p className="mnemonic">🧠 {drill.hint}</p>}
          </>
        ) : (
          <p className="prompt">{drill.prompt}</p>
        )}
        <div className="choices">
          {drill.choices.map((choice) => (
            <button key={choice} className="choice" disabled={locked} onClick={() => onSubmit(choice)}>
              {choice}
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (kind === 'build') {
    const guess = picked.map((i) => tiles[i]).join(languageDefinition(language).wordSpacing === 'none' ? '' : ' ');
    return (
      <div className="drill">
        <p className="prompt">{drill.prompt}</p>
        {!strict && drill.hint && <p className="hint">{drill.hint}</p>}
        <div className="tray">
          {picked.length === 0 && <span className="muted small">Tap the words in order</span>}
          {picked.map((i, n) => (
            <button key={n} className="tile used" disabled={locked} onClick={() => setPicked(picked.filter((_, k) => k !== n))}>
              {tiles[i]}
            </button>
          ))}
        </div>
        <div className="tiles">
          {tiles.map((word, i) => (
            <button key={i} className="tile" disabled={locked || picked.includes(i)} onClick={() => setPicked([...picked, i])}>
              {word}
            </button>
          ))}
        </div>
        <div className="row">
          <button onClick={() => setPicked([])} disabled={locked || picked.length === 0}>Clear</button>
          <button className="primary grow" disabled={locked || picked.length === 0} onClick={() => onSubmit(guess)}>Check</button>
        </div>
      </div>
    );
  }

  // Typed levels: typeHint, typeStrict, script
  return (
    <form
      className="drill"
      onSubmit={(e) => {
        e.preventDefault();
        if (typed.trim()) onSubmit(typed);
      }}
    >
      {kind === 'script' ? (
        <>
          <p className="prompt">{drill.prompt}</p>
          {drill.romanization && <div className="romanization big">{drill.romanization}</div>}
        </>
      ) : (
        <>
          <p className="prompt">{drill.prompt}</p>
          {kind === 'typeHint' && !strict && drill.hint && <p className="hint">{drill.hint}</p>}
        </>
      )}
      <div className="row">
        <input
          className="grow"
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          placeholder={kind === 'script' ? languageInputPlaceholder(language) : `Type in ${languageName(language)}`}
          dir={languageDefinition(language).direction}
          disabled={locked}
          autoFocus
        />
        <button type="submit" className="primary" disabled={locked || !typed.trim()}>Check</button>
      </div>
      {checking && <div className="checking-answer"><Waiting label={`Checking your ${languageName(language)}…`} /></div>}
    </form>
  );
}

function EnglishTranslationDrill({ drill, kind, locked, checking, language, onSubmit }: Props) {
  const [typed, setTyped] = useState('');
  const [subtitles, setSubtitles] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const autoplayed = useRef(false);
  const source = drill.sentence ?? '';
  const direction = languageDefinition(language).direction;

  function play() {
    setError('');
    setStatus('');
    speakLanguage(source, language, setError, setStatus);
  }

  useEffect(() => {
    if (kind !== 'listen' || autoplayed.current || !source) return;
    autoplayed.current = true;
    speakLanguage(source, language, setError, setStatus);
  }, [kind, language, source]);

  return (
    <form
      className="drill"
      onSubmit={(e) => {
        e.preventDefault();
        if (typed.trim()) onSubmit(typed);
      }}
    >
      <p className="prompt">
        {drill.prompt || (kind === 'translate' ? 'Translate the sentence into English.' : 'Listen and type the English meaning.')}
      </p>
      {kind === 'translate' && source && (
        <div className="sentence-card">
          <div className="target-big" lang={language} dir={direction}>{source}</div>
        </div>
      )}
      {kind === 'listen' && (
        <div className="listen-card">
          <div className="row listen-actions">
            <button type="button" className="primary listen-play" onClick={play} disabled={locked || !source}>
              🔊 Play again
            </button>
            <button type="button" className="ghost" onClick={() => setSubtitles((value) => !value)}>
              {subtitles ? 'Hide subtitles' : 'Show subtitles'}
            </button>
          </div>
          {subtitles && source && (
            <div className="target-big listen-subtitle" lang={language} dir={direction}>{source}</div>
          )}
          {status && <span className="muted small" role="status">{status}</span>}
          {error && <span className="speech-error" role="alert">{error}</span>}
        </div>
      )}
      <div className="row">
        <input
          className="grow"
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          placeholder="Type in English"
          dir="ltr"
          disabled={locked}
          autoFocus
        />
        <button type="submit" className="primary" disabled={locked || !typed.trim()}>Check</button>
      </div>
      {checking && <div className="checking-answer"><Waiting label="Checking your translation…" /></div>}
    </form>
  );
}
