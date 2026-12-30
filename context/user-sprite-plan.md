# Learner Sprite — Preview and Implementation Plan

## Purpose and approved decisions

Add a customizable learner sprite to the roleplay conversation. The learner's typed reply is spoken aloud using browser speech synthesis and the learner sprite animates while it speaks. The tutor keeps its existing sprite, mood behavior, voice preference, and tutor-autoplay control.

Approved product decisions:

- The learner's appearance is **one shared profile across languages**.
- The learner's speech voice and rate are **per language**, since installed voices and pronunciation depend on the active language.
- Speaking learner replies is **on by default**, with its own control, independent of whether tutor replies autoplay.
- All appearance options except headwear are available immediately. Headwear unlocks in a fixed level sequence; preview and production behavior are specified below.
- Work in two phases: build and iterate on a non-persistent preview first; implement the actual feature only after the preview is approved.

## Current code and constraints

- `components/RoleplayPhase.tsx` owns roleplay messages, the existing **Read replies aloud** tutor toggle, tutor playback, and speaking-turn state. Its `send()` currently calls `/api/roleplay` immediately.
- `components/RoleplaySprite.tsx` and `lib/roleplay-sprite.ts` render the tutor's fixed-width text sprite and its five AI moods. Keep this behavior intact. The learner needs a separate visual configuration/renderer, or an explicitly generalized renderer that preserves the tutor's current output.
- `lib/speech.ts` uses browser-native `speechSynthesis`. `speakLanguage()` uses module-global tutor voice/rate defaults and also accepts optional per-utterance `voiceURI`/`rate` overrides plus start/end callbacks. Use explicit overrides for the learner; do not temporarily switch the tutor defaults.
- The app's `Progress.settings` is normalized and persisted per language by `lib/progress.ts` and `app/api/progress/route.ts`. `data/languages/<code>/progress.json` is learner data; do not overwrite or reset it.
- The active appearance must be shared across languages, so do not store its only copy in a per-language progress file. Store the shared appearance separately. A suitable shape is `data/user-sprite.json`, with a small validated API module/route such as `GET/POST /api/user-sprite`.
- `/sprite` is the existing AI-mood exploration page. Do not repurpose it. `/preview/*` pages are the established read-only/preview pattern; the preview in Phase 1 must not write progress or appearance data.
- `SettingsMenu` and `VoiceSettingsContent` show the app's patterns for immediate settings save and actual installed-voice selection. The app has no automated test framework. The context instructions require `npm run build && npm run typecheck` for meaningful code changes and synchronized docs/patch notes for an implemented user-visible feature.

## Sprite design for the first version

Use a bounded catalog of stable option IDs, not arbitrary user-entered art. Replace fixed-width text art with a layered inline-SVG head so hair, headwear, face features, and colors can combine without colliding. Keep the shapes readable at roleplay size, in both app themes, and on narrow screens.

Current preview iteration direction (subject to user approval):

- **Hair:** short, side-parted, wavy, curls, long.
- **Headwear order:** none (always available), beanie (10), cap (20), top hat (30), fedora (40), headset (50), crown (60), bandana (70), then the language's traditional hat (80 in production). There is no generic beret; the French traditional hat is the only beret. The preview includes all four traditional hats after the generic catalog for design review, at gat (80), dǒulì (90), French beret (100), and sombrero cordobés (110). The preview's max-level view is 110. In production, show only the active target language's traditional hat as the final headwear option, at level 80 after the seven generic hats.
- **Skin tone:** a small inclusive palette.
- **Hair color:** dark, chestnut, golden, silver, blue.
- **Eyes:** dot, round, sparkle, smiling/closed.
- **Ears:** small, medium, large, plus optional stud or hoop piercings.
- **Eyebrows:** thin, medium, thick; their shape responds to the selected expression while retaining the chosen thickness.
- **Nose:** small, large, pointed.
- **Eyewear:** none, round glasses, square glasses, sunglasses.
- **Default expression:** friendly, calm, curious, confident, angry.
- **Hat colour:** forest green, coral, gold, violet, and slate; shown only for selected colorable generic headwear (beanie, cap, top hat, fedora, headset, bandana). The crown is always golden and traditional hats keep their traditional colors.

Keep the sprite head-only: no body or outfit controls. Choose a friendly, neutral starter preset (wavy hair, no headwear, peach skin, dark hair, round eyes, no glasses, friendly expression, forest green hat colour). Hair and headwear are independent layers; all hats tuck hair underneath, while headsets and bandanas leave hair visible. All non-headwear appearance options are immediately available; headwear follows the level unlock order above. Include a reset-to-default action. Do not add gender/body-type selectors.

The learner's selected expression is their steady default, not a correctness/mood signal. Animate the mouth and subtle idle motion only while their own line is playing. The tutor retains its existing AI mood-driven expressions and language-mapped hat art.

## Phase 1 — Interactive preview page (no production persistence)

### 1. Add the preview route and page

- Add `app/preview/my-sprite/page.tsx` (or another clearly named `/preview/...` endpoint).
- Reuse real app classes/components and theme variables where practical; make the page usable in light/dark themes and at mobile widths.
- Add a clear header explaining that it is a preview and that choices are temporary, plus a Back to app action consistent with existing preview pages.
- Do not add a patch note for this exploration page and do not change production roleplay behavior in this phase.

### 2. Make the visual editor interactive

- Show a live learner sprite that updates immediately as appearance controls change.
- Organize the visual pickers into **Core features** (hair, eyes, ear size, eyebrows, nose) followed by **Add-ons & styling**: headwear first, conditional **Hat colour** directly below it, then ear piercing, eyewear, skin tone, hair color, and expression. Use live sprite preview tiles consistently for every option, including colors; a selected item has an orange border and no checkmark. Give headwear the full picker width and larger previews; enlarge traditional hat art relative to the head and hide hair underneath hats so it cannot clip through. The sprite and editor are head-only; do not render a body or outfit.
- Derive current level from the active language's saved progress (`levelOf(xp)`). Show each headwear item's required level and disable locked options. Include a local **My level** / **Max level (110)** preview switch so the user can inspect all four traditional designs; it must not write progress or appearance data. At level 45 the first four hats (beanie, cap, top hat, fedora) are available.
- Add a reset-to-default control.
- Use accessible labels, grouped controls, visible selected states, keyboard-operable buttons/radios, and a responsive arrangement. Do not encode the selected appearance only with color.
- Keep all preview state local to the page. Navigating away should discard it; do not call an API or write browser/server persistence.

### 3. Preview learner voice and turn timing

- Load the active language using the existing preview-page language helpers.
- List only actual installed browser voices for that language using the existing `availableSpeechVoices()` behavior; include automatic selection and an appropriate unsupported/no-voices fallback.
- Include a separate learner voice speed control using the existing speech-rate bounds/helpers (0.5×–1.5×, 0.05 steps, default 0.9× unless the design review suggests otherwise).
- Let the user play/stop a sample using the current temporary selection. Preview playback must not change the saved tutor voice/rate or any saved learner setting.
- Use a sample text area plus language-mapped examples. Include a typo or unusual string and, where useful, English text to make clear that the exact entered string is spoken through the selected active-language voice; TTS may pronounce unsupported/misspelled text oddly but must not repair it.
- Show a sample roleplay transcript with the tutor sprite on the left and learner sprite on the right. Provide an interactive/demo state that shows the learner mouth animating, followed by the tutor speaking after the proposed short pause (start around 600–700 ms). Do not make the demo look like the user's choices are saved.
- State clearly that the voice is browser speech synthesis and that no audio is recorded or sent to a speech-generation endpoint.
- Respect `prefers-reduced-motion` for movement while preserving a clear static speaking state.

### 4. Review and iterate with the user

Before Phase 2, review the preview for:

- whether each accessory is recognizable at actual roleplay sprite size;
- whether hair stays tucked under hats and traditional hats read clearly at picker and roleplay size;
- whether the headwear unlock order and labels, My level view, and Max level view are understandable;
- whether expressions and eye styles remain visually distinct;
- whether ear sizes, piercings, eyebrow weights/expressions, and nose shapes read clearly at roleplay size;
- whether learner/tutor alignment reads naturally in a conversation;
- whether the selected voice and speech-rate controls are understandable;
- whether the pause feels conversational rather than awkward;
- light/dark and mobile appearance, plus reduced-motion behavior.

Make preview-only adjustments until the user approves the visual catalog, default, editor layout, voice controls, and timing. Do not begin production wiring before that approval.

## Phase 2 — Production implementation

### 1. Add shared, validated appearance data

- Define a typed learner appearance shape in a focused module (for example `lib/user-sprite.ts`), with stable ID unions for every catalog and a default configuration. Match the approved preview: short/side-parted/wavy/curls/long hair; no headwear, beanie, cap, top hat, fedora, headset, crown, bandana, and one logical `national` headwear ID; the listed skin/hair palettes; eye/eyewear options; ear size and piercing; eyebrow weight; nose shape; five expressions including angry; and the five hat-colour choices.
- Keep `national` as one shared appearance ID, not a country-specific saved ID. Resolve its art from the active target language (Korean gat, Mandarin dǒulì, French beret, Spanish sombrero cordobés). The production picker must show only that one language-specific option.
- Use the active language's saved `Progress.xp` with `levelOf(xp)` for headwear unlocks. In production, the seven generic headwear options unlock at levels 10–70 and the single target-language traditional hat at level 80. If the shared appearance is `national` while switching to a language below level 80, keep the preference but do not render the locked hat; it can appear again when that language reaches the threshold.
- Hat colour is shown only for selected colorable headwear (beanie, cap, top hat, fedora, headset, bandana). Keep the crown gold and use fixed traditional colors for national hats; do not apply or show the customizable hat colour for them.
- Add a pure renderer/builder for the learner sprite. Keep it separate from AI mood normalization and use composable SVG layers rather than fixed-width text layout.
- Store the shared appearance in `data/user-sprite.json`. Missing or malformed fields should normalize to the default; unknown option IDs must never be rendered as raw art or classes.
- Add a small server-side read/write API (suggested: `GET/POST /api/user-sprite`) that validates each option against the catalog, merges/defaults fields safely, and returns the normalized appearance. Use the existing local JSON persistence conventions. Do not expose filesystem access to client components.
- Preserve learner data: do not delete, reset, or rewrite unrelated `data/` files.

### 2. Add per-language learner speech settings

- Extend `Settings` in `lib/types.ts` with independent learner-speech preferences, for example `learnerSpeechEnabled`, `learnerSpeechVoice`, and `learnerSpeechRate`.
- Set safe defaults (`true`, automatic voice `''`, and the shared default speech rate). Normalize old progress records that lack these properties without changing their tutor `speechVoice`/`speechRate` values.
- Update `lib/progress.ts` default/normalization code and `app/api/progress/route.ts` settings validation to preserve and validate the new fields. Normalize learner rate with `normalizeSpeechRate`; bound the voice URI string as for the existing voice setting.
- Keep these preferences per language. Do not rename or repurpose the existing tutor voice/rate settings.

### 3. Make speech playback safely support two independent voices

- Extend the speech helper with per-utterance voice/rate overrides, preserving existing callers and default behavior. Prefer passing explicit options to `speakLanguage()` rather than mutating module-global preferred tutor settings.
- Ensure the helper reports completion on all terminal paths needed by the caller: normal end, playback error, unavailable speech, voice-loading timeout, and start timeout. Avoid leaving an awaiting roleplay turn stuck.
- Coordinate roleplay autoplay and manual replay through one playback owner/queue or equivalent guard so tutor and learner voices cannot overlap or accidentally inherit each other's voice settings. Clean up timers/listeners and invalidate stale callbacks when playback is replaced or the roleplay unmounts.
- Browser speech start should be initiated synchronously from the learner's Send action where possible to honor browser user-activation rules. The model request may run concurrently.

### 4. Implement the actual My Sprite editor in Settings

- Product decision: the real editor lives in Settings → Sprite (`components/MySpriteSettings.tsx`), based on the approved preview, wired to the appearance API and `/api/progress` settings action. Do not add a separate `/my-sprite` route.
- Load the shared look and active-language learner speech settings. Save a choice only after user interaction; show save errors and speech errors accessibly, and recover cleanly from unavailable saved voices by using Automatic.
- Keep the approved control order: Core features first (hair, eyes, ear size, eyebrows, nose), then Add-ons & styling (headwear, conditional Hat colour, ear piercing, eyewear, skin tone, hair color, expression). Use consistent live sprite option tiles, orange selected borders without checkmarks, and the full-width larger headwear picker. Hide hair under all hats, while headsets and bandanas leave it visible.
- Show the generic hats in the approved sequence followed by only the active language's traditional hat. Use the active language's saved level; disable locked options and show the required level. The real editor has no Max level preview switch. Keep Hat colour hidden for none, crown, and traditional hats.
- Include the same reset action, actual installed voice picker, independent speed control, sample playback, and default-on learner-speech preference that were approved in the preview.
- Provide a clear way back to the app. Make the editor discoverable from Home (and, if exposed in Settings, avoid allowing navigation out of an active roleplay session to silently discard that session; gate the link or preserve the session deliberately).
- Headwear is the only level-locked appearance category. Show the target language's single traditional hat in production, using its place in the ordered unlock sequence; the French beret is the traditional beret option.

### 5. Add the learner sprite and speech to roleplay

- Pass the shared appearance and active-language learner speech settings into `RoleplayPhase` from `app/page.tsx`.
- Render learner turns as a mirrored row: learner bubble and learner sprite on the right, tutor sprite/bubble unchanged on the left. Keep long text readable and maintain alignment on mobile.
- On Send, speak the exact trimmed text that is displayed in the learner turn; do not wait for, call, or apply AI correction before starting speech.
- Start `/api/roleplay` in parallel with learner speech. Hold the tutor's automatic spoken reply until learner speech has ended, then wait the approved short pause (initially 600–700 ms; make the delay a named constant) before tutor playback. If learner speech is disabled, unavailable, or errors, do not block the model reply; apply a brief transition pause and continue normally.
- Keep tutor autoplay independent: disabling tutor autoplay must not disable learner speech. Put **Speak my replies** in Settings → Sprite, persisted through the `/api/progress` settings action; keep roleplay free of speech toggles. **Read replies aloud** likewise lives in Settings → Voice as `tutorSpeechEnabled`.
- Make the learner sprite animate only while the learner utterance is actually playing. Keep tutor speaking-state/mood behavior intact.
- Add replay controls for learner lines if they can use the shared playback coordinator without causing overlap; otherwise defer learner replay rather than allowing queued or simultaneous audio. Tutor replay must also honor the selected tutor voice and the shared coordinator.
- On a failed roleplay API request, preserve existing retry behavior (restore the text to the input and do not consume a turn). Avoid speaking a failed/rolled-back learner turn again automatically unless the learner explicitly resends it.
- Handle Leave/unmount and rapid sends/toggles so old callbacks cannot start a stale tutor reply or keep a sprite animated.
- Respect reduced motion; maintain semantic/accessible speaking status without making the decorative sprite art itself noisy for assistive technology.

### 6. Update documentation and release materials

- Update `API_ENDPOINTS.md` for the new shared appearance API and the added settings fields in `/api/progress`.
- Update `context/project-context.md`: profile persistence location, new appearance and learner speech settings, editor route, roleplay sequencing, speech helper behavior, new modules/components, and API map. Update its verified-against date after verification.
- Add a user-facing release to `lib/patch-notes.ts` only after production behavior is implemented. Since this is a substantial visual feature, confirm the release bump with the user; add a relevant preview id and a real-app renderer in `components/PatchNotePreview.tsx`.
- Keep `/preview/my-sprite` as the design harness if useful, but do not confuse it with the persisted Settings → Sprite editor. Ensure any release-note preview reflects the shipped UI rather than prototype-only controls.

### 7. Verify the implementation

- Run `npm run build && npm run typecheck`.
- Manually verify:
  - first run/default look and existing progress migration/defaulting;
  - changing appearance is shared after switching active language, and the shared national headwear ID resolves to that language's traditional hat;
  - only the active language's national hat is shown in production; the hat is locked until level 80 and is not rendered for a language below that level;
  - the Hat colour control appears only for colorable headwear, while crown and national hat colors remain fixed;
  - learner voice/rate/toggle are independent for each language and do not change tutor voice/rate;
  - only installed voices are offered and automatic fallback works;
  - exact typed text, including a typo and English fallback, is what gets spoken;
  - learner speech starts from Send, tutor audio waits for learner audio plus the pause, and neither voice overlaps during autoplay or manual replay;
  - tutor autoplay off still allows learner speech, and learner speech off still allows tutor playback;
  - voice errors, unavailable synthesis, rapid interactions, failed API reply/retry, and leaving roleplay do not deadlock or animate stale sprites;
  - light/dark themes, mobile width, and reduced-motion preference.
- Before finishing, run `git diff --stat`, inspect every touched file, and check project-context/API/patch-note details against the actual implementation.

## Phase 3 — Update the AI tutor sprite to match the learner sprite style

### Goal

Move the tutor's roleplay sprite out of fixed-width Unicode text art into the same layered-SVG style as the learner sprite, so the tutor and learner read as one consistent visual system while preserving the tutor's existing behavior.

### Requirements

- Render the tutor as a layered inline-SVG head using the same visual language as the learner sprite (hair, face features, skin tone, and headwear layers), not fixed-width text art.
- Style the tutor to look like a sprite in the style of the active target language: use the language mapping to choose appropriate hair, face details, and traditional headwear (Korean gat, Mandarin dǒulì, French beret, Spanish sombrero cordobés), with fixed traditional colors.
- Make the tutor sprite gender neutral so it works regardless of whether the learner's selected tutor voice is male or female; do not tie tutor appearance to the chosen voice.
- Keep the tutor's five AI moods (`happy`, `sad`, `angry`, `confused`, `neutral`) and map them to expressions in the SVG renderer. The opening turn stays `neutral`.
- Preserve the existing tutor behavior: mood normalization/validation in `lib/roleplay-sprite.ts`, mouth/idle animation tied to actual speech playback, vertical centering beside the reply, and reduced-motion handling.
- Keep the tutor separate from the learner's shared appearance: tutor art is derived from the active language, not from `data/user-sprite.json`.
- Do not repurpose or break `/sprite`; keep it as the AI-mood exploration page or update it to the new renderer consistently.
- Update `context/project-context.md`, `API_ENDPOINTS.md` if any API shape changes, and add/update a patch note with a preview renderer for this visual change. Confirm the release bump with the user.
- Verify in light/dark themes, mobile width, and with reduced motion, then run `npm run build && npm run typecheck`.

## Phase 4 — Show XP gains at the end of each lesson

### Goal

Make level progress and unlocks feel rewarding by animating XP gain and newly unlocked items at the end of each normal lesson.

### Requirements

- On the summary screen after a normal session saves XP, animate the learner's XP bar filling from the previous level to the new level. If the learner crosses one or more level thresholds, show the level-up transition and continue the bar from zero for the new level.
- Play a short sound effect for the XP gain/level-up using the existing `lib/sfx.ts` system, respecting the sound-effects setting and reduced-motion preference.
- When the new level meets an unlock threshold (for example a new hat from the Phase 1/2 headwear schedule), show an unlock notification naming the newly unlocked item and linking to Settings → Sprite so the learner can use it. Show every newly crossed unlock, not only the first.
- Use the existing XP values and `levelOf()` from `lib/game.ts`; do not change how XP is calculated or awarded. Repeat practice, set practice, checkpoints, and other XP-free flows must not show this animation.
- Handle multi-level jumps cleanly (for example after a large XP gain) and keep the animation readable on mobile and in both themes.
- Respect `prefers-reduced-motion`: show the final level/XP state and unlock message without motion or sound.
- Update `context/project-context.md`, `lib/patch-notes.ts` (with a preview id and real-app renderer in `components/PatchNotePreview.tsx` if visual), and confirm the release bump with the user.
- Verify with `npm run build && npm run typecheck` and manually test normal lesson completion, level-up with unlock, multi-level gain, sound off, and reduced motion.

## Definition of done

- The approved preview was iterated on before production implementation.
- The learner has a shared, customizable, defaulted sprite with all first-release options available and a working reset action.
- All appearance controls match the approved preview; the only level-locked category is headwear, with the active language's traditional hat last. The hat-colour control is conditional, and the crown/traditional hat colors are fixed.
- Learner appearance persists across language switches; voice, speed, and speak-my-replies preference persist per language.
- Learner roleplay text is spoken as entered; learner and tutor speech are sequenced with the approved pause and never overlap.
- The learner mouth animates during learner speech, the tutor sprite retains its current behavior, and both respect reduced-motion preference.
- Existing progress, language switching, tutor voice settings, and roleplay retry behavior remain intact.
- Build/typecheck pass and all relevant context/API/release documentation matches the code.
