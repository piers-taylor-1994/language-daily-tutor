'use client';

import { useCallback, useEffect, useState } from 'react';
import { CheckpointPhase } from '@/components/CheckpointPhase';
import { HelpChat } from '@/components/HelpChat';
import { Home } from '@/components/Home';
import { LessonPhase } from '@/components/LessonPhase';
import { NextPathways } from '@/components/NextPathways';
import { PatchNotesModal } from '@/components/PatchNotesModal';
import { PlacementPhase } from '@/components/PlacementPhase';
import { ReviewPhase } from '@/components/ReviewPhase';
import { RoleplayPhase } from '@/components/RoleplayPhase';
import { SetPracticePhase } from '@/components/SetPracticePhase';
import { SettingsMenu } from '@/components/SettingsMenu';
import { SummaryPhase } from '@/components/SummaryPhase';
import { Setup } from '@/components/Setup';
import { api, post } from '@/lib/api';
import { levelOf } from '@/lib/game';
import { scenarioFor } from '@/lib/scenarios';
import { dueCards } from '@/lib/srs';
import { hasTargetScript, languageDefinition, languageDirection, languageGreeting } from '@/lib/languages';
import type { LanguageCode } from '@/lib/languages';
import { pathStatus } from '@/lib/path';
import { setPreferredRate, setPreferredVoice } from '@/lib/speech';
import { DEFAULT_LEARNER_APPEARANCE, effectiveLearnerArtAppearance, type LearnerSpriteAppearance } from '@/lib/user-sprite';
import { writeStoredLanguage } from '@/lib/use-target-language';
import type { ChatTurn, DeckCard, DrillResult, Lesson, MessageFeedback, PathwayOption, Phrase, PracticeSet, Progress, Scenario, Stage } from '@/lib/types';

type View = 'home' | 'review' | 'lesson' | 'roleplay' | 'summary' | 'set' | 'pathways' | 'checkpoint';

type PathwayData = {
  language: LanguageCode;
  routeTitle: string;
  learnedCount: number;
  dueCount: number;
  pathways: PathwayOption[];
};

const STEPS: { id: Exclude<View, 'home' | 'set'>; label: string; minutes: number }[] = [
  { id: 'review', label: 'Warm-up', minutes: 3 },
  { id: 'lesson', label: 'New quest', minutes: 5 },
  { id: 'roleplay', label: 'Roleplay', minutes: 7 },
  { id: 'summary', label: 'Feedback', minutes: 2 },
];

type SessionData = {
  due?: DeckCard[];
  sessionId?: string;
  repeatBlock?: string;
  lesson?: Lesson;
  drills?: DrillResult;
  scenario?: Scenario;
  transcript?: ChatTurn[];
  feedbacks?: MessageFeedback[];
  practiceWords?: Phrase[];
  practiceSet?: PracticeSet;
};

type PendingPathwaySetup = { pathway: PathwayOption; stageId: string };

function newSessionId() {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export default function Page() {
  const [progress, setProgress] = useState<Progress | null>(null);
  const [stages, setStages] = useState<Stage[]>([]);
  const [view, setView] = useState<View>('home');
  const [session, setSession] = useState<SessionData>({});
  const [error, setError] = useState('');
  const [pathwayData, setPathwayData] = useState<PathwayData | null>(null);
  const [pathwayLoading, setPathwayLoading] = useState(false);
  const [pathwayError, setPathwayError] = useState('');
  const [pathwayRequest, setPathwayRequest] = useState('');
  const [startingPathwayId, setStartingPathwayId] = useState<string | null>(null);
  const [pendingPathwaySetup, setPendingPathwaySetup] = useState<PendingPathwaySetup | null>(null);
  const [userSprite, setUserSprite] = useState<LearnerSpriteAppearance | null>(null);

  const refresh = useCallback(async () => {
    const next = await api<Progress>('/api/progress');
    writeStoredLanguage(next.settings.targetLanguage);
    setProgress(next);
    if (!next.setupComplete) {
      setStages([]);
      return next;
    }
    const course = await api<{ stages: Stage[] }>('/api/curriculum');
    setStages(course.stages);
    return next;
  }, []);

  useEffect(() => {
    refresh().catch((e) => setError((e as Error).message));
  }, [refresh]);

  useEffect(() => {
    let active = true;
    api<LearnerSpriteAppearance>('/api/user-sprite')
      .then((saved) => {
        if (active) setUserSprite(saved);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (progress) {
      document.documentElement.dir = languageDirection(progress.settings.targetLanguage);
      setPreferredVoice(progress.settings.speechVoice);
      setPreferredRate(progress.settings.speechRate);
    }
  }, [progress]);

  async function startSession() {
    setError('');
    try {
      const current = await refresh();
      const due = dueCards(current.deck);
      setSession({ due, sessionId: newSessionId() });
      setView(due.length ? 'review' : 'lesson');
    } catch (e) {
      setError((e as Error).message);
    }
  }

  function startCheckpoint() {
    setError('');
    setSession({});
    setView('checkpoint');
  }

  function practiceCheckpointSet(set: PracticeSet) {
    setError('');
    setSession({ practiceWords: set.words, practiceSet: set });
    setView('set');
  }

  async function generatePathwayIdeas(request = pathwayRequest) {
    if (pendingPathwaySetup) {
      setPathwayError('Finish preparing the selected pathway before generating another set of ideas.');
      return;
    }
    setPathwayLoading(true);
    setPathwayError('');
    try {
      const result = await post<PathwayData>('/api/pathways', { request: request.trim() });
      setPathwayData(result);
    } catch (e) {
      setPathwayError((e as Error).message);
    } finally {
      setPathwayLoading(false);
    }
  }

  function openPathways() {
    if (!progress) return;
    const status = pathStatus(stages, progress.pieces);
    setPathwayData({
      language: progress.settings.targetLanguage,
      routeTitle: status.current?.title ?? 'Your learning path',
      learnedCount: status.current?.blocks.length ?? 0,
      dueCount,
      pathways: [],
    });
    setPathwayRequest('');
    setPathwayError('');
    setPendingPathwaySetup(null);
    setView('pathways');
    void generatePathwayIdeas('');
  }

  async function choosePathway(pathway: PathwayOption) {
    setStartingPathwayId(pathway.id);
    setPathwayError('');
    let stageSaved = false;
    try {
      const samePendingPathway = pendingPathwaySetup
        && pendingPathwaySetup.pathway.id === pathway.id
        && JSON.stringify(pendingPathwaySetup.pathway) === JSON.stringify(pathway);
      let stageId = samePendingPathway ? pendingPathwaySetup.stageId : '';
      stageSaved = Boolean(stageId);
      if (!stageId) {
        const selected = await post<{ stageId: string }>('/api/curriculum', {
          action: 'choose',
          route: {
            title: pathway.title,
            summary: pathway.summary,
            blocks: pathway.blocks,
            units: pathway.units.map(({ title, goal, blocks }) => ({ title, goal, blocks })),
          },
        });
        stageId = selected.stageId;
        stageSaved = true;
        setPendingPathwaySetup({ pathway, stageId });
      }
      await post('/api/lesson-set', { stageId, examples: pathway.examples });
      await refresh();
      setView('home');
      setPathwayData(null);
      setPendingPathwaySetup(null);
    } catch (e) {
      setPathwayError(stageSaved
        ? `The pathway is saved, but its full lesson set was not finished. Retry this pathway to resume preparation. ${(e as Error).message}`
        : (e as Error).message);
    } finally {
      setStartingPathwayId(null);
    }
  }

  function repeatLesson(target: string) {
    setError('');
    setSession({ repeatBlock: target });
    setView('lesson');
  }

  function practiceWordSet(words: Phrase[]) {
    setError('');
    setSession({ practiceWords: words });
    setView('set');
  }

  async function recordPracticeActivity() {
    try {
      const updated = await post<Progress>('/api/progress', { action: 'activity' });
      setProgress(updated);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function lessonDone(lesson: Lesson, drills: DrillResult) {
    setError('');
    try {
      if (!session.repeatBlock) {
        // Only normal lessons update the learner's deck and path progress.
        if (drills.mastery === 'ready') {
          await post('/api/progress', {
            action: 'add-cards',
            source: 'lesson',
            cards: [{ ...lesson.pattern }],
            sessionId: session.sessionId,
          });
        }
        if (drills.learned.length) {
          await post('/api/progress', { action: 'add-cards', source: 'game', cards: drills.learned, sessionId: session.sessionId });
        }
        if (drills.mastery === 'ready' && lesson.mode === 'intro' && lesson.block) {
          await post('/api/progress', { action: 'add-piece', target: lesson.block.target });
        }
      }
      setSession((s) => ({ ...s, lesson, drills, scenario: scenarioFor(lesson, progress?.settings.targetLanguage) }));
      setView('roleplay');
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function roleplayDone(transcript: ChatTurn[], feedbacks: MessageFeedback[]) {
    setSession((s) => ({ ...s, transcript, feedbacks }));
    // Sentences the learner produced correctly are things they know, so they join the library.
    // Summary suggestions are not added, since the learner did not say them.
    const produced = feedbacks
      .filter((f) => f.ok && f.said && f.english && hasTargetScript(f.said, progress?.settings.targetLanguage))
      .map((f) => ({ target: f.said as string, english: f.english as string }));
    if (produced.length && !session.repeatBlock) {
      try {
        await post('/api/progress', { action: 'add-cards', source: 'roleplay', cards: produced, sessionId: session.sessionId });
      } catch (e) {
        setError((e as Error).message);
      }
    }
    setView('summary');
  }

  async function finish() {
    setSession({});
    setView('home');
    await refresh().catch((e) => setError((e as Error).message));
  }

  const dueCount = progress ? dueCards(progress.deck, undefined, Infinity).length : 0;
  const inSession = view !== 'home';
  const showStepper = inSession && view !== 'set' && view !== 'pathways' && view !== 'checkpoint';
  const stepIndex = STEPS.findIndex((s) => s.id === view);
  // Nothing was due, so the warm-up was skipped and must not look completed.
  const warmupSkipped = session.due !== undefined && session.due.length === 0;
  const strict = progress?.settings.strict ?? false;

  return (
    <main className="wrap">
      <header className="top">
        <div>
          <h1>{progress ? `${languageDefinition(progress.settings.targetLanguage).name} Daily Tutor` : 'Language Daily Tutor'}</h1>
          <p className="muted small">
            {progress ? languageGreeting(progress.settings.targetLanguage) : ''} {progress && <span className="pill">Lv {levelOf(progress.xp)}</span>}
          </p>
        </div>
        <div className="top-actions">
          <HelpChat />
          <SettingsMenu
            progress={progress}
            onProgressChange={setProgress}
            userSprite={userSprite}
            onUserSpriteChange={setUserSprite}
          />
          {inSession && <button type="button" className="ghost" onClick={view === 'pathways' ? () => setView('home') : finish}>{view === 'pathways' ? 'Back' : 'Leave'}</button>}
        </div>
      </header>

      <PatchNotesModal />

      {showStepper && (
        <ol className="stepper">
          {STEPS.map((step, i) => (
            <li key={step.id} className={step.id === 'review' && warmupSkipped ? 'skipped' : i < stepIndex ? 'done' : i === stepIndex ? 'current' : ''}>
              <span>{step.label}</span>
              <small>{step.id === 'review' && warmupSkipped ? 'none due' : `${step.minutes} min`}</small>
            </li>
          ))}
        </ol>
      )}

      {error && <p className="error banner">{error}</p>}

      {view === 'home' && progress && (
        !progress.setupComplete ? <Setup onComplete={async (configured) => {
          setProgress(configured);
          if (configured.placementComplete) {
            const course = await api<{ stages: Stage[] }>('/api/curriculum');
            setStages(course.stages);
          }
        }} /> :
        !progress.placementComplete ? <PlacementPhase
          language={progress.settings.targetLanguage}
          onComplete={(configured, course) => {
            setProgress(configured);
            setStages(course);
          }}
        /> :
        <Home
          progress={progress}
          stages={stages}
          dueCount={dueCount}
          onStart={startSession}
          onStartCheckpoint={startCheckpoint}
          onChoosePathway={openPathways}
          onProgressChange={setProgress}
          onRefresh={refresh}
          onRepeatLesson={repeatLesson}
          onPracticeSet={practiceWordSet}
        />
      )}
      {view === 'pathways' && pathwayData && (
        <NextPathways
          language={pathwayData.language}
          routeTitle={pathwayData.routeTitle}
          learnedCount={pathwayData.learnedCount}
          dueCount={pathwayData.dueCount}
          pathways={pathwayData.pathways}
          loading={pathwayLoading}
          error={pathwayError}
          request={pathwayRequest}
          onRequestChange={setPathwayRequest}
          onGenerate={() => void generatePathwayIdeas()}
          onStart={choosePathway}
          retryPathway={pendingPathwaySetup?.pathway ?? null}
          startingId={startingPathwayId}
          onPractise={() => void startSession()}
        />
      )}
      {view === 'home' && !progress && !error && <p className="muted">Loading…</p>}

      {view === 'review' && session.due && progress && (
        <ReviewPhase cards={session.due} deck={progress.deck} strict={strict} onDone={() => setView('lesson')} />
      )}
      {view === 'lesson' && <LessonPhase strict={strict} repeatBlock={session.repeatBlock} onDone={lessonDone} onActivity={recordPracticeActivity} />}
      {view === 'checkpoint' && progress && (
        <CheckpointPhase
          language={progress.settings.targetLanguage}
          strict={strict}
          onProgressChange={setProgress}
          onPracticeSet={practiceCheckpointSet}
          onDone={finish}
        />
      )}
      {view === 'set' && session.practiceWords && progress && (
        <SetPracticePhase
          words={session.practiceWords}
          initialSet={session.practiceSet}
          distractors={[...progress.deck, ...progress.pieces]}
          language={progress.settings.targetLanguage}
          strict={strict}
          onDone={finish}
          onActivity={recordPracticeActivity}
        />
      )}
      {view === 'roleplay' && session.lesson && session.scenario && progress && (
        <RoleplayPhase
          language={progress.settings.targetLanguage}
          pattern={session.lesson.pattern}
          scenario={session.scenario}
          learnerAppearance={effectiveLearnerArtAppearance(
            userSprite ?? DEFAULT_LEARNER_APPEARANCE,
            progress.settings.targetLanguage,
            levelOf(progress.xp),
          )}
          tutorSpeechEnabled={progress.settings.tutorSpeechEnabled}
          learnerSpeechEnabled={progress.settings.learnerSpeechEnabled}
          learnerSpeechVoice={progress.settings.learnerSpeechVoice}
          learnerSpeechRate={progress.settings.learnerSpeechRate}
          onDone={roleplayDone}
        />
      )}
      {view === 'summary' && session.lesson && session.drills && session.transcript && session.feedbacks && (
        <SummaryPhase
          mode={session.lesson.mode}
          pattern={session.lesson.pattern}
          transcript={session.transcript}
          feedbacks={session.feedbacks}
          drills={session.drills}
          repeat={!!session.repeatBlock}
          sessionId={session.sessionId}
          onFinish={finish}
        />
      )}
    </main>
  );
}
