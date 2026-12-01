import { DEFAULT_FRAME_SKIP_AMOUNT, normalizeFrameSkipAmount } from './frameSkip';

describe('normalizeFrameSkipAmount', () => {
  it('defaults to 5 for missing or invalid values', () => {
    expect(DEFAULT_FRAME_SKIP_AMOUNT).toBe(5);
    [undefined, null, '10', 0, -3, 0.4, Number.NaN, Infinity].forEach((value) => {
      expect(normalizeFrameSkipAmount(value)).toBe(DEFAULT_FRAME_SKIP_AMOUNT);
    });
  });

  it('accepts positive values, rounding to whole frames', () => {
    expect(normalizeFrameSkipAmount(1)).toBe(1);
    expect(normalizeFrameSkipAmount(10)).toBe(10);
    expect(normalizeFrameSkipAmount(7.6)).toBe(8);
  });
});
