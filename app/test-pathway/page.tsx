'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Controls } from '@/components/Controls';
import { NextPathways } from '@/components/NextPathways';
import { Waiting } from '@/components/Waiting';
import { api } from '@/lib/api';
import type { LanguageCode } from '@/lib/languages';
import type { PathwayOption } from '@/lib/types';

type TestPathwayResponse = {
  language: LanguageCode;
  routeTitle: string;
  learnedCount: number;
  dueCount: number;
  pathways: PathwayOption[];
};

export default function TestPathwayPage() {
  const router = useRouter();
  const [data, setData] = useState<TestPathwayResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [request, setRequest] = useState('');
  const [startingId, setStartingId] = useState<string | null>(null);
  const [chosen, setChosen] = useState<PathwayOption | null>(null);
  const [notice, setNotice] = useState('');

  const load = useCallback(async (simulateWait = false) => {
    setLoading(true);
    setError('');
    setChosen(null);
    setNotice('');
    try {
      if (simulateWait) await new Promise((resolve) => setTimeout(resolve, 700));
      setData(await api<TestPathwayResponse>('/api/test-pathway'));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function start(pathway: PathwayOption) {
    setStartingId(pathway.id);
    setChosen(null);
    setNotice('');
    setTimeout(() => {
      setStartingId(null);
      setChosen(pathway);
    }, 700);
  }

  return (
    <main className="wrap">
      <header className="top">
        <div>
          <h1>Next pathways · Test page</h1>
          <p className="muted small">
            Hardcoded sample pathways from /api/test-pathway. Nothing here saves to your course.
          </p>
        </div>
        <div className="top-actions">
          <Controls />
          <button className="link" onClick={() => router.push('/')}>Back to app</button>
        </div>
      </header>

      {chosen && (
        <p className="rule">
          ✓ <strong>{chosen.theme}</strong> chosen — in the real app this saves the pathway and returns Home.
        </p>
      )}
      {notice && <p className="muted small">{notice}</p>}

      {!data && loading && (
        <section className="panel center">
          <Waiting label="Loading sample pathways…" />
        </section>
      )}

      {!data && !loading && error && (
        <section className="panel center">
          <p className="error">{error}</p>
          <button className="primary" onClick={() => load()}>Try again</button>
        </section>
      )}

      {data && (
        <NextPathways
          language={data.language}
          routeTitle={data.routeTitle}
          learnedCount={data.learnedCount}
          dueCount={data.dueCount}
          pathways={data.pathways}
          loading={loading}
          error={error}
          request={request}
          onRequestChange={setRequest}
          onGenerate={() => load(true)}
          onStart={start}
          startingId={startingId}
          onPractise={() => setNotice('In the real app this starts today’s reviews and a puzzle lesson.')}
        />
      )}
    </main>
  );
}
