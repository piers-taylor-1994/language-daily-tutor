import { useId } from 'react';
import {
  LEARNER_HAIR_COLOR_OPTIONS,
  LEARNER_SKIN_OPTIONS,
  type LearnerSpriteArtAppearance,
} from '@/lib/user-sprite';

const INK = '#263447';

function HairBack({ hair, color }: { hair: LearnerSpriteArtAppearance['hair']; color: string }) {
  if (hair !== 'long') return null;
  return <path d="M28 72C21 43 37 21 64 21s43 22 36 51l-2 34q-9 7-13-4l-2-35H45l-2 35q-5 11-13 4z" fill={color} stroke={INK} strokeWidth="3" strokeLinejoin="round" />;
}

function HairShape({ hair, color }: { hair: LearnerSpriteArtAppearance['hair']; color: string }) {
  const common = { fill: color, stroke: INK, strokeWidth: 3, strokeLinejoin: 'round' as const };

  if (hair === 'long') {
    return <path {...common} d="M29 62C23 39 39 20 64 20s41 19 35 42c-9-7-17-10-24-9-4 7-8 10-11 12-7-2-12-6-16-12-7-1-13 2-19 9z" />;
  }

  const crown = 'M29 65C23 39 39 20 64 20s41 19 35 45c-7-10-13-14-19-15-4 7-10 11-17 12-7-1-13-5-17-12-6 1-12 5-17 15z';
  if (hair === 'short') {
    return <path {...common} d={`${crown}M30 57q12-8 22-1l9-8 9 9q13-8 24 1l-2 10H31z`} />;
  }
  if (hair === 'sideParted') {
    return <path {...common} d={`${crown}M29 57q20 2 37-19 4 15 30 17l-1 12H31z`} />;
  }
  if (hair === 'curls') {
    return (
      <>
        <path {...common} d={crown} />
        {[32, 44, 57, 70, 83, 95].map((x, index) => (
          <circle key={x} cx={x} cy={index % 2 ? 29 : 34} r="8" fill={color} stroke={INK} strokeWidth="2.5" />
        ))}
      </>
    );
  }
  return <path {...common} d={`${crown}M29 56q10-9 20-2 8-11 16-1 10-10 18 0 10-7 16 3l-1 12H30z`} />;
}

function Headwear({ type, accent }: {
  type: LearnerSpriteArtAppearance['headwear'];
  accent: string;
}) {
  if (type === 'none') return null;
  const fill = accent;
  const stroke = INK;
  const common = { fill, stroke, strokeWidth: 3, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };

  switch (type) {
    case 'beanie':
      return <><path {...common} d="M29 48c0-17 14-29 35-29s35 12 35 29H29z" /><path d="M30 47h68v9H30z" fill="#fff" fillOpacity=".24" stroke={stroke} strokeWidth="3" /><circle cx="64" cy="17" r="5" fill={fill} stroke={stroke} strokeWidth="2.5" /></>;
    case 'cap':
      return <><path {...common} d="M30 48c3-17 16-27 34-27 17 0 29 10 32 27H30z" /><path d="M31 47c18 1 43-1 64 1 11 1 17 6 14 11-17 2-39-1-62-1-9 0-15-4-16-11z" fill={fill} stroke={stroke} strokeWidth="3" /><path d="M49 29q14-8 28 0" fill="none" stroke="#fff" strokeOpacity=".45" strokeWidth="3" strokeLinecap="round" /></>;
    case 'topHat':
      return <><path {...common} d="M43 20h42l5 30H38z" /><path {...common} d="M27 48q37-6 74 0l-2 9q-35 7-70 0z" /><path d="M48 27h31" stroke="#fff" strokeOpacity=".38" strokeWidth="3" strokeLinecap="round" /></>;
    case 'fedora':
      return <><path {...common} d="M35 35q5-16 29-16 22 0 29 16l4 13H31z" /><path {...common} d="M25 47q39-8 78 0l-2 8q-36 6-74 0z" /><path d="M40 39h48" stroke={INK} strokeWidth="4" /></>;
    case 'headset':
      return <><path d="M29 53V43c0-21 14-34 35-34s35 13 35 34v10" fill="none" stroke={INK} strokeWidth="7" strokeLinecap="round" /><rect x="24" y="43" width="15" height="29" rx="7" fill={fill} stroke={stroke} strokeWidth="3" /><rect x="89" y="43" width="15" height="29" rx="7" fill={fill} stroke={stroke} strokeWidth="3" /><path d="M96 66q4 13-9 15h-8" fill="none" stroke={stroke} strokeWidth="3" strokeLinecap="round" /><circle cx="77" cy="81" r="3" fill={fill} stroke={stroke} strokeWidth="2" /></>;
    case 'crown':
      return <><path d="M29 49l-5-25 19 14 10-22 11 19 12-19 9 22 19-14-5 25z" fill="#e8b938" stroke={stroke} strokeWidth="3" strokeLinejoin="round" /><path d="M29 48h70v9H29z" fill="#e8b938" stroke={stroke} strokeWidth="3" strokeLinejoin="round" /><circle cx="36" cy="35" r="2.5" fill="#fff4c2" /><circle cx="64" cy="28" r="2.5" fill="#fff4c2" /><circle cx="91" cy="35" r="2.5" fill="#fff4c2" /></>;
    case 'bandana':
      return <><path {...common} d="M30 42q33-17 68 0l-3 12q-32-15-62 0z" /><path d="M88 48l11 2 7 10-11-3-8 8z" fill={fill} stroke={stroke} strokeWidth="3" strokeLinejoin="round" /></>;
    case 'gat':
      return <><path d="M27 45q37-9 74 0l-3 5q-34 7-68 0z" fill="#20252d" stroke={stroke} strokeWidth="3" /><path d="M47 42q1-20 17-20t17 20z" fill="#303741" stroke={stroke} strokeWidth="3" /><path d="M47 40h34" stroke="#505a67" strokeWidth="4" /><path d="M43 47q-7 12 0 22M85 47q7 12 0 22" fill="none" stroke="#303741" strokeWidth="2" /></>;
    case 'douli':
      return <><path d="M64 17 43 43q-16 1-23 8 43 13 88 0-7-7-23-8z" fill="#c99a4b" stroke={stroke} strokeWidth="3" strokeLinejoin="round" /><path d="m49 42 15-19 15 19M31 49q33 8 66 0M40 46q24 6 48 0" fill="none" stroke="#f0d28c" strokeWidth="2" /></>;
    case 'frenchBeret':
      return <><path d="M31 44c4-15 22-24 40-21 12 2 19 9 22 18-17 6-38 8-62 3z" fill="#263447" stroke={stroke} strokeWidth="3" strokeLinejoin="round" /><path d="M63 22q-2-5 3-7" fill="none" stroke={stroke} strokeWidth="3" strokeLinecap="round" /><path d="M34 44q29 5 57-3" fill="none" stroke="#718096" strokeWidth="2" /></>;
    case 'cordobes':
      return <><path d="M45 25q2-7 19-7t19 7l3 22H42z" fill="#20252d" stroke={stroke} strokeWidth="3" /><path d="M27 46q37-7 74 0l-2 8q-34 6-70 0z" fill="#20252d" stroke={stroke} strokeWidth="3" /><path d="M44 38h40" stroke="#6d2635" strokeWidth="5" /></>;
  }
}

function Eye({ kind, x }: { kind: LearnerSpriteArtAppearance['eyes']; x: number }) {
  if (kind === 'smiling') return <path d={`M${x - 5} 68q5 6 10 0`} fill="none" stroke={INK} strokeWidth="3.5" strokeLinecap="round" />;
  if (kind === 'dot') return <circle cx={x} cy="68" r="2.5" fill={INK} />;
  if (kind === 'sparkle') return <path d={`M${x} 61l2 5 5 2-5 2-2 5-2-5-5-2 5-2z`} fill="#fff" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />;
  return <><ellipse cx={x} cy="68" rx="5" ry="6" fill="#fff" stroke={INK} strokeWidth="2.5" /><circle cx={x} cy="69" r="2.5" fill={INK} /></>;
}

function Ears({ size, piercing, skin }: {
  size: LearnerSpriteArtAppearance['earSize'];
  piercing: LearnerSpriteArtAppearance['earPiercing'];
  skin: string;
}) {
  const geometry = size === 'small'
    ? { rx: 5, ry: 9, cy: 75 }
    : size === 'large'
      ? { rx: 9, ry: 15, cy: 75 }
      : { rx: 7, ry: 12, cy: 74 };
  const { rx, ry, cy } = geometry;
  return <>
    <ellipse cx="29" cy={cy} rx={rx} ry={ry} fill={skin} stroke={INK} strokeWidth="3" />
    <ellipse cx="99" cy={cy} rx={rx} ry={ry} fill={skin} stroke={INK} strokeWidth="3" />
    {piercing === 'studs' && <><circle cx="27" cy="84" r="2.5" fill="#f6c453" stroke={INK} strokeWidth="1.5" /><circle cx="101" cy="84" r="2.5" fill="#f6c453" stroke={INK} strokeWidth="1.5" /></>}
    {piercing === 'hoops' && <><path d="M25 82q-3 11 4 11 6 0 4-10M95 83q-2 10 4 10 7 0 4-11" fill="none" stroke="#f6c453" strokeWidth="3" strokeLinecap="round" /><circle cx="29" cy="82" r="2" fill="#f6c453" /><circle cx="99" cy="82" r="2" fill="#f6c453" /></>}
  </>;
}

function Eyebrows({ thickness, expression, skin }: {
  thickness: LearnerSpriteArtAppearance['eyebrows'];
  expression: LearnerSpriteArtAppearance['expression'];
  skin: string;
}) {
  const strokeWidth = thickness === 'thin' ? 2 : thickness === 'thick' ? 5 : 3.2;
  const brows = expression === 'angry'
    ? ['M39 60l17 6', 'M72 66l17-6']
    : expression === 'curious'
      ? ['M39 59q9-5 17-1', 'M72 57q8-7 17-2']
      : expression === 'confident'
        ? ['M39 61q9-3 17 0', 'M72 60q8 4 17 0']
        : ['M39 61q9-4 17 0', 'M72 61q8-4 17 0'];
  return <g fill="none" strokeLinecap="round">
    <g stroke={skin} strokeWidth={strokeWidth + 3}>
      <path d={brows[0]} /><path d={brows[1]} />
    </g>
    <g stroke={INK} strokeWidth={strokeWidth}>
      <path d={brows[0]} /><path d={brows[1]} />
    </g>
  </g>;
}

function Nose({ type }: { type: LearnerSpriteArtAppearance['nose'] }) {
  if (type === 'large') return <path d="M64 69q-2 9-6 15 6 5 13 0" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />;
  if (type === 'pointed') return <path d="M64 69l-3 14 8-1" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />;
  return <path d="M64 72l-2 8q2 2 5 0" fill="none" stroke={INK} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />;
}

function Eyewear({ type }: { type: LearnerSpriteArtAppearance['eyewear'] }) {
  if (type === 'none') return null;
  if (type === 'sunglasses') return <><path d="M37 62h22l-2 12q-2 5-10 4-8-1-9-8zM69 62h22l-1 8q-1 7-9 8-8 1-10-4z" fill={INK} stroke={INK} strokeWidth="3" /><path d="M59 65q5-4 10 0" fill="none" stroke={INK} strokeWidth="3" /></>;
  const round = type === 'round';
  const shape = round ? 'circle' : 'rect';
  return <g fill="none" stroke={INK} strokeWidth="2.8">
    {shape === 'circle' ? <><circle cx="48" cy="68" r="11" /><circle cx="80" cy="68" r="11" /></> : <><rect x="37" y="58" width="22" height="20" rx="4" /><rect x="69" y="58" width="22" height="20" rx="4" /></>}
    <path d="M59 65q5-4 10 0M37 64l-5-2M91 64l5-2" />
  </g>;
}

export function LearnerSpriteIllustration({
  appearance,
  mouthFrame = 0,
}: {
  appearance: LearnerSpriteArtAppearance;
  mouthFrame?: number;
}) {
  const clipId = `learner-face-clip-${useId().replaceAll(':', '')}`;
  const hairClipId = `${clipId}-hair`;
  const skin = LEARNER_SKIN_OPTIONS.find((option) => option.id === appearance.skin)?.color ?? '#e9b99a';
  const hairColor = LEARNER_HAIR_COLOR_OPTIONS.find((option) => option.id === appearance.hairColor)?.color ?? '#38271f';
  const accent = `var(--learner-accent, #0f766e)`;
  const mouthOpen = Math.abs(Math.trunc(mouthFrame)) % 3 === 1;
  const traditionalHeadwear = ['gat', 'douli', 'frenchBeret', 'cordobes'].includes(appearance.headwear);
  const hairTuckedUnderHeadwear = [
    'beanie', 'cap', 'topHat', 'fedora', 'crown',
    'gat', 'douli', 'frenchBeret', 'cordobes',
  ].includes(appearance.headwear);

  return (
    <svg className="learner-avatar-svg" viewBox="0 0 128 128" aria-hidden="true" focusable="false">
      <defs>
        <clipPath id={clipId}><ellipse cx="64" cy="74" rx="36" ry="42" /></clipPath>
        <clipPath id={hairClipId}><rect x="20" y="14" width="88" height="49" /></clipPath>
      </defs>
      {!hairTuckedUnderHeadwear && <HairBack hair={appearance.hair} color={hairColor} />}
      <Ears size={appearance.earSize} piercing={appearance.earPiercing} skin={skin} />
      <ellipse cx="64" cy="74" rx="36" ry="42" fill={skin} />
      {!hairTuckedUnderHeadwear && (
        <g clipPath={`url(#${hairClipId})`}><HairShape hair={appearance.hair} color={hairColor} /></g>
      )}
      <g clipPath={`url(#${clipId})`}>
        <Eyebrows thickness={appearance.eyebrows} expression={appearance.expression} skin={skin} />
        <Eye kind={appearance.eyes} x={48} />
        <Eye kind={appearance.eyes} x={80} />
        <Nose type={appearance.nose} />
        <Eyewear type={appearance.eyewear} />
        {mouthOpen
          ? <ellipse cx="64" cy="95" rx="7" ry="9" fill="#8b3f4a" stroke={INK} strokeWidth="2.5" />
          : appearance.expression === 'angry'
            ? <path d="M55 98q9-9 18 0" fill="none" stroke={INK} strokeWidth="3.5" strokeLinecap="round" />
          : appearance.expression === 'calm'
            ? <path d="M56 95h16" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
            : appearance.expression === 'curious'
              ? <ellipse cx="64" cy="95" rx="4.5" ry="6" fill="#8b3f4a" stroke={INK} strokeWidth="2.5" />
              : appearance.expression === 'confident'
                ? <path d="M55 95q9 5 18-1" fill="none" stroke={INK} strokeWidth="3.2" strokeLinecap="round" />
                : <path d="M54 93q10 12 20 0" fill="none" stroke={INK} strokeWidth="3.2" strokeLinecap="round" />}
      </g>
      <g transform={traditionalHeadwear ? 'translate(64 36) scale(1.3) translate(-64 -36)' : undefined}>
        <Headwear type={appearance.headwear} accent={accent} />
      </g>
      <path d="M35 59c-6 8-7 20-4 31 4 16 17 27 33 27s29-11 33-27c3-11 2-23-4-31" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
