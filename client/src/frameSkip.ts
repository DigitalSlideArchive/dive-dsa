/** Default number of frames moved by the multi-frame skip controls */
export const DEFAULT_FRAME_SKIP_AMOUNT = 5;

/** Coerce a configured frame skip amount to a positive integer, or the default */
export function normalizeFrameSkipAmount(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value) && value >= 1) {
    return Math.round(value);
  }
  return DEFAULT_FRAME_SKIP_AMOUNT;
}
