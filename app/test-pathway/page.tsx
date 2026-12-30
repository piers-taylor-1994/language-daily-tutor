'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { SettingsMenu } from '@/components/SettingsMenu';
import { NextPathways } from '@/components/NextPathways';
import { Waiting } from '@/components/Waiting';
import { post } from '@/lib/api';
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

  const load = useCallback(async (topic = '') => {
    setLoading(true);
    setError('');
    try {
      setData(await post<TestPathwayResponse>('/api/test-pathway', { request: topic }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <main className="wrap">
      <header className="top">
        <div>
          <h1>Next pathways · Test page</h1>
          <p className="muted small">
            AI-generated offers using your active language and learning history. The preview simulates finishing your active routes; nothing here changes your course.
          </p>
        </div>
        <div className="top-actions">
          <SettingsMenu />
          <button type="button" className="ghost" onClick={() => router.push('/')}>Back to app</button>
        </div>
      </header>

      {!data && loading && (
        <section className="panel center">
          <Waiting label="Generating pathway ideas…" />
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
          onGenerate={() => void load(request)}
        />
      )}
    </main>
  );
}
