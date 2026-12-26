/**
 * The screen name the app (or its navigation tracking) gave last, not counting a `<PintivModal>`'s:
 * on Android a modal's name renames the screen under it too, so the modal gives this one back
 * once it closes.
 */
let last: string | null | undefined;

export function rememberScreen(name: string | null): void {
  last = name;
}

/** The screen name given last (undefined: none yet). */
export function rememberedScreen(): string | null | undefined {
  return last;
}

/** Tests only: forgets it. */
export function forgetScreenForTesting(): void {
  last = undefined;
}
