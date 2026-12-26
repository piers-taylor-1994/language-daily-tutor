import { NextResponse } from 'next/server';
import { readProgress } from '@/lib/progress';
import { readStages } from '@/lib/curriculum-file';
import { pathStatus } from '@/lib/path';
import { dueCards } from '@/lib/srs';
import type { Block, PathwayOption } from '@/lib/types';

export const runtime = 'nodejs';

const block = (target: string, english: string, kind: Block['kind'], emoji: string, romanization: string): Block => ({
  target,
  english,
  kind,
  emoji,
  romanization,
});

const PATHWAYS: PathwayOption[] = [
  {
    id: 'pathway-1',
    theme: 'Food & daily life',
    emoji: '🍜',
    title: 'Kitchen Korean',
    summary: 'Order, cook, and share a meal with confidence.',
    units: [
      { emoji: '🥢', title: 'Ordering', goal: 'Ask for a dish and say what you want.', blocks: ['주문', '메뉴', '하나', '주세요'] },
      { emoji: '🍚', title: 'At the table', goal: 'Talk about what you are eating and how it tastes.', blocks: ['밥', '국', '맛있어', '매워'] },
      { emoji: '🛒', title: 'Shopping', goal: 'Buy ingredients and ask for prices.', blocks: ['시장', '얼마', '비싸', '싸'] },
      { emoji: '🧾', title: 'Paying', goal: 'Finish a meal and pay the bill.', blocks: ['계산', '카드', '현금', '고마워'] },
    ],
    blocks: [
      block('주문', 'to order', 'verb', '📝', 'jumun'),
      block('메뉴', 'menu', 'noun', '📋', 'menyu'),
      block('하나', 'one', 'noun', '1️⃣', 'hana'),
      block('주세요', 'please give me', 'form', '🙏', 'juseyo'),
      block('밥', 'rice / meal', 'noun', '🍚', 'bap'),
      block('국', 'soup', 'noun', '🍲', 'guk'),
      block('맛있어', 'delicious (casual)', 'word', '😋', 'masisseo'),
      block('매워', 'spicy (casual)', 'word', '🌶️', 'maewo'),
      block('시장', 'market', 'noun', '🏪', 'sijang'),
      block('얼마', 'how much', 'word', '💰', 'eolma'),
      block('비싸', 'expensive (casual)', 'word', '💸', 'bissa'),
      block('싸', 'cheap (casual)', 'word', '🪙', 'ssa'),
      block('계산', 'bill / payment', 'noun', '🧾', 'gyesan'),
      block('카드', 'card', 'noun', '💳', 'kadeu'),
      block('현금', 'cash', 'noun', '💵', 'hyeongeum'),
      block('고마워', 'thanks (casual)', 'word', '🙌', 'gomawo'),
    ],
  },
  {
    id: 'pathway-2',
    theme: 'Plans & time',
    emoji: '🗓️',
    title: 'Weekend Plans',
    summary: 'Invite a friend and agree on a time and place.',
    units: [
      { emoji: '🕐', title: 'Asking when', goal: 'Ask when something happens.', blocks: ['언제', '몇 시', '오늘', '내일'] },
      { emoji: '📅', title: 'Making plans', goal: 'Suggest something to do together.', blocks: ['주말', '약속', '만나', '같이'] },
      { emoji: '📍', title: 'Meeting up', goal: 'Say where to meet and confirm.', blocks: ['어디', '여기', '거기', '도착'] },
      { emoji: '🎉', title: 'Weekend fun', goal: 'Talk about what you did and how it was.', blocks: ['놀다', '영화', '커피', '좋았어'] },
    ],
    blocks: [
      block('언제', 'when', 'word', '⏰', 'eonje'),
      block('몇 시', 'what time', 'word', '🕐', 'myeot si'),
      block('오늘', 'today', 'word', '📆', 'oneul'),
      block('내일', 'tomorrow', 'word', '🌅', 'naeil'),
      block('주말', 'weekend', 'noun', '🗓️', 'jumal'),
      block('약속', 'plan / appointment', 'noun', '🤝', 'yaksok'),
      block('만나', 'meet (stem)', 'stem', '👋', 'manna'),
      block('같이', 'together', 'word', '👫', 'gachi'),
      block('어디', 'where', 'word', '📍', 'eodi'),
      block('여기', 'here', 'word', '👇', 'yeogi'),
      block('거기', 'there', 'word', '👉', 'geogi'),
      block('도착', 'arrival / arrive', 'noun', '🏁', 'dochak'),
      block('놀다', 'to hang out / play', 'verb', '🎮', 'nolda'),
      block('영화', 'movie', 'noun', '🎬', 'yeonghwa'),
      block('커피', 'coffee', 'noun', '☕', 'keopi'),
      block('좋았어', 'was good (casual past)', 'word', '👍', 'johasseo'),
    ],
  },
  {
    id: 'pathway-3',
    theme: 'Feelings & opinions',
    emoji: '💬',
    title: 'Say How You Feel',
    summary: 'Describe moods and react to the people around you.',
    units: [
      { emoji: '😊', title: 'Happy & sad', goal: 'Say how you feel today.', blocks: ['기뻐', '슬퍼', '기분', '좋아'] },
      { emoji: '😮', title: 'Surprised', goal: 'React to news and surprises.', blocks: ['진짜', '놀라', '대박', '정말'] },
      { emoji: '❤️', title: 'Liking', goal: 'Say what you like and dislike.', blocks: ['싫어', '좋아하', '제일', '취향'] },
      { emoji: '🙏', title: 'Sorry & thanks', goal: 'Be kind, apologise, and show care.', blocks: ['미안', '괜찮아', '걱정', '힘내'] },
    ],
    blocks: [
      block('기뻐', 'happy (casual)', 'word', '😊', 'gippeo'),
      block('슬퍼', 'sad (casual)', 'word', '😢', 'seulpeo'),
      block('기분', 'mood', 'noun', '🌤️', 'gibun'),
      block('좋아', 'good / like (casual)', 'word', '👍', 'joa'),
      block('진짜', 'really / for real', 'word', '😲', 'jinjja'),
      block('놀라', 'surprised (stem)', 'stem', '😮', 'nolla'),
      block('대박', 'awesome / wow', 'word', '🤯', 'daebak'),
      block('정말', 'really', 'word', '❗', 'jeongmal'),
      block('싫어', 'dislike (casual)', 'word', '👎', 'sireo'),
      block('좋아하', 'like (stem)', 'stem', '❤️', 'joaha'),
      block('제일', 'most', 'word', '🥇', 'jeil'),
      block('취향', 'taste / preference', 'noun', '🎯', 'chwihyang'),
      block('미안', 'sorry', 'word', '🙇', 'mian'),
      block('괜찮아', 'it’s okay', 'word', '👌', 'gwaenchana'),
      block('걱정', 'worry', 'noun', '😟', 'geokjeong'),
      block('힘내', 'cheer up', 'word', '💪', 'himnae'),
    ],
  },
];

export async function GET() {
  const progress = await readProgress();
  const stages = await readStages(progress.settings.targetLanguage);
  const status = pathStatus(stages, progress.pieces);
  const blocks = status.current?.blocks ?? [];
  return NextResponse.json({
    language: 'ko',
    routeTitle: status.current?.title ?? 'Starter',
    learnedCount: blocks.length || 33,
    dueCount: dueCards(progress.deck, undefined, Infinity).length,
    pathways: PATHWAYS,
  });
}
