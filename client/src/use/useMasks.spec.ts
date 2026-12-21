/**
 * @jest-environment jsdom
 */
/* eslint-disable @typescript-eslint/no-explicit-any, class-methods-use-this */
/// <reference types="vitest/globals" />
/*
 * `createMaskFromBinary` (used to store confirmed SAM masks): the mask is
 * registered locally before the upload so a render triggered by flagging
 * `hasMask` finds it, and a failed/empty upload rolls that registration back
 * and rejects — callers flag `hasMask` only after this resolves, so a
 * rejection must leave nothing behind that a later Save could point at.
 */
import {
  computed, defineComponent, h, nextTick, ref, shallowRef,
} from 'vue';
import { mount } from 'vue-media-annotator/testing/testUtils';
import type { AggregateMediaController } from 'vue-media-annotator/components/annotators/mediaControllerType';
import type { Handler } from 'vue-media-annotator/provides';
import { binaryMaskToCropped, DataArray, encode } from './rle';
import useMasks from './useMasks';

const mockUploadMask = jest.fn();
const mockBinaryMaskToImage = jest.fn();
/** The last binary mask handed to `binaryMaskToImage`, for canvas stubs. */
let mockMaskImage: { data: Uint8Array; width: number; height: number } | null = null;

const mockGetRLEMaskData = jest.fn(async () => ({ data: {} as unknown }));
vi.mock('platform/web-girder/api/annotation.service', () => ({
  getRLEMaskData: () => mockGetRLEMaskData(),
  uploadMask: (folderId: string, trackId: number, frameId: number, blob: Blob) => mockUploadMask(folderId, trackId, frameId, blob),
  deleteMask: jest.fn(async () => undefined),
}));

// The worker construction (import.meta) and worker pool cannot run under
// Jest's CommonJS transform; the RLE encode/decode path stays real.
vi.mock('./rleWorkerFactory', () => ({
  __esModule: true,
  default: jest.fn(() => ({
    postMessage: jest.fn(), terminate: jest.fn(), onmessage: null, onerror: null,
  })),
}));
const mockPreloadRLEMasks = jest.fn();
vi.mock('./usePreloadWorkers', () => ({
  createRLEPreloader: () => ({
    preloadRLEMasks: (...args: unknown[]) => mockPreloadRLEMasks(...args),
    clearQueue: jest.fn(),
    cancelPending: jest.fn(),
  }),
}));
vi.mock('./rle', async () => {
  const actual = await vi.importActual<typeof import('./rle')>('./rle');
  return {
    ...actual,
    binaryMaskToImage: (data: Uint8Array, width: number, height: number) => mockBinaryMaskToImage(data, width, height),
  };
});

/* Canvas plumbing for `getMaskBlobAndBoundsFromImage`, which jsdom lacks. */
function stubCanvas() {
  const rgbaFromMask = (width: number, height: number) => {
    const data = new Uint8ClampedArray(width * height * 4);
    if (mockMaskImage) {
      mockMaskImage.data.forEach((value, i) => {
        if (value) data[i * 4 + 3] = 255;
      });
    }
    return { data, width, height };
  };
  HTMLCanvasElement.prototype.getContext = jest.fn(() => ({
    drawImage: jest.fn(),
    putImageData: jest.fn(),
    createImageData: (width: number, height: number) => ({
      data: new Uint8ClampedArray(width * height * 4), width, height,
    }),
    getImageData: (x: number, y: number, width: number, height: number) => rgbaFromMask(width, height),
  })) as never;
  HTMLCanvasElement.prototype.toBlob = jest.fn((cb: (b: Blob | null) => void) => {
    cb(new Blob(['mask'], { type: 'image/png' }));
  }) as never;
  (globalThis as any).createImageBitmap = jest.fn(async () => ({
    width: mockMaskImage?.width ?? 0,
    height: mockMaskImage?.height ?? 0,
  }));
  (globalThis as any).OffscreenCanvas = class {
    width: number;

    height: number;

    constructor(width: number, height: number) {
      this.width = width;
      this.height = height;
    }

    getContext() {
      return {
        drawImage: jest.fn(),
        getImageData: (x: number, y: number, width: number, height: number) => rgbaFromMask(width, height),
      };
    }
  };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

// 4x2 mask covering columns 1-2 of both rows (row-major).
const maskData = new Uint8Array([0, 1, 1, 0, 0, 1, 1, 0]);
const mask = { data: maskData, width: 4, height: 2 };

function setup(visibleMaskIds: number[] = [], options: { frame?: number; playing?: boolean; maskMode?: boolean } = {}) {
  const handler = {
    updateRectBounds: jest.fn(),
    trackSelect: jest.fn(),
    save: jest.fn(),
    removeAnnotation: jest.fn(),
  } as unknown as Handler;
  const aggregateController = shallowRef({
    playing: ref(options.playing ?? false),
  } as unknown as AggregateMediaController);
  let api!: ReturnType<typeof useMasks>;
  const wrapper = mount(defineComponent({
    setup() {
      api = useMasks(
        ref(options.frame ?? 0),
        ref(0),
        ref('dataset-id'),
        handler,
        computed(() => options.maskMode ?? false),
        ref(visibleMaskIds),
        aggregateController,
        ref(null),
      );
      return {};
    },
    render() { return h('div'); },
  }));
  return { api, wrapper };
}

beforeEach(() => {
  stubCanvas();
  mockUploadMask.mockReset();
  mockMaskImage = null;
  mockBinaryMaskToImage.mockReset();
  mockBinaryMaskToImage.mockImplementation(async (data: Uint8Array, width: number, height: number) => {
    mockMaskImage = { data, width, height };
    return { width, height } as HTMLImageElement;
  });
});

afterEach(() => {
  // `useRLE` is module-level state shared between instances.
  setup().api.editorOptions.useRLE.value = true;
});

it('registers the RLE mask locally before the upload and keeps it after', async () => {
  const { api } = setup();
  let resolveUpload!: () => void;
  mockUploadMask.mockImplementation(() => new Promise<void>((resolve) => { resolveUpload = resolve; }));
  const pending = api.editorFunctions.createMaskFromBinary(7, 3, mask);
  // Registered synchronously, before any await: flagging `hasMask` right
  // after confirming triggers a render that must already find the mask.
  expect(api.getRLEMask(7, 3)).toEqual({
    rle: { size: [2, 4], counts: expect.any(String) },
    file_name: '7_3.png',
  });
  // Decoded locally as a bounding-box crop with the track color baked in
  const decoded = api.getCroppedMask(7, 3, '#ffffff');
  expect(decoded).toEqual(binaryMaskToCropped(maskData, 4, 2, '#ffffff'));
  expect(decoded?.frameWidth).toBe(4);
  expect(decoded?.frameHeight).toBe(2);
  // A different color is served as a recolored copy, not re-decoded
  const red = api.getCroppedMask(7, 3, '#ff0000');
  expect(red?.color).toBe('#ff0000');
  expect([red?.x, red?.y, red?.width, red?.height]).toEqual([1, 0, 2, 2]);
  await flush();
  expect(mockUploadMask).toHaveBeenCalledWith('dataset-id', 7, 3, expect.any(Blob));
  resolveUpload();
  await pending;
  expect(api.getRLEMask(7, 3)).toBeDefined();
  expect(api.editorOptions.loadingFrame.value).toBe(false);
});

it('rolls back the local registration and rejects when the upload fails', async () => {
  const { api } = setup([7]);
  mockUploadMask.mockRejectedValue(new Error('upload failed'));
  await expect(api.editorFunctions.createMaskFromBinary(7, 3, mask)).rejects.toThrow('upload failed');
  // Nothing left behind for a `hasMask` flag (or a Save) to point at.
  expect(api.getRLEMask(7, 3)).toBeUndefined();
  expect(api.getCroppedMask(7, 3, '#ffffff')).toBeUndefined();
  expect(api.editorOptions.maskWarningMessage.value).toContain('Missing RLE mask for track 7, frame 3');
  expect(api.editorOptions.hasMasks.value).toBe(false);
  expect(api.editorOptions.loadingFrame.value).toBe(false);
});

it('restores the mask the frame already had when replacing it fails', async () => {
  const { api } = setup([7]);
  mockUploadMask.mockResolvedValueOnce(undefined);
  await api.editorFunctions.createMaskFromBinary(7, 3, mask);
  const stored = api.getRLEMask(7, 3);
  const storedDecoded = api.getCroppedMask(7, 3, '#ffffff');
  const other = { data: new Uint8Array([1, 0, 0, 0, 1, 0, 0, 0]), width: 4, height: 2 };
  mockUploadMask.mockRejectedValueOnce(new Error('upload failed'));
  await expect(api.editorFunctions.createMaskFromBinary(7, 3, other)).rejects.toThrow('upload failed');
  expect(api.getRLEMask(7, 3)).toEqual(stored);
  expect(api.getCroppedMask(7, 3, '#ffffff')).toEqual(storedDecoded);
});

it('rejects an empty mask without uploading or registering anything', async () => {
  const { api } = setup();
  const empty = { data: new Uint8Array(8), width: 4, height: 2 };
  await expect(api.editorFunctions.createMaskFromBinary(7, 3, empty)).rejects.toThrow('empty');
  expect(mockUploadMask).not.toHaveBeenCalled();
  expect(api.getRLEMask(7, 3)).toBeUndefined();
});

it('rolls back the cached image and rejects on upload failure without RLE', async () => {
  const { api } = setup();
  api.editorOptions.useRLE.value = false;
  mockUploadMask.mockResolvedValueOnce(undefined);
  await api.editorFunctions.createMaskFromBinary(7, 3, mask);
  expect(api.getMask(7, 3)).toEqual(expect.objectContaining({ width: 4, height: 2 }));
  mockUploadMask.mockRejectedValueOnce(new Error('upload failed'));
  await expect(api.editorFunctions.createMaskFromBinary(7, 4, mask)).rejects.toThrow('upload failed');
  expect(api.getMask(7, 4)).toBeUndefined();
});

describe('preload window', () => {
  // Track 1 has a mask on every frame 0..299
  const rleData = () => {
    const [rle] = encode(new DataArray(new Uint8Array(8).fill(1), [2, 4, 1]));
    const frames: Record<number, { rle: typeof rle; file_name: string }> = {};
    for (let f = 0; f < 300; f += 1) frames[f] = { rle, file_name: `1_${f}.png` };
    return { 1: frames };
  };

  async function queuedFrames(playing: boolean, fps = 30) {
    mockPreloadRLEMasks.mockReset();
    mockGetRLEMaskData.mockResolvedValueOnce({ data: rleData() });
    const { api } = setup([1], { frame: 100, playing, maskMode: true });
    api.setFrameRate(fps);
    await api.getFolderRLEMasks('dataset-id');
    await flush();
    const frames = mockPreloadRLEMasks.mock.calls
      .flatMap(([, subset]) => Object.keys(subset[1] ?? {}).map(Number));
    return { min: Math.min(...frames), max: Math.max(...frames) };
  }

  it('prefetches only from the current frame forward while playing', async () => {
    const { min, max } = await queuedFrames(true);
    expect(min).toBe(100);
    expect(max).toBe(130); // 1s ahead at 30fps
  });

  it('keeps half a second behind the playhead when paused', async () => {
    const { min, max } = await queuedFrames(false);
    expect(min).toBe(85);
    expect(max).toBe(130);
  });

  it('looks at least one frame ahead when fps * seconds is below one', async () => {
    const { min, max } = await queuedFrames(true, 0.5);
    expect(min).toBe(100);
    expect(max).toBe(101);
  });
});

it('does not throw when cameras are not registered yet', async () => {
  const handler = {
    updateRectBounds: jest.fn(),
    trackSelect: jest.fn(),
    save: jest.fn(),
    removeAnnotation: jest.fn(),
  } as unknown as Handler;
  const camerasReady = ref(false);
  const playing = ref(false);
  const aggregateController = computed(() => {
    if (!camerasReady.value) {
      throw new Error('no camera controllers currently exist');
    }
    return { playing } as unknown as AggregateMediaController;
  });
  const errors: unknown[] = [];
  const spy = vi.spyOn(console, 'error').mockImplementation((...args) => {
    errors.push(args);
  });
  try {
    mount(defineComponent({
      setup() {
        useMasks(
          ref(0),
          ref(0),
          ref('dataset-id'),
          handler,
          computed(() => false),
          ref([1]),
          aggregateController,
          ref(null),
        );
        return {};
      },
      render() { return h('div'); },
    }));
    expect(errors).toEqual([]);
    camerasReady.value = true;
    await nextTick();
    playing.value = true;
    await nextTick();
    expect(errors).toEqual([]);
  } finally {
    spy.mockRestore();
  }
});
