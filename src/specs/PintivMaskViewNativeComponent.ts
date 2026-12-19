/**
 * The Fabric view's spec: `PintivMaskView`, the native view behind `<PintivMask>`. React Native's
 * codegen reads this file and makes the view's props for both native halves: on iOS the view sets
 * `pintivMasked` on itself, on Android `View.pintivMasked`, so the native SDKs paint a solid box over
 * it and everything inside it in every screenshot (in memory, before the image is shown, kept or
 * sent).
 *
 * `masked` false sets no mask: the view then masks nothing and unmasks nothing (a password field or
 * a web view inside it stays masked, as the native SDKs' defaults say).
 */
import type { CodegenTypes, ViewProps } from 'react-native';
import { codegenNativeComponent } from 'react-native';

export interface NativeProps extends ViewProps {
  masked?: CodegenTypes.WithDefault<boolean, true>;
}

export default codegenNativeComponent<NativeProps>('PintivMaskView');
