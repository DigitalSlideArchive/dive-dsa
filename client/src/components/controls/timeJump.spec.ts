import {
  clampFrame, formatTime, parseTimeInput, timeToFrame,
} from './timeJump';

describe('timeJump', () => {
  it('parses SS, MM:SS and HH:MM:SS', () => {
    expect(parseTimeInput('42')).toBe(42);
    expect(parseTimeInput('1:02')).toBe(62);
    expect(parseTimeInput('01:02:03')).toBe(3723);
    expect(parseTimeInput(' 1:02.5 ')).toBe(62.5);
    expect(parseTimeInput('.5')).toBe(0.5);
    expect(parseTimeInput('90')).toBe(90);
  });

  it('rejects invalid time input', () => {
    ['', '  ', 'abc', '1:60', '1:2:60', '1:2:3:4', '-5', '1.5:00', '1::2', '1:02x']
      .forEach((value) => expect(parseTimeInput(value)).toBeNull());
  });

  it('formats seconds', () => {
    expect(formatTime(0)).toBe('00:00:00');
    expect(formatTime(3723)).toBe('01:02:03');
    expect(formatTime(62.5)).toBe('00:01:02.500');
    expect(formatTime(-1)).toBe('00:00:00');
    expect(parseTimeInput(formatTime(62.5))).toBe(62.5);
  });

  it('converts time to a clamped frame', () => {
    expect(timeToFrame(2, 30, 1000)).toBe(60);
    expect(timeToFrame(1.01, 30, 1000)).toBe(30);
    expect(timeToFrame(100, 30, 1000)).toBe(1000);
    expect(timeToFrame(2, 0, 1000)).toBe(0);
  });

  it('clamps frames', () => {
    expect(clampFrame(-3, 10)).toBe(0);
    expect(clampFrame(4.6, 10)).toBe(5);
    expect(clampFrame(20, 10)).toBe(10);
    expect(clampFrame(Number.NaN, 10)).toBe(0);
  });
});
