import { findNodeHandle } from 'react-native';
import { hasNativeModule } from './native';

/**
 * A view for `from` and `tour.anchor`: a component ref (`useRef` or `createRef`, as passed to a
 * component's `ref`), the component instance itself, or its React tag. Null or undefined is none.
 */
export type PintivViewRef = { readonly current: unknown } | object | number | null | undefined;

/**
 * The tag the native module resolves to the view, or -1 for none (or a ref that isn't mounted).
 * Without the native module (Expo Go, and Android in this iOS-only version) nothing is looked up:
 * `findNodeHandle` can log a React error in a development bundle (a class component in StrictMode),
 * and the tag would go nowhere.
 */
export function viewTag(ref: PintivViewRef): number {
  try {
    if (ref === null || ref === undefined || !hasNativeModule()) return -1;
    if (typeof ref === 'number') return Number.isInteger(ref) && ref > 0 && ref <= 0x7fffffff ? ref : -1;
    if (typeof ref !== 'object') return -1;
    const target: unknown = 'current' in ref ? (ref as { current: unknown }).current : ref;
    if (target === null || target === undefined || typeof target !== 'object') return -1;
    const tag = findNodeHandle(target as Parameters<typeof findNodeHandle>[0]);
    return typeof tag === 'number' && Number.isInteger(tag) && tag > 0 && tag <= 0x7fffffff ? tag : -1;
  } catch {
    return -1;
  }
}
