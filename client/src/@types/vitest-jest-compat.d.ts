/// <reference types="vitest/globals" />

declare global {
  // Existing specs still use the Jest mock helpers; Vitest exposes them on `vi`.
  // eslint-disable-next-line no-var, vars-on-top
  var jest: typeof import('vitest').vi;

  namespace jest {
    // maskLayer.spec.ts types geojs stubs as jest.Mock.
    type Mock = import('vitest').Mock;
  }
}

export {};
