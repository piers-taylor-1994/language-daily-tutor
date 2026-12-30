import type { LanguageCode } from './languages';

export const LEARNER_HAIR_OPTIONS = [
  { id: 'short', label: 'Short' },
  { id: 'sideParted', label: 'Side-parted' },
  { id: 'wavy', label: 'Wavy' },
  { id: 'curls', label: 'Curls' },
  { id: 'long', label: 'Long' },
] as const;

export const LEARNER_GENERIC_HEADWEAR_OPTIONS = [
  { id: 'none', label: 'None' },
  { id: 'beanie', label: 'Beanie' },
  { id: 'cap', label: 'Cap' },
  { id: 'topHat', label: 'Top hat' },
  { id: 'fedora', label: 'Fedora' },
  { id: 'headset', label: 'Headset' },
  { id: 'crown', label: 'Crown' },
  { id: 'bandana', label: 'Bandana' },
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
  { id: 'forest', label: 'Green', color: '#2f6b3c' },
  { id: 'coral', label: 'Coral', color: '#c2410c' },
  { id: 'gold', label: 'Gold', color: '#a16207' },
  { id: 'violet', label: 'Violet', color: '#6d28d9' },
  { id: 'slate', label: 'Slate', color: '#475569' },
] as const;

export const LEARNER_HEADWEAR_ART_OPTIONS: readonly { id: LearnerHeadwearArtId; label: string }[] = [
  ...LEARNER_GENERIC_HEADWEAR_OPTIONS,
  ...LEARNER_NATIONAL_HATS.map((hat) => ({ id: hat.id as LearnerNationalHatArtId, label: hat.label })),
];

export type LearnerHairId = (typeof LEARNER_HAIR_OPTIONS)[number]['id'];
export type LearnerGenericHeadwearId = (typeof LEARNER_GENERIC_HEADWEAR_OPTIONS)[number]['id'];
export type LearnerNationalHatArtId = (typeof LEARNER_NATIONAL_HATS)[number]['id'];
export type LearnerHeadwearArtId = LearnerGenericHeadwearId | LearnerNationalHatArtId;
export type LearnerHeadwearId = LearnerGenericHeadwearId | 'national';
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

type LearnerSpriteAppearanceBase = {
  hair: LearnerHairId;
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

// Saved appearance. The single `national` headwear id resolves to the active
// language's traditional hat at render time.
export type LearnerSpriteAppearance = LearnerSpriteAppearanceBase & { headwear: LearnerHeadwearId };

// Render-time appearance with a concrete hat art id.
export type LearnerSpriteArtAppearance = LearnerSpriteAppearanceBase & { headwear: LearnerHeadwearArtId };

export const DEFAULT_LEARNER_APPEARANCE = {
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
} as const satisfies LearnerSpriteAppearance;

const NATIONAL_HEADWEAR_UNLOCK_LEVEL = 80;
const COLORABLE_HEADWEAR = new Set<string>(['beanie', 'cap', 'topHat', 'fedora', 'headset', 'bandana']);

function optionId<T extends string>(value: unknown, options: readonly { id: T }[]): T | null {
  return typeof value === 'string' && options.some((option) => option.id === value) ? value as T : null;
}

export function normalizeLearnerAppearance(raw: unknown): LearnerSpriteAppearance {
  const source = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const nationalIds = LEARNER_NATIONAL_HATS.map((hat) => hat.id as string);
  let headwear: LearnerHeadwearId = DEFAULT_LEARNER_APPEARANCE.headwear;
  if (source.headwear === 'national' || nationalIds.includes(String(source.headwear))) {
    headwear = 'national';
  } else {
    headwear = optionId(source.headwear, LEARNER_GENERIC_HEADWEAR_OPTIONS) ?? DEFAULT_LEARNER_APPEARANCE.headwear;
  }
  return {
    hair: optionId(source.hair, LEARNER_HAIR_OPTIONS) ?? DEFAULT_LEARNER_APPEARANCE.hair,
    headwear,
    skin: optionId(source.skin, LEARNER_SKIN_OPTIONS) ?? DEFAULT_LEARNER_APPEARANCE.skin,
    hairColor: optionId(source.hairColor, LEARNER_HAIR_COLOR_OPTIONS) ?? DEFAULT_LEARNER_APPEARANCE.hairColor,
    eyes: optionId(source.eyes, LEARNER_EYES_OPTIONS) ?? DEFAULT_LEARNER_APPEARANCE.eyes,
    eyewear: optionId(source.eyewear, LEARNER_EYEWEAR_OPTIONS) ?? DEFAULT_LEARNER_APPEARANCE.eyewear,
    earSize: optionId(source.earSize, LEARNER_EAR_SIZE_OPTIONS) ?? DEFAULT_LEARNER_APPEARANCE.earSize,
    earPiercing: optionId(source.earPiercing, LEARNER_EAR_PIERCING_OPTIONS) ?? DEFAULT_LEARNER_APPEARANCE.earPiercing,
    eyebrows: optionId(source.eyebrows, LEARNER_EYEBROW_OPTIONS) ?? DEFAULT_LEARNER_APPEARANCE.eyebrows,
    nose: optionId(source.nose, LEARNER_NOSE_OPTIONS) ?? DEFAULT_LEARNER_APPEARANCE.nose,
    expression: optionId(source.expression, LEARNER_EXPRESSION_OPTIONS) ?? DEFAULT_LEARNER_APPEARANCE.expression,
    accent: optionId(source.accent, LEARNER_ACCENT_OPTIONS) ?? DEFAULT_LEARNER_APPEARANCE.accent,
  };
}

export function isDefaultLearnerAppearance(appearance: LearnerSpriteAppearance | LearnerSpriteArtAppearance): boolean {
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

export function learnerAppearanceSummary(appearance: LearnerSpriteAppearance | LearnerSpriteArtAppearance): string {
  const headwearLabel = appearance.headwear === 'national'
    ? 'Traditional hat'
    : optionLabel(LEARNER_HEADWEAR_ART_OPTIONS, appearance.headwear);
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

export function nationalHatFor(language: LanguageCode): { id: LearnerNationalHatArtId; language: LanguageCode; label: string } | null {
  return LEARNER_NATIONAL_HATS.find((hat) => hat.language === language) ?? null;
}

export function headwearUnlockLevel(id: LearnerHeadwearId): number {
  if (id === 'national') return NATIONAL_HEADWEAR_UNLOCK_LEVEL;
  const index = LEARNER_GENERIC_HEADWEAR_OPTIONS.findIndex((option) => option.id === id);
  return Math.max(0, index) * 10;
}

export function headwearArtFor(headwear: LearnerHeadwearId, language: LanguageCode): LearnerHeadwearArtId | null {
  if (headwear === 'national') return nationalHatFor(language)?.id ?? null;
  return headwear;
}

export function isHeadwearUnlocked(id: LearnerHeadwearId, level: number, language: LanguageCode): boolean {
  if (id === 'national' && !nationalHatFor(language)) return false;
  return level >= headwearUnlockLevel(id);
}

export function effectiveLearnerArtAppearance(
  appearance: LearnerSpriteAppearance,
  language: LanguageCode,
  level: number,
): LearnerSpriteArtAppearance {
  const unlocked = isHeadwearUnlocked(appearance.headwear, level, language);
  const headwear = unlocked ? headwearArtFor(appearance.headwear, language) ?? 'none' : 'none';
  return { ...appearance, headwear };
}

export function headwearUsesAccent(id: LearnerHeadwearId | LearnerHeadwearArtId): boolean {
  return COLORABLE_HEADWEAR.has(id);
}

export type ProductionHeadwearOption = {
  id: LearnerHeadwearId;
  label: string;
  unlockLevel: number;
};

export function productionHeadwearOptions(language: LanguageCode): ProductionHeadwearOption[] {
  const options: ProductionHeadwearOption[] = LEARNER_GENERIC_HEADWEAR_OPTIONS.map((option) => ({
    id: option.id,
    label: option.label,
    unlockLevel: headwearUnlockLevel(option.id),
  }));
  const national = nationalHatFor(language);
  if (national) {
    options.push({ id: 'national', label: national.label, unlockLevel: NATIONAL_HEADWEAR_UNLOCK_LEVEL });
  }
  return options;
}
