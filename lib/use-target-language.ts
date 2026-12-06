'use client';

import { useEffect, useState } from 'react';

export function useTargetLanguage(): 'ko' | 'zh' {
  const [language, setLanguage] = useState<'ko' | 'zh'>('ko');
  useEffect(() => {
    setLanguage(localStorage.getItem('korean-daily-tutor-language') === 'zh' ? 'zh' : 'ko');
  }, []);
  return language;
}
