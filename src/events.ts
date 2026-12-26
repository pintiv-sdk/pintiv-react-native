/**
 * pintiv's events, from the native SDKs (`onEventWithProperties`), with their names and properties
 * as the native SDKs count them: counts and short labels only, never text, a user, a screen's
 * content or a device's data. One listener API: `Pintiv.addEventListener`.
 */
import type { EventSubscription } from 'react-native';
import type { NativeEvent, Spec } from './specs/NativePintiv';
import { callNative, debugWarn, nativeModule } from './native';

/**
 * The events' names, as the iOS and Android SDKs name them. New events may be added in a native
 * release, so a `switch` over them needs a `default` branch. Some are one platform's only (for
 * example `pickScreenHintShown`, `commentEdited`, `updatesPopoverShown` and `updatesToggled` on iOS).
 */
export type PintivEventName =
  | 'opened'
  | 'pinPlaced'
  | 'cancelled'
  | 'submitted'
  | 'submitFailed'
  | 'retried'
  | 'signInStarted'
  | 'signInCompleted'
  | 'signInFailed'
  | 'composerShown'
  | 'typeChosen'
  | 'reviewOpened'
  | 'areaHidden'
  | 'screenshotRemoved'
  | 'sendTapped'
  | 'tryAgainTapped'
  | 'draftRestored'
  | 'signInShown'
  | 'signInSkipped'
  | 'chooserShown'
  | 'chooserCaptureChosen'
  | 'chooserLinkOpened'
  | 'chooserDismissed'
  | 'pickScreenShown'
  | 'pickScreenCancelled'
  | 'pickScreenHintShown'
  | 'launcherMoved'
  | 'pinsShown'
  | 'pinOpened'
  | 'pinsStepped'
  | 'pinUpvoted'
  | 'pinUnupvoted'
  | 'pinReplySent'
  | 'pinsScopeChanged'
  | 'pinsFiltersApplied'
  | 'composerLowered'
  | 'composerRestored'
  | 'pinMovedBeforeSend'
  | 'feedbackDiscardAsked'
  | 'feedbackDiscarded'
  | 'toolboxOpened'
  | 'toolboxClosed'
  | 'drawToolUsed'
  | 'drawUndone'
  | 'similarShown'
  | 'similarUpvoted'
  | 'myFeedbackOpened'
  | 'myFeedbackItemOpened'
  | 'screenshotPromptShown'
  | 'screenshotPromptAccepted'
  | 'screenshotPromptDismissed'
  | 'shakeOpened'
  | 'poweredByTapped'
  | 'pinModeScrolled'
  | 'tourTipShown'
  | 'tourTipDone'
  | 'tourSkipped'
  | 'reportSavedOffline'
  | 'savedReportSent'
  | 'savedReportDiscarded'
  | 'savedReportExpired'
  | 'commentFieldOpened'
  | 'commentSent'
  | 'commentUndone'
  | 'commentEdited'
  | 'commentDeleted'
  | 'imageAttached'
  | 'imageRemoved'
  | 'imageLimitReached'
  | 'screenshotReviewed'
  | 'screenshotRemoveAsked'
  | 'screenshotRemoveCancelled'
  | 'threadOpened'
  | 'reactionAdded'
  | 'reactionRemoved'
  | 'feedbackArchived'
  | 'feedbackRestored'
  | 'updatesPopoverShown'
  | 'updatesToggled'
  // "Is this fixed for you?" (verified fixes): shown, answered (`answer`), or closed with ✕ or a tap outside.
  | 'reporterAskShown'
  | 'reporterAskAnswered'
  | 'reporterAskDismissed'
  // A name a newer native SDK adds.
  | (string & {});

/** An event's properties: the native SDKs' `PintivEventProperties`. A property the event doesn't have is absent. */
export interface PintivEventProperties {
  /** `pinsShown`: the pins shown. `pinsFiltersApplied`: the filters on. `similarShown`: the items shown. */
  count?: number;
  /** iOS `pinsShown`: the pins placed on their views, by scroll, by screen, and off screen. */
  anchored?: number;
  byScroll?: number;
  byScreen?: number;
  offscreen?: number;
  /** `pickScreenCancelled`: the feedback sent while "Go to the screen" was open. */
  sent?: number;
  /** `commentSent`: the images attached (0 to 3). `imageAttached` uses `count`. */
  imagesCount?: number;
  /** `savedReportSent`: how long the report waited on the device, in seconds. */
  waitSeconds?: number;
  /** `pinsScopeChanged`: `all` or `mine`. */
  scope?: string;
  /** `drawToolUsed`: `arrow`, `box`, `pen`, `highlight` or `hide`. */
  tool?: string;
  /** `opened`: how feedback opened (`open`, `point_out`, `pin_here`, `placement`, `shake`, `screenshot_prompt`). */
  entry?: string;
  /** `launcherMoved`: `left` or `right`. */
  side?: string;
  /** The tour's events: the tip. */
  tip?: string;
  /** `savedReportExpired`: why it was deleted unsent. */
  reason?: string;
  /** `commentSent`: the comment's length as a bucket (`1-19`, `20-49`, …), never the text. */
  charsBucket?: string;
  /** `commentSent`: the screenshot `kept`, `removed` or `none`. */
  screenshot?: string;
  /** `imageAttached`: where the images came from. */
  source?: string;
  /** `screenshotRemoveCancelled`: `keep` or `hide_part`. */
  via?: string;
  /**
   * `reactionAdded`, `reactionRemoved`: the reaction: its key for the five older ones (`thumbs_up`, `eyes`,
   * `heart`, `tada`, `joy`), else the emoji itself (🔥, 👏, …), as the iOS SDK sends it.
   */
  emoji?: string;
  /** `threadOpened`, `feedbackArchived`, `feedbackRestored`: where it came from. */
  from?: string;
  /** `opened`: whether pintiv's haptics are on. */
  haptics?: boolean;
  /** `commentSent`: anything was drawn on the screenshot. */
  drew?: boolean;
  /** `commentSent`: the person asked for updates. */
  updates?: boolean;
  /** iOS `updatesToggled`: updates turned on. */
  on?: boolean;
  /** `opened`, `chooserShown`, `pickScreenShown`: a named Send feedback button opened it (never its name). */
  placementNamed?: boolean;
  /**
   * iOS `pinsFiltersApplied`: the filters that differ from their defaults, by name (`show`,
   * `appVersion`, `when`, `status`, `type`), never a value.
   */
  filters?: string[];
  /** iOS `reactionAdded`, `reactionRemoved`, `emojiPickerOpened`: what was reacted to (`feedback`, `reply`, `team_reply`). */
  target?: string;
  /** `pinModeScrolled`: the way the app scrolled under pin mode, `x` (across) or `y` (up and down). */
  axis?: string;
  /** iOS `sandboxSampleOpened`: which sandbox sample opened (1 to 3). */
  sample?: number;
  /** iOS `clusterExpanded`: the pins in the bubble that spread out. */
  size?: number;
  /** `reporterAskAnswered` ("Is this fixed for you?"): `fixed` or `still_happening`, never the text. */
  answer?: PintivReporterAskAnswer;
}

/** The answers to "Is this fixed for you?" an event names (`reporterAskAnswered`'s `answer`). */
export type PintivReporterAskAnswer = 'fixed' | 'still_happening';

export interface PintivEvent {
  name: PintivEventName;
  properties: PintivEventProperties;
}

export type PintivEventListener = (event: PintivEvent) => void;

export interface PintivSubscription {
  /** Stops this listener. Calling it again does nothing. */
  remove(): void;
}

const NUMBER_KEYS = ['count', 'anchored', 'byScroll', 'byScreen', 'offscreen', 'sent', 'imagesCount', 'waitSeconds', 'sample', 'size'] as const;
const LABEL_KEYS = ['scope', 'tool', 'entry', 'side', 'tip', 'reason', 'charsBucket', 'screenshot', 'source', 'via', 'from', 'target', 'axis'] as const;
/** The properties that are a list of labels. */
const LABEL_LIST_KEYS = ['filters'] as const;
/** `answer`'s values, as the spec names them: anything else is dropped. */
const ANSWERS: readonly PintivReporterAskAnswer[] = ['fixed', 'still_happening'];
const FLAG_KEYS = ['haptics', 'drew', 'updates', 'on', 'placementNamed'] as const;
/** The longest label kept: the native labels are short words; anything longer is dropped. */
export const MAX_LABEL_LENGTH = 40;
/** The longest event name kept. */
export const MAX_NAME_LENGTH = 64;
/** The most listeners at once: more are refused (a development bundle warns), so a leak stays bounded. */
export const MAX_LISTENERS = 100;
/** The most labels kept in a list (`filters`): the native SDK names five; the rest are dropped. */
export const MAX_LIST_LABELS = 20;
const NAME = /^[A-Za-z][A-Za-z0-9_]*$/;
const LABEL = /^[A-Za-z0-9_.+-]+$/;

function isLabel(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= MAX_LABEL_LENGTH && LABEL.test(value);
}

/** The longest emoji kept, in UTF-16 code units (a flag or a family is at most 14). */
export const MAX_EMOJI_LENGTH = 32;

/** The code points that are emoji themselves (Unicode's emoji blocks), as inclusive ranges. */
const EMOJI_BLOCKS: readonly (readonly [number, number])[] = [
  [0xa9, 0xa9], [0xae, 0xae], [0x203c, 0x203c], [0x2049, 0x2049], [0x20e3, 0x20e3], [0x2122, 0x2122], [0x2139, 0x2139],
  [0x2194, 0x21aa], [0x231a, 0x23ff], [0x24c2, 0x24c2], [0x25aa, 0x25fe], [0x2600, 0x27bf], [0x2934, 0x2935],
  [0x2b05, 0x2b55], [0x3030, 0x3030], [0x303d, 0x303d], [0x3297, 0x3297], [0x3299, 0x3299], [0x1f000, 0x1faff],
];

/**
 * An emoji, never text: emoji code points (`EMOJI_BLOCKS`: pictographs and symbols, flags, skin tones), what
 * joins or modifies them (ZWJ, variation selectors, tag characters), and a digit, `#` or `*` only as a keycap's
 * base (right before U+FE0F or U+20E3), with at least one emoji. Letters, digits, CJK, spaces and punctuation
 * are refused.
 */
function isEmoji(value: unknown): value is string {
  if (typeof value !== 'string' || value.length === 0 || value.length > MAX_EMOJI_LENGTH) return false;
  const points = Array.from(value, (char) => char.codePointAt(0) ?? 0);
  let emoji = false;
  for (let i = 0; i < points.length; i += 1) {
    const cp = points[i] ?? 0;
    const next = points[i + 1];
    if (EMOJI_BLOCKS.some(([low, high]) => cp >= low && cp <= high)) emoji = true;
    else if (cp === 0x200d || cp === 0xfe0e || cp === 0xfe0f || (cp >= 0xe0020 && cp <= 0xe007f)) continue;
    else if (((cp >= 0x30 && cp <= 0x39) || cp === 0x23 || cp === 0x2a) && (next === 0xfe0f || next === 0x20e3)) continue;
    else return false;
  }
  return emoji;
}

/** The list's labels, in order, at most `MAX_LIST_LABELS` of them; anything that isn't a label is dropped. */
function labelsOf(values: readonly unknown[]): string[] {
  const kept: string[] = [];
  for (const value of values) {
    if (kept.length >= MAX_LIST_LABELS) break;
    if (isLabel(value)) kept.push(value);
  }
  return kept;
}

/**
 * The event as JavaScript hands it on: a known name shape, and only the known properties with the
 * right types (numbers finite, labels short words, `emoji` a key or an emoji, `answer` one of its two values,
 * lists of at most 20 labels, flags booleans). Anything else is dropped, so a native mistake can never pass text to the app. Null
 * when the event isn't usable.
 */
export function sanitizeEvent(raw: unknown): PintivEvent | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const { name, properties } = raw as { name?: unknown; properties?: unknown };
  if (typeof name !== 'string' || name.length > MAX_NAME_LENGTH || !NAME.test(name)) return null;
  const out: Record<string, number | string | boolean | string[]> = {};
  if (typeof properties === 'object' && properties !== null) {
    const p = properties as Record<string, unknown>;
    for (const key of NUMBER_KEYS) {
      const value = p[key];
      if (typeof value === 'number' && Number.isFinite(value)) out[key] = value;
    }
    for (const key of LABEL_KEYS) {
      const value = p[key];
      if (isLabel(value)) out[key] = value;
    }
    if (isLabel(p.emoji) || isEmoji(p.emoji)) out.emoji = p.emoji;
    if (ANSWERS.some((answer) => answer === p.answer)) out.answer = p.answer as PintivReporterAskAnswer;
    for (const key of LABEL_LIST_KEYS) {
      const value = p[key];
      if (Array.isArray(value)) out[key] = labelsOf(value);
    }
    for (const key of FLAG_KEYS) {
      const value = p[key];
      if (typeof value === 'boolean') out[key] = value;
    }
  }
  return { name, properties: out };
}

const listeners = new Set<PintivEventListener>();
let nativeSubscription: EventSubscription | null = null;

function deliver(raw: NativeEvent): void {
  const event = sanitizeEvent(raw);
  if (event === null) return;
  // A copy: a listener may remove itself (or another) while this runs.
  for (const listener of Array.from(listeners)) {
    try {
      listener(event);
    } catch {
      debugWarn('An event listener threw; the error was dropped.');
    }
  }
}

function subscribeNative(module: Spec): void {
  if (nativeSubscription !== null) return;
  try {
    nativeSubscription = module.onEvent(deliver);
  } catch {
    nativeSubscription = null;
    debugWarn("Couldn't listen to the native module's events.");
    return;
  }
  callNative('setEventsEnabled', (m) => m.setEventsEnabled(true));
}

function unsubscribeNative(): void {
  const subscription = nativeSubscription;
  nativeSubscription = null;
  if (subscription === null) return;
  callNative('setEventsEnabled', (m) => m.setEventsEnabled(false));
  try {
    subscription.remove();
  } catch {
    // Already gone.
  }
}

/** `Pintiv.addEventListener`: see the README's Events. */
export function addEventListener(listener: PintivEventListener): PintivSubscription {
  let removed = false;
  const subscription: PintivSubscription = {
    remove: () => {
      if (removed) return;
      removed = true;
      listeners.delete(listener);
      if (listeners.size === 0) unsubscribeNative();
    },
  };
  if (typeof listener !== 'function') {
    debugWarn('addEventListener needs a function; ignored.');
    removed = true;
    return subscription;
  }
  if (!listeners.has(listener) && listeners.size >= MAX_LISTENERS) {
    debugWarn(`addEventListener: ${MAX_LISTENERS} listeners already; this one is ignored (remove the old ones).`);
    removed = true;
    return subscription;
  }
  listeners.add(listener);
  const module = nativeModule();
  if (module !== null) subscribeNative(module);
  return subscription;
}

/** Tests only: forgets every listener and the native subscription. */
export function resetEventsForTesting(): void {
  listeners.clear();
  nativeSubscription = null;
}
