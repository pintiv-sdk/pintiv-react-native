/**
 * `<PintivMask>`: everything inside it is masked in pintiv's screenshots. It renders the native
 * `PintivMaskView` (src/specs/PintivMaskViewNativeComponent.ts), which sets the native SDKs' mask
 * flag on itself; the native SDKs paint the box, in memory, before an image is shown, kept or sent.
 * Without pintiv's native module (Expo Go) it renders a plain `View` with the same props, so the
 * layout is the same and nothing is captured anyway.
 *
 * Password fields need no `<PintivMask>`: a `TextInput` with `secureTextEntry` is masked by the
 * native SDKs as it is.
 */
import { View } from 'react-native';
import type { ViewProps } from 'react-native';
import { hasNativeModule } from './native';
import PintivMaskView from './specs/PintivMaskViewNativeComponent';

export interface PintivMaskProps extends ViewProps {
  /** False sets no mask (for a mask that is conditional); it unmasks nothing. True by default. */
  masked?: boolean;
}

export function PintivMask({ masked = true, ...props }: PintivMaskProps) {
  if (!hasNativeModule()) return <View {...props} />;
  return <PintivMaskView {...props} masked={masked !== false} />;
}
