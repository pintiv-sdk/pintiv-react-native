/**
 * `<PintivModal>`: React Native's `Modal`, with a name for pintiv's pin mode. On iOS and Android a
 * `Modal` on show is a screen of its own: pin mode shows the pins left on it, never those of the screen
 * under it. Without a name, its key comes from its content (its outermost `testID`), so two modals whose
 * content has different `testID`s keep their own pins anyway; a name is for two modals with the same
 * content, or none. The name is given once the modal is on show (its `onShow`), for that modal only:
 * the screen under it keeps its own name, and gets it back once the modal closes.
 *
 * Every other prop is `Modal`'s, passed as is (the app's own `onShow` still runs). On Android the
 * name renames the screen under it too while it shows (the Android SDK keeps one name for both), so
 * the modal gives the screen back the name it had (the last `setScreen`, or the navigation
 * tracking's, else none) once it's rendered with `visible={false}` (not when it's unmounted while
 * on show). On other platforms the name is ignored.
 */
import { Modal, Platform } from 'react-native';
import type { ModalProps } from 'react-native';
import { callNative } from './native';
import { MAX_SCREEN_NAME_LENGTH } from './Pintiv';
import { rememberedScreen } from './screenState';

/** Android: the names of the modals on show, so the screen's own name comes back once one closes. */
const shownOnAndroid = new Set<string>();

export interface PintivModalProps extends ModalProps {
  /** The modal's screen name in pin mode (at most 100 characters; never a person's name, email or ID). */
  name?: string;
}

/** The name kept for a modal: a non-empty string, cut to 100 characters; null otherwise. */
export function modalScreenName(name: unknown): string | null {
  if (typeof name !== 'string' || name.length === 0) return null;
  return name.slice(0, MAX_SCREEN_NAME_LENGTH);
}

export function PintivModal({ name, onShow, ...props }: PintivModalProps) {
  const kept = modalScreenName(name);
  if (kept === null || (Platform.OS !== 'ios' && Platform.OS !== 'android')) return <Modal {...props} onShow={onShow} />;
  if (Platform.OS === 'android' && props.visible === false && shownOnAndroid.delete(kept)) {
    // Closed: the screen under it gets its own name back.
    // None given yet: no name (the screen goes back to the activity's).
    const screen = rememberedScreen() ?? null;
    callNative('setScreen', (m) => m.setScreen(screen));
  }
  const shown = (event: Parameters<NonNullable<ModalProps['onShow']>>[0]) => {
    // The modal is on top now: the name is recorded for it (the native SDK never throws).
    callNative('setScreen', (m) => m.setScreen(kept));
    if (Platform.OS === 'android') shownOnAndroid.add(kept);
    void onShow?.(event);
  };
  return <Modal {...props} onShow={shown} />;
}
