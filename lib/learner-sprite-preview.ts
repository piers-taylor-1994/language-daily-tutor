import type { LanguageCode } from './languages';

export const LEARNER_HAIR_OPTIONS = [
  { id: 'short', label: 'Short' },
  { id: 'sideParted', label: 'Side-parted' },
  { id: 'wavy', label: 'Wavy' },
  { id: 'curls', label: 'Curls' },
  { id: 'long', label: 'Long' },
] as const;

export const LEARNER_HEADWEAR_OPTIONS = [
  { id: 'none', label: 'None' },
  { id: 'beanie', label: 'Beanie' },
  { id: 'cap', label: 'Cap' },
  { id: 'topHat', label: 'Top hat' },
  { id: 'fedora', label: 'Fedora' },
  { id: 'headset', label: 'Headset' },
  { id: 'crown', label: 'Crown' },
  { id: 'bandana', label: 'Bandana' },
  { id: 'gat', label: 'Korean · Gat' },
  { id: 'douli', label: 'Chinese · Dǒulì' },
  { id: 'frenchBeret', label: 'French · Beret' },
  { id: 'cordobes', label: 'Spanish · Sombrero cordobés' },
] as const;

export const LEARNER_NATIONAL_HATS = [
  { id: 'gat', language: 'ko', label: 'Korean · Gat' },
  { id: 'douli', language: 'zh', label: 'Chinese · Dǒulì' },
  { id: 'frenchBeret', language: 'fr', label: 'French · Beret' },
  { id: 'cordobes', language: 'es', label: 'Spanish · Sombrero cordobés' },
] as const satisfies readonly { id: string; language: LanguageCode; label: string }[];

export const LEARNER_SKIN_OPTIONS = [
  { id: 'porcelain', label: 'Porcelain', color: '#f4d7c5' },
  { id: 'peach', label: 'Peach', color: '#e9b99a' },
  { id: 'honey', label: 'Honey', color: '#c9875d' },
  { id: 'umber', label: 'Umber', color: '#965d43' },
  { id: 'deep', label: 'Deep', color: '#633c32' },
] as const;

export const LEARNER_HAIR_COLOR_OPTIONS = [
  { id: 'dark', label: 'Espresso', color: '#38271f' },
  { id: 'chestnut', label: 'Chestnut', color: '#80452f' },
  { id: 'golden', label: 'Golden', color: '#d7a43e' },
  { id: 'silver', label: 'Silver', color: '#a6a8b4' },
  { id: 'blue', label: 'Blue', color: '#5369bd' },
] as const;

export const LEARNER_EYES_OPTIONS = [
  { id: 'dot', label: 'Dot' },
  { id: 'round', label: 'Round' },
  { id: 'sparkle', label: 'Sparkle' },
  { id: 'smiling', label: 'Smiling' },
] as const;

export const LEARNER_EYEWEAR_OPTIONS = [
  { id: 'none', label: 'None' },
  { id: 'round', label: 'Round glasses' },
  { id: 'square', label: 'Square glasses' },
  { id: 'sunglasses', label: 'Sunglasses' },
] as const;

export const LEARNER_EAR_SIZE_OPTIONS = [
  { id: 'small', label: 'Small' },
  { id: 'medium', label: 'Medium' },
  { id: 'large', label: 'Large' },
] as const;

export const LEARNER_EAR_PIERCING_OPTIONS = [
  { id: 'none', label: 'None' },
  { id: 'studs', label: 'Studs' },
  { id: 'hoops', label: 'Hoops' },
] as const;

export const LEARNER_EYEBROW_OPTIONS = [
  { id: 'thin', label: 'Thin' },
  { id: 'medium', label: 'Medium' },
  { id: 'thick', label: 'Thick' },
] as const;

export const LEARNER_NOSE_OPTIONS = [
  { id: 'small', label: 'Small' },
  { id: 'large', label: 'Large' },
  { id: 'pointed', label: 'Pointed' },
] as const;

export const LEARNER_EXPRESSION_OPTIONS = [
  { id: 'friendly', label: 'Friendly' },
  { id: 'calm', label: 'Calm' },
  { id: 'curious', label: 'Curious' },
  { id: 'confident', label: 'Confident' },
  { id: 'angry', label: 'Angry' },
] as const;

export const LEARNER_ACCENT_OPTIONS = [
  { id: 'forest', label: 'Forest green', color: '#2f6b3c' },
  { id: 'coral', label: 'Coral', color: '#c2410c' },
  { id: 'gold', label: 'Gold', color: '#a16207' },
  { id: 'violet', label: 'Violet', color: '#6d28d9' },
  { id: 'slate', label: 'Slate', color: '#475569' },
] as const;

export type LearnerHairId = (typeof LEARNER_HAIR_OPTIONS)[number]['id'];
export type LearnerHeadwearId = (typeof LEARNER_HEADWEAR_OPTIONS)[number]['id'];
export type LearnerSkinId = (typeof LEARNER_SKIN_OPTIONS)[number]['id'];
export type LearnerHairColorId = (typeof LEARNER_HAIR_COLOR_OPTIONS)[number]['id'];
export type LearnerEyesId = (typeof LEARNER_EYES_OPTIONS)[number]['id'];
export type LearnerEyewearId = (typeof LEARNER_EYEWEAR_OPTIONS)[number]['id'];
export type LearnerEarSizeId = (typeof LEARNER_EAR_SIZE_OPTIONS)[number]['id'];
export type LearnerEarPiercingId = (typeof LEARNER_EAR_PIERCING_OPTIONS)[number]['id'];
export type LearnerEyebrowId = (typeof LEARNER_EYEBROW_OPTIONS)[number]['id'];
export type LearnerNoseId = (typeof LEARNER_NOSE_OPTIONS)[number]['id'];
export type LearnerExpressionId = (typeof LEARNER_EXPRESSION_OPTIONS)[number]['id'];
export type LearnerAccentId = (typeof LEARNER_ACCENT_OPTIONS)[number]['id'];

export type LearnerSpriteAppearance = {
  hair: LearnerHairId;
  headwear: LearnerHeadwearId;
  skin: LearnerSkinId;
  hairColor: LearnerHairColorId;
  eyes: LearnerEyesId;
  eyewear: LearnerEyewearId;
  earSize: LearnerEarSizeId;
  earPiercing: LearnerEarPiercingId;
  eyebrows: LearnerEyebrowId;
  nose: LearnerNoseId;
  expression: LearnerExpressionId;
  accent: LearnerAccentId;
};

export const DEFAULT_LEARNER_APPEARANCE: LearnerSpriteAppearance = {
  hair: 'wavy',
  headwear: 'none',
  skin: 'peach',
  hairColor: 'dark',
  eyes: 'round',
  eyewear: 'none',
  earSize: 'medium',
  earPiercing: 'none',
  eyebrows: 'medium',
  nose: 'small',
  expression: 'friendly',
  accent: 'forest',
};

export function isDefaultLearnerAppearance(appearance: LearnerSpriteAppearance): boolean {
  return appearance.hair === DEFAULT_LEARNER_APPEARANCE.hair
    && appearance.headwear === DEFAULT_LEARNER_APPEARANCE.headwear
    && appearance.skin === DEFAULT_LEARNER_APPEARANCE.skin
    && appearance.hairColor === DEFAULT_LEARNER_APPEARANCE.hairColor
    && appearance.eyes === DEFAULT_LEARNER_APPEARANCE.eyes
    && appearance.eyewear === DEFAULT_LEARNER_APPEARANCE.eyewear
    && appearance.earSize === DEFAULT_LEARNER_APPEARANCE.earSize
    && appearance.earPiercing === DEFAULT_LEARNER_APPEARANCE.earPiercing
    && appearance.eyebrows === DEFAULT_LEARNER_APPEARANCE.eyebrows
    && appearance.nose === DEFAULT_LEARNER_APPEARANCE.nose
    && appearance.expression === DEFAULT_LEARNER_APPEARANCE.expression
    && appearance.accent === DEFAULT_LEARNER_APPEARANCE.accent;
}

function optionLabel<T extends string>(options: readonly { id: T; label: string }[], id: T): string {
  return options.find((option) => option.id === id)?.label ?? id;
}

export function learnerAppearanceSummary(appearance: LearnerSpriteAppearance): string {
  const selectedNationalHat = LEARNER_NATIONAL_HATS.find((hat) => hat.id === appearance.headwear);
  const headwearLabel = selectedNationalHat?.label ?? optionLabel(LEARNER_HEADWEAR_OPTIONS, appearance.headwear);
  return [
    optionLabel(LEARNER_HAIR_OPTIONS, appearance.hair),
    headwearLabel === 'None' ? '' : headwearLabel,
    optionLabel(LEARNER_SKIN_OPTIONS, appearance.skin),
    optionLabel(LEARNER_HAIR_COLOR_OPTIONS, appearance.hairColor),
    optionLabel(LEARNER_EYES_OPTIONS, appearance.eyes),
    optionLabel(LEARNER_EYEWEAR_OPTIONS, appearance.eyewear),
    `${optionLabel(LEARNER_EAR_SIZE_OPTIONS, appearance.earSize)} ears`,
    appearance.earPiercing === 'none' ? '' : optionLabel(LEARNER_EAR_PIERCING_OPTIONS, appearance.earPiercing),
    `${optionLabel(LEARNER_EYEBROW_OPTIONS, appearance.eyebrows)} eyebrows`,
    `${optionLabel(LEARNER_NOSE_OPTIONS, appearance.nose)} nose`,
    optionLabel(LEARNER_EXPRESSION_OPTIONS, appearance.expression),
    optionLabel(LEARNER_ACCENT_OPTIONS, appearance.accent),
  ].filter(Boolean).join(' · ');
}
