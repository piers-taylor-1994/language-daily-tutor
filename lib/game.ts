export const LEVEL_SIZE = 100; // XP needed per player level

export const levelOf = (xp: number) => Math.floor(xp / LEVEL_SIZE) + 1;
export const levelPercent = (xp: number) => ((xp % LEVEL_SIZE) / LEVEL_SIZE) * 100;

export const XP = {
  correct: 10,
  firstTry: 5,
  combo: 3, // bonus XP each correct answer once the combo reaches this length
  review: 5, // server-side, for each card remembered
  roleplayReply: 5, // for each learner reply the teacher judged natural
  speed: 3, // per correct answer in the speed round
};
