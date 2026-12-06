import type { Lesson, Scenario } from './types';

export const SCENARIOS: Scenario[] = [
  {
    id: 'cafe',
    title: 'Ordering at a café',
    character: 'a friendly café staff member',
    setting: 'A small café in Seoul. The learner is at the counter.',
    goal: 'Order a drink and ask one simple question.',
  },
  {
    id: 'weekend',
    title: 'Planning the weekend',
    character: 'your girlfriend',
    setting: 'You are chatting by phone about the weekend.',
    goal: 'Suggest plans and agree on a time.',
  },
  {
    id: 'dinner',
    title: 'Dinner at home',
    character: 'your girlfriend',
    setting: 'You are cooking dinner together in the kitchen.',
    goal: 'Talk about what to eat and what you like.',
  },
  {
    id: 'taxi',
    title: 'Taxi ride',
    character: 'a taxi driver',
    setting: 'You have just got into a taxi in Seoul.',
    goal: 'Tell the driver where you are going and ask how long it takes.',
  },
  {
    id: 'day',
    title: 'How was your day?',
    character: 'your girlfriend',
    setting: 'It is evening and you have just got home.',
    goal: 'Share how your day went and ask about hers.',
  },
];

// The roleplay stays on the quest's topic, so it reinforces what was just learned.
// The conversation can drift from there.
export const scenarioFor = (lesson: Lesson, language: 'ko' | 'zh' = 'ko'): Scenario => ({
  id: 'lesson',
  title: `Talking about: ${lesson.pattern.english}`,
  character: language === 'zh' ? 'your friend' : 'your girlfriend',
  setting: `You are chatting together about "${lesson.pattern.english}" (${lesson.pattern.korean}).`,
  goal: `${lesson.learningUnit ? `${lesson.learningUnit.goal} ` : ''}Use "${lesson.pattern.korean}" naturally, then keep talking wherever the conversation goes.`,
});
