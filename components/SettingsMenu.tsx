'use client';

import { useEffect, useRef, useState } from 'react';
import { languageName } from '@/lib/languages';
import { sfxEnabled, setSfxEnabled } from '@/lib/sfx';
import { applyTheme, currentTheme, type Theme } from '@/lib/theme';
import type { Progress } from '@/lib/types';
import type { LearnerSpriteAppearance } from '@/lib/user-sprite';
import { CheckpointSettingsPanel } from './CheckpointSettings';
import { MySpriteSettings } from './MySpriteSettings';
import { VoiceSettingsContent } from './VoiceSettings';

type SettingsTab = 'voice' | 'sprite' | 'checkpoints' | 'appearance';

type TabDefinition = {
  id: SettingsTab;
  icon: string;
  label: string;
};

const ALL_TABS: TabDefinition[] = [
  { id: 'voice', icon: '🔊', label: 'Voice' },
  { id: 'sprite', icon: '🎭', label: 'Sprite' },
  { id: 'checkpoints', icon: '🎯', label: 'Checkpoints' },
  { id: 'appearance', icon: '🎨', label: 'Appearance' },
];

const APPEARANCE_TAB = ALL_TABS[ALL_TABS.length - 1];
const SETTINGS_TAB_STORAGE_KEY = 'settings-tab';

function storedSettingsTab(): SettingsTab | null {
  try {
    const value = localStorage.getItem(SETTINGS_TAB_STORAGE_KEY);
    return ALL_TABS.some((item) => item.id === value) ? value as SettingsTab : null;
  } catch {
    return null;
  }
}

function saveSettingsTab(tab: SettingsTab) {
  try {
    localStorage.setItem(SETTINGS_TAB_STORAGE_KEY, tab);
  } catch {
    // Storage can be blocked; the selected tab still works for this page view.
  }
}

type Props = {
  progress?: Progress | null;
  onProgressChange?: (progress: Progress) => void;
  userSprite?: LearnerSpriteAppearance | null;
  onUserSpriteChange?: (appearance: LearnerSpriteAppearance) => void;
};

export function SettingsMenu({ progress, onProgressChange, userSprite, onUserSpriteChange }: Props) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<SettingsTab>('appearance');
  const [theme, setTheme] = useState<Theme>('light');
  const [sound, setSound] = useState(true);

  const tabRefs = useRef<Record<SettingsTab, HTMLButtonElement | null>>({
    voice: null,
    sprite: null,
    checkpoints: null,
    appearance: null,
  });

  const canUseProgress = Boolean(progress?.setupComplete && onProgressChange);
  const tabs = canUseProgress ? ALL_TABS : [APPEARANCE_TAB];

  useEffect(() => {
    if (!open) return;
    setTheme(currentTheme());
    setSound(sfxEnabled());
    const stored = storedSettingsTab();
    if (stored && tabs.some((item) => item.id === stored)) setTab(stored);
  }, [open, canUseProgress]);

  useEffect(() => {
    if (!tabs.some((item) => item.id === tab)) setTab('appearance');
  }, [canUseProgress, tab]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const activeTab = tabs.find((item) => item.id === tab) ?? APPEARANCE_TAB;

  function openSettings() {
    const stored = storedSettingsTab();
    if (stored && tabs.some((item) => item.id === stored)) setTab(stored);
    setOpen(true);
  }

  function selectTab(next: SettingsTab) {
    setTab(next);
    saveSettingsTab(next);
  }

  function chooseTheme(next: Theme) {
    setTheme(next);
    applyTheme(next);
  }

  function toggleSound() {
    const next = !sound;
    setSfxEnabled(next);
    setSound(next);
  }

  function onTabKeyDown(event: React.KeyboardEvent<HTMLButtonElement>, index: number) {
    let nextIndex: number | null = null;
    if (event.key === 'ArrowDown' || event.key === 'ArrowRight') nextIndex = (index + 1) % tabs.length;
    else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') nextIndex = (index - 1 + tabs.length) % tabs.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = tabs.length - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    const nextTab = tabs[nextIndex].id;
    selectTab(nextTab);
    tabRefs.current[nextTab]?.focus();
  }

  const languageLabel = progress ? languageName(progress.settings.targetLanguage) : 'Language Daily Tutor';

  return (
    <>
      <button className="icon-btn" onClick={openSettings} aria-label="Open settings" title="Settings">⚙️</button>
      {open && (
        <div className="modal-backdrop" onClick={() => setOpen(false)}>
          <div className={`modal settings-modal${activeTab.id === 'sprite' ? ' settings-modal-sprite' : ''}`} role="dialog" aria-modal="true" aria-labelledby="settings-modal-title" onClick={(e) => e.stopPropagation()}>
            <div className="panel-head">
              <div>
                <h2 id="settings-modal-title">Settings</h2>
                <p className="muted small">Playback, sprite, checkpoints, and appearance for {languageLabel}.</p>
              </div>
              <button className="icon-btn" onClick={() => setOpen(false)} aria-label="Close settings" title="Close">✕</button>
            </div>

            <div className="settings-modal-body">
              <div className="settings-tabs" role="tablist" aria-orientation="vertical" aria-label="Settings sections">
                {tabs.map((item, index) => {
                  const isSelected = activeTab.id === item.id;
                  return (
                    <button
                      key={item.id}
                      ref={(node) => { tabRefs.current[item.id] = node; }}
                      type="button"
                      role="tab"
                      id={`settings-tab-${item.id}`}
                      aria-selected={isSelected}
                      aria-controls={`settings-panel-${item.id}`}
                      tabIndex={isSelected ? 0 : -1}
                      className="settings-tab"
                      onClick={() => selectTab(item.id)}
                      onKeyDown={(event) => onTabKeyDown(event, index)}
                    >
                      <span className="settings-tab-icon" aria-hidden="true">{item.icon}</span>
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>

              <div
                className="settings-panel"
                role="tabpanel"
                id={`settings-panel-${activeTab.id}`}
                aria-labelledby={`settings-tab-${activeTab.id}`}
                tabIndex={0}
              >
                {activeTab.id === 'voice' && progress && onProgressChange && (
                  <>
                    <div className="settings-section-head">
                      <h2>Playback voice</h2>
                      <p className="muted small">Pick a voice and speed to hear a preview for {languageName(progress.settings.targetLanguage)}.</p>
                    </div>
                    <VoiceSettingsContent progress={progress} onProgressChange={onProgressChange} />
                  </>
                )}

                {activeTab.id === 'sprite' && progress && onProgressChange && (
                  <MySpriteSettings
                    progress={progress}
                    onProgressChange={onProgressChange}
                    appearance={userSprite}
                    onAppearanceChange={onUserSpriteChange}
                  />
                )}

                {activeTab.id === 'checkpoints' && progress && onProgressChange && (
                  <>
                    <div className="settings-section-head">
                      <h2>Checkpoints</h2>
                      <p className="muted small">Quick hard-recall checks from your saved words and phrases.</p>
                    </div>
                    <CheckpointSettingsPanel progress={progress} onProgressChange={onProgressChange} inputId="settings-checkpoint-every" />
                  </>
                )}

                {activeTab.id === 'appearance' && (
                  <>
                    <div className="settings-section-head">
                      <h2>Appearance</h2>
                      <p className="muted small">Control the look and sound of the app on this device.</p>
                    </div>
                    <div className="settings-pref-list">
                      <label className="switch-row">
                        <input type="checkbox" checked={theme === 'dark'} onChange={(e) => chooseTheme(e.target.checked ? 'dark' : 'light')} />
                        <span>
                          <strong>Dark mode</strong>
                          <span className="muted small"> Use the darker palette for lessons and menus.</span>
                        </span>
                      </label>
                      <label className="switch-row">
                        <input type="checkbox" checked={sound} onChange={toggleSound} />
                        <span>
                          <strong>Sound effects</strong>
                          <span className="muted small"> Play chimes and effects during lessons.</span>
                        </span>
                      </label>
                    </div>
                  </>
                )}
              </div>
            </div>

            <div className="settings-modal-footer">
              <button className="primary" onClick={() => setOpen(false)}>Done</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
