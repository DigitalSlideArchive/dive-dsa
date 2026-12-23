/**
 * Gaps in girder_web_components' own typings. The package `exports` publish
 * no types, so tsconfig maps `@girder/components` at `src/index.d.ts`.
 */
/* eslint-disable import/prefer-default-export */
import type { AxiosInstance } from 'axios';

declare module '@girder/components' {
  interface RestClient {
    _axios: AxiosInstance;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    on(event: string, handler: (payload?: any) => void): void;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    off(event: string, handler: (payload?: any) => void): void;
    emit(event: string, payload?: unknown): void;
  }

  export function usefileUploader(options: {
    girderRest: RestClient;
    onFilesChanged?: (files: unknown[]) => void;
    onError?: (payload: { error: unknown; file?: { file?: { name?: string } } }) => void;
    onDone?: (results: unknown) => void;
  }): Record<string, unknown>;
}
