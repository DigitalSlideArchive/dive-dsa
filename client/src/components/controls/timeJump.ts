/**
 * Helpers for the jump-to-time / jump-to-frame dialogs.
 */

/** Format seconds as HH:MM:SS.mmm (milliseconds dropped when zero) */
export function formatTime(seconds: number): string {
  const safe = Number.isFinite(seconds) && seconds > 0 ? seconds : 0;
  const totalMs = Math.round(safe * 1000);
  const ms = totalMs % 1000;
  const totalSeconds = Math.floor(totalMs / 1000);
  const s = totalSeconds % 60;
  const m = Math.floor(totalSeconds / 60) % 60;
  const h = Math.floor(totalSeconds / 3600);
  const pad = (n: number, w = 2) => n.toString().padStart(w, '0');
  const base = `${pad(h)}:${pad(m)}:${pad(s)}`;
  return ms ? `${base}.${pad(ms, 3)}` : base;
}

/**
 * Parse a time string into seconds. Accepts `SS`, `MM:SS` or `HH:MM:SS`,
 * each optionally with fractional seconds (e.g. `1:02.5`).
 * Returns null if the input is not a valid, non-negative time.
 */
export function parseTimeInput(input: string): number | null {
  const trimmed = input.trim();
  if (!trimmed) {
    return null;
  }
  const parts = trimmed.split(':');
  if (parts.length > 3) {
    return null;
  }
  const last = parts.length - 1;
  let total = 0;
  for (let i = 0; i < parts.length; i += 1) {
    const part = parts[i].trim();
    // Only the seconds component may be fractional
    const pattern = i === last ? /^\d+(\.\d+)?$|^\.\d+$/ : /^\d+$/;
    if (!pattern.test(part)) {
      return null;
    }
    const value = parseFloat(part);
    // Minutes and seconds after the first component must be < 60
    if (i > 0 && value >= 60) {
      return null;
    }
    total = (total * 60) + value;
  }
  return total;
}

/** Convert seconds to the nearest annotation frame, clamped to [0, maxFrame] */
export function timeToFrame(seconds: number, frameRate: number, maxFrame: number): number {
  if (!Number.isFinite(frameRate) || frameRate <= 0) {
    return 0;
  }
  return clampFrame(Math.round(seconds * frameRate), maxFrame);
}

/** Clamp a frame number to [0, maxFrame] as an integer */
export function clampFrame(frame: number, maxFrame: number): number {
  if (!Number.isFinite(frame)) {
    return 0;
  }
  return Math.min(Math.max(Math.round(frame), 0), Math.max(maxFrame, 0));
}
