import { vi } from 'vitest';

// Vitest 4 keeps Jest-style test globals, but not the `jest` object. Existing
// specs still call jest.fn / jest.spyOn / jest.useFakeTimers, so alias it.
Object.assign(globalThis, { jest: vi });
