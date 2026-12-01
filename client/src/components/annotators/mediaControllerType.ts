import type { Ref } from 'vue';

/**
 * AggregateMediaController provides an interface for time and a few
 * other properties of all cameras in the annotator window.
 *
 * See components/annotators/README.md for docs.
 */
export interface AggregateMediaController {
  currentTime: Readonly<Ref<number>>;
  frame: Readonly<Ref<number>>;
  flick: Readonly<Ref<number>>;
  lockedCamera: Readonly<Ref<boolean>>;
  maxFrame: Readonly<Ref<number>>;
  playing: Readonly<Ref<boolean>>;
  speed: Readonly<Ref<number>>;
  volume: Readonly<Ref<number>>;
  cameras: Readonly<Ref<string[]>>;
  cameraSync: Readonly<Ref<boolean>>;
  frameSize: Readonly<Ref<[number, number]>>;
  length: Readonly<Ref<number>>;
  expandedBounds: Readonly<Ref<{ left: number, top: number, right: number, bottom: number}>>;

  pause: () => void;
  play: () => void;
  resetZoom: (overRide?: { left: number, top: number, right: number, bottom: number}) => void;
  seek: (frame: number) => void;
  nextFrame: () => void;
  prevFrame: () => void;
  /** Move by `delta` frames (negative for backwards), clamped to [0, maxFrame] */
  stepFrames: (delta: number) => void;
  setVolume: (volume: number) => void;
  setSpeed: (speed: number) => void;
  toggleLockedCamera: () => void;
  getController: (cameraName: string) => MediaController;
  toggleSynchronizeCameras: (sync: boolean) => void;
  setExpandedBounds: (bounds: { left: number, top: number, right: number, bottom: number}) => void;
}

/**
 * MediaController provides some additional camera-specific
 * functions to control an individual camera
 */
export interface MediaController extends AggregateMediaController {
  cameraName: Readonly<Ref<string>>;
  duration: Readonly<Ref<number>>;
  filename: Readonly<Ref<string>>;
  flick: Readonly<Ref<number>>;
  frameSize: Readonly<Ref<[number, number]>>;
  length: Readonly<Ref<number>>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  geoViewerRef: Readonly<Ref<any>>;
  /** @deprecated may be removed in a future release */
  syncedFrame: Readonly<Ref<number>>;

  centerOn(coords: { x: number; y: number; z: number }): void;
  setCursor(camera: string): void;
  setImageCursor(icon: string, editing?: boolean): void;
  imageCursor: Readonly<Ref<string>>;
  imageCursorEditing: Readonly<Ref<boolean>>;
  resetMapDimensions(width: number, height: number, margin?: number): void;
}
