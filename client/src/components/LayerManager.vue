<script lang="ts">
import {
  defineComponent, watch, PropType, Ref, ref, computed, toRef, onBeforeUnmount, getCurrentInstance,
} from 'vue';

import { UISettingsKey } from 'vue-media-annotator/ConfigurationManager';
import { useUser } from 'platform/web-girder/store/useUser';
import geo, { GeoEvent } from 'geojs';
import VideoLayerManager from 'vue-media-annotator/layers/MediaLayers/videoLayerManager';
import MaskLayer, { SegmentationPreviewOpacity } from 'vue-media-annotator/layers/MediaLayers/maskLayer';
import MaskEditorLayer from 'vue-media-annotator/layers/MediaLayers/maskEditorLayer';
import maskPerf from 'vue-media-annotator/use/maskPerf';
import {
  binaryMaskToCropped, CroppedMask, decodeRLECropped, rleObjectToImageSync,
} from 'vue-media-annotator/use/rle';
import { TrackWithContext } from '../BaseFilterControls';
import { injectAggregateController } from './annotators/useMediaController';
import RectangleLayer from '../layers/AnnotationLayers/RectangleLayer';
import PolygonLayer from '../layers/AnnotationLayers/PolygonLayer';
import PointLayer from '../layers/AnnotationLayers/PointLayer';
import LineLayer from '../layers/AnnotationLayers/LineLayer';
import TailLayer from '../layers/AnnotationLayers/TailLayer';

import EditAnnotationLayer, { EditAnnotationTypes } from '../layers/EditAnnotationLayer';
import SegmentationPointsLayer from '../layers/AnnotationLayers/SegmentationPointsLayer';
import { FrameDataTrack, mergeBounds } from '../layers/LayerTypes';
import TextLayer, { FormatTextRow } from '../layers/AnnotationLayers/TextLayer';
import TimeLayer from '../layers/AnnotationLayers/TimeLayer';
import AttributeLayer from '../layers/AnnotationLayers/AttributeLayer';
import AttributeBoxLayer from '../layers/AnnotationLayers/AttributeBoxLayer';
import type { AnnotationId } from '../BaseAnnotation';
import { geojsonToBound } from '../utils';
import { VisibleAnnotationTypes } from '../layers';
import ToolTipLayer from '../layers/UILayers/ToolTipLayer';
import ToolTipWidget from '../layers/UILayers/ToolTipWidget.vue';
import { ToolTipWidgetData } from '../layers/UILayers/UILayerTypes';
import AttributeColorKey from '../layers/UILayers/AttributeColorKey.vue';
import {
  useHandler,
  useSelectedTrackId,
  useTrackFilters,
  useTrackStyleManager,
  useEditingMode,
  useVisibleModes,
  useSelectedKey,
  useMultiSelectList,
  useAnnotatorPreferences,
  useGroupStyleManager,
  useCameraStore,
  useSelectedCamera,
  useConfiguration,
  useAttributes,
  useMasks,
  useVisualMaskManager,
  useVisualMaskStyleManager,
  useSegmentationPrompt,
} from '../provides';

const useworker = true;
/** LayerManager is a component intended to be used as a child of an Annotator.
 *  It provides logic for switching which layers are visible, but more importantly
 *  it maps Track objects into their respective layer representations.
 *  LayerManager emits high-level events when track features get selected or updated.
 */
export default defineComponent({
  components: {
    AttributeColorKey,
  },
  props: {
    formatTextRow: {
      type: Function as PropType<FormatTextRow | undefined>,
      default: undefined,
    },
    colorBy: {
      type: String as PropType<'group' | 'track'>,
      default: 'track',
    },
    camera: {
      type: String,
      default: 'singleCam',
    },
    overlays: {
      type: Array as PropType<
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      {filename: string; id: string; url: string; metadata?: Record<string, any>}[]>,
      default: () => [],
    },
  },
  setup(props) {
    const { user } = useUser();
    const handler = useHandler();
    const cameraStore = useCameraStore();
    const selectedCamera = useSelectedCamera();
    const configMan = useConfiguration();
    const attributes = useAttributes();
    const getUISetting = (key: UISettingsKey) => (configMan.getUISetting(key));
    const {
      getMask, editorOptions, editorFunctions, getRLEMask, getCroppedMask, setMaskColorResolver,
    } = useMasks();

    const trackStore = cameraStore.camMap.value.get(props.camera)?.trackStore;
    const groupStore = cameraStore.camMap.value.get(props.camera)?.groupStore;
    if (!trackStore || !groupStore) {
      throw Error(`TrackStore: ${trackStore} or GroupStore: ${groupStore} are undefined for camera ${props.camera}`);
    }
    const enabledTracksRef = useTrackFilters().enabledAnnotations;
    const selectedTrackIdRef = useSelectedTrackId();
    const multiSeletListRef = useMultiSelectList();
    const editingModeRef = useEditingMode();
    const visibleModesRef = useVisibleModes();
    const selectedKeyRef = useSelectedKey();
    const trackStyleManager = useTrackStyleManager();
    const groupStyleManager = useGroupStyleManager();
    const visualMaskManager = useVisualMaskManager();
    const visualMaskStyleManager = useVisualMaskStyleManager();
    const annotatorPrefs = useAnnotatorPreferences();
    const typeStylingRef = computed(() => {
      if (props.colorBy === 'group') {
        return groupStyleManager.typeStyling.value;
      }
      return trackStyleManager.typeStyling.value;
    });

    const annotator = injectAggregateController().value.getController(props.camera);
    const frameNumberRef = annotator.frame;
    const flickNumberRef = annotator.flick;

    const videoLayerManager = new VideoLayerManager({ annotator, typeStyling: typeStylingRef });
    const maskLayer = new MaskLayer({
      annotator,
      typeStyling: typeStylingRef,
    });
    // Separate layer for the unconfirmed magic-wand mask preview, so it can
    // render at 75% without changing the (user-adjustable) stored-mask opacity.
    const segmentationPreviewMaskLayer = new MaskLayer({
      annotator,
      typeStyling: typeStylingRef,
    });
    segmentationPreviewMaskLayer.setOpacity(SegmentationPreviewOpacity);
    // Cropped, colored preview per mask buffer, so redraws do not convert again.
    const previewMaskCache = new WeakMap<Uint8Array, CroppedMask>();
    const getPreviewMask = (mask: { data: Uint8Array; width: number; height: number }, color: string) => {
      let converted = previewMaskCache.get(mask.data);
      if (!converted || converted.color !== color) {
        converted = binaryMaskToCropped(mask.data, mask.width, mask.height, color);
        previewMaskCache.set(mask.data, converted);
      }
      return converted;
    };

    // Mask colors are baked into the decoded textures, so the decoder needs
    // each track's color ahead of drawing: the style type it was last drawn
    // with, else the track's own type.
    const maskStyleTypes = new Map<number, string>();
    const maskColor = (type: string | undefined) => (type ? typeStylingRef.value.color(type) : '#ffffff');
    setMaskColorResolver((trackId: number) => maskColor(
      maskStyleTypes.get(trackId) ?? trackStore?.getPossible(trackId)?.getType(0)[0],
    ));
    const maskEditorLayer = new MaskEditorLayer({
      annotator, typeStyling: typeStylingRef, editorOptions, editorFunctions,
    });
    const overlayFilters: Ref<{
        videoLayerTransparencyVals: number[][][],
        videoLayerColorTransparencyOn: boolean,
        colorScaleOn: boolean,
        colorScaleMatrix: number[],
        id: number;
      }[]> = ref([]);
    // SVG recolor filters, now only used by the mask editor (which paints
    // white and saves what it paints); stored masks carry their color.
    const maskFilters: Ref<Record<string, string>> = ref({});

    const getOrCreateFilter = (type: string, hexColor: string) => {
      const r = parseInt(hexColor.slice(1, 3), 16);
      const g = parseInt(hexColor.slice(3, 5), 16);
      const b = parseInt(hexColor.slice(5, 7), 16);
      const colorString = `rgb(${r}, ${g}, ${b})`;
      // Only replace the object (re-rendering the filter <defs>) when the
      // color actually changes; this runs for every masked track every frame.
      if (maskFilters.value[type] !== colorString) {
        maskFilters.value = { ...maskFilters.value, [type]: colorString };
      }
      return colorString;
    };
    if (props.overlays && props.overlays.length) {
      for (let i = 0; i < props.overlays.length; i += 1) {
        videoLayerManager.addOverlay({
          url: props.overlays[i].url,
          opacity: props.overlays[i].metadata?.opacity || 1.0,
          metadata: props.overlays[i].metadata,
        });
      }
    }

    const visualMaskRectLayer = new RectangleLayer({
      annotator,
      stateStyling: visualMaskStyleManager.stateStyles,
      typeStyling: visualMaskStyleManager.typeStyling,
    });
    const rectAnnotationLayer = new RectangleLayer({
      annotator,
      stateStyling: trackStyleManager.stateStyles,
      typeStyling: typeStylingRef,
    });
    const polyAnnotationLayer = new PolygonLayer({
      annotator,
      stateStyling: trackStyleManager.stateStyles,
      typeStyling: typeStylingRef,
    });

    const lineLayer = new LineLayer({
      annotator,
      stateStyling: trackStyleManager.stateStyles,
      typeStyling: typeStylingRef,
    });
    const pointLayer = new PointLayer({
      annotator,
      stateStyling: trackStyleManager.stateStyles,
      typeStyling: typeStylingRef,
    });
    const tailLayer = new TailLayer({
      annotator,
      stateStyling: trackStyleManager.stateStyles,
      typeStyling: typeStylingRef,
    }, trackStore);

    const textLayer = new TextLayer({
      annotator,
      stateStyling: trackStyleManager.stateStyles,
      typeStyling: typeStylingRef,
      formatter: props.formatTextRow,
    });
    const timeLayer = new TimeLayer({
      annotator,
      stateStyling: trackStyleManager.stateStyles,
      typeStyling: typeStylingRef,
    });

    const attributeBoxLayer = new AttributeBoxLayer({
      annotator,
      stateStyling: trackStyleManager.stateStyles,
      typeStyling: typeStylingRef,
    });

    const attributeLayer = new AttributeLayer({
      annotator,
      stateStyling: trackStyleManager.stateStyles,
      typeStyling: typeStylingRef,
    });

    const editAnnotationLayer = new EditAnnotationLayer({
      annotator,
      stateStyling: trackStyleManager.stateStyles,
      typeStyling: typeStylingRef,
      type: 'rectangle',
    });
    const visualMaskEditLayer = new EditAnnotationLayer({
      annotator,
      stateStyling: visualMaskStyleManager.stateStyles,
      typeStyling: visualMaskStyleManager.typeStyling,
      type: 'rectangle',
    });

    const segmentationPrompt = useSegmentationPrompt();
    if (segmentationPrompt) {
      const segmentationPointsLayer = new SegmentationPointsLayer(annotator);
      // Prompt points only belong to the frame and camera being segmented.
      watch(
        [segmentationPrompt.points, frameNumberRef, selectedCamera],
        () => {
          const { points, labels, frameNum } = segmentationPrompt.points.value;
          if (points.length && frameNum === frameNumberRef.value && selectedCamera.value === props.camera) {
            segmentationPointsLayer.updatePoints(points, labels);
          } else {
            segmentationPointsLayer.clear();
          }
        },
        { deep: true },
      );
    }
    const confirmSegmentation = () => {
      if (segmentationPrompt && selectedCamera.value === props.camera) segmentationPrompt.confirm();
    };
    editAnnotationLayer.bus.$on('confirm-annotation', confirmSegmentation);
    onBeforeUnmount(() => {
      editAnnotationLayer.bus.$off('confirm-annotation', confirmSegmentation);
      editAnnotationLayer.destroy();
      visualMaskEditLayer.destroy();
    });

    const updateAttributes = () => {
      const newList = attributes.value.filter((item) => item.render).sort((a, b) => {
        if (a.render && b.render) {
          return (a.render.order - b.render.order);
        }
        return 0;
      });
      const userLogin = user.value?.login as string || '';
      attributeLayer.updateRenderAttributes(newList, userLogin);
      attributeBoxLayer.updateRenderAttributes(newList);
    };
    updateAttributes();

    const toolTipLayer = new ToolTipLayer(annotator);
    const hoverOvered: Ref<ToolTipWidgetData[]> = ref([]);
    const toolTipWidgetProps = {
      color: typeStylingRef.value.color,
      dataList: hoverOvered,
      selected: selectedTrackIdRef,
      stateStyling: trackStyleManager.stateStyles,
    };
    const appContext = getCurrentInstance()?.appContext ?? null;
    toolTipLayer.addDOMWidget(
      'customToolTip',
      ToolTipWidget,
      toolTipWidgetProps,
      { x: 10, y: 10 },
      appContext,
    );

    const includesAttributeKey = computed(() => visibleModesRef.value.includes('attributeKey'));
    function updateLayers(
      frame: number,
      editingTrack: false | EditAnnotationTypes,
      selectedTrackId: AnnotationId | null,
      multiSelectList: readonly AnnotationId[],
      enabledTracks: readonly TrackWithContext[],
      visibleModes: readonly VisibleAnnotationTypes[],
      selectedKey: string,
      colorBy: string,
    ) {
      const perfUpdateStart = maskPerf.now();
      const currentFrameIds: AnnotationId[] | undefined = trackStore?.intervalTree
        .search([frame, frame])
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        .map((str: any) => parseInt(str, 10));
      const inlcudesTooltip = visibleModes.includes('tooltip');
      let globalBounds = {
        left: 0, top: 0, right: annotator.frameSize.value[0], bottom: annotator.frameSize.value[1],
      };
      rectAnnotationLayer.setHoverAnnotations(inlcudesTooltip);
      polyAnnotationLayer.setHoverAnnotations(inlcudesTooltip);
      if (!inlcudesTooltip) {
        hoverOvered.value = [];
      }

      const frameData = [] as FrameDataTrack[];
      const editingTracks = [] as FrameDataTrack[];
      const visualMaskFrameData = [] as FrameDataTrack[];
      const frameSize = annotator.frameSize.value;
      visualMaskManager.getMasks(props.camera).forEach((visualMask) => {
        if (!visualMask.enabled) {
          return;
        }
        const features = visualMask.getFeature(frame, frameSize);
        if (!features) {
          return;
        }
        visualMaskFrameData.push({
          selected: visualMaskManager.selectedMaskId.value === visualMask.id,
          editing: visualMaskManager.editingMaskId.value === visualMask.id,
          track: visualMask as never,
          groups: [],
          features,
          styleType: [visualMask.styleKey, 1],
        });
      });
      (currentFrameIds || []).forEach(
        (trackId: AnnotationId) => {
          if (trackStore?.annotationIds.value.length === 0) {
            return; // No annotations so just skip the updating
          }
          const track = trackStore?.get(trackId);
          if (track === undefined) {
            // Track may be located in another Camera
            // TODO: Find a better way to represent tracks outside of cameras
            return;
          }

          const enabledIndex = enabledTracks.findIndex(
            (trackWithContext) => trackWithContext.annotation.id === trackId,
          );
          if (enabledIndex !== -1) {
            const [features] = track.getFeature(frame);
            const groups = cameraStore.lookupGroups(track.id);
            const trackStyleType = track.getType(
              enabledTracks[enabledIndex].context.confidencePairIndex,
            );
            const groupStyleType = groups?.[0]?.getType() ?? cameraStore.defaultGroup;
            const trackFrame = {
              selected: ((selectedTrackId === track.trackId)
                || (multiSelectList.includes(track.trackId))),
              editing: editingTrack,
              track,
              groups,
              features,
              styleType: colorBy === 'group' ? groupStyleType : trackStyleType,
            };
            frameData.push(trackFrame);
            if (trackFrame.selected) {
              if (editingTrack && props.camera === selectedCamera.value) {
                editingTracks.push(trackFrame);
              }
              if (annotator.lockedCamera.value) {
                if (trackFrame.features?.bounds) {
                  const coords = {
                    x: (trackFrame.features.bounds[0] + trackFrame.features.bounds[2]) / 2.0,
                    y: (trackFrame.features.bounds[1] + trackFrame.features.bounds[3]) / 2.0,
                    z: 0,
                  };
                  annotator.centerOn(coords);
                }
              }
            }
          }
        },
      );

      if (visibleModes.includes('VisualMask')) {
        visualMaskRectLayer.setDisableClicking(false);
        visualMaskRectLayer.setDrawingOther([]);
        visualMaskRectLayer.changeData(visualMaskFrameData);
      } else {
        // disable() clears data only; keep click handlers from emitting deselection.
        visualMaskRectLayer.setDisableClicking(true);
        visualMaskRectLayer.disable();
      }

      if (visibleModes.includes('rectangle')) {
        //We modify rects opacity/thickness if polygons are visible or not
        rectAnnotationLayer.setDrawingOther(visibleModes);
        rectAnnotationLayer.changeData(frameData);
      } else {
        rectAnnotationLayer.disable();
      }
      if (visibleModes.includes('Polygon')) {
        polyAnnotationLayer.setDrawingOther(visibleModes.includes('rectangle'));
        polyAnnotationLayer.changeData(frameData);
      } else {
        polyAnnotationLayer.disable();
      }
      if (visibleModes.includes('LineString')) {
        lineLayer.changeData(frameData);
      } else {
        lineLayer.disable();
      }
      if (visibleModes.includes('TrackTail')) {
        tailLayer.updateSettings(
          frame,
          annotatorPrefs.value.trackTails.before,
          annotatorPrefs.value.trackTails.after,
        );
        tailLayer.changeData(frameData);
      } else {
        tailLayer.disable();
      }

      if (visibleModes.includes('overlays')) {
        overlayFilters.value = videoLayerManager.updateSettings(frame, annotatorPrefs.value.overlays);
        globalBounds = mergeBounds(videoLayerManager.getBounds(), globalBounds);
      } else {
        videoLayerManager.disable();
      }

      // Magic-wand masks for this frame and camera: unconfirmed results, and
      // accepted ones still uploading. One per track (the first, the live
      // preview, wins); each replaces any stored mask for its track below.
      const previewMasks = (segmentationPrompt?.previewMasks?.value ?? [])
        .filter((preview) => preview.frameNum === frame
          && (preview.camera ?? selectedCamera.value) === props.camera)
        .filter((preview, index, list) => list.findIndex((p) => p.trackId === preview.trackId) === index);
      const previewTrackIds = new Set(previewMasks.map((preview) => preview.trackId));

      let perfMasksExpected = 0;
      let perfMasksDrawn = 0;
      if (visibleModes.includes('Mask')) {
        const perfCollectStart = maskPerf.now();
        const maskItems: { trackId: number; mask: CroppedMask }[] = [];
        const maskImages: { trackId: number; image: HTMLImageElement; color: string }[] = [];
        frameData.forEach((track) => {
          if (track.features?.hasMask && !previewTrackIds.has(track.track.id)) {
            perfMasksExpected += 1;
            const trackId = track.track.id;
            const type = track.styleType[0];
            maskStyleTypes.set(trackId, type);
            const color = maskColor(type);
            if (editorOptions.useRLE.value && !useworker) {
              const rle = getRLEMask(trackId, frame);
              if (rle) {
                maskItems.push({ trackId, mask: decodeRLECropped(rle.rle, color) });
              }
            } else if (editorOptions.useRLE.value) {
              const mask = getCroppedMask(trackId, frame, color);
              if (mask) {
                maskItems.push({ trackId, mask });
              }
            } else {
              const image = getMask(trackId, frame);
              if (image) {
                maskImages.push({ trackId, image, color });
              }
            }
          }
        });
        // Selected track draws last, on top of overlapping masks
        if (selectedTrackId !== null) {
          const sel = maskItems.findIndex((item) => item.trackId === selectedTrackId);
          if (sel !== -1) maskItems.push(...maskItems.splice(sel, 1));
        }
        maskPerf.end('layer.maskCollect', perfCollectStart);
        perfMasksDrawn = maskItems.length || maskImages.length;
        const perfDrawStart = maskPerf.now();
        if (maskImages.length) {
          maskLayer.setImages(maskImages);
        } else {
          maskLayer.setMasks(maskItems);
        }
        if (perfMasksDrawn) maskPerf.end('layer.maskDraw', perfDrawStart);
      } else {
        maskLayer.disable();
      }
      maskPerf.masksRendered(frame, perfMasksExpected, perfMasksDrawn);

      // Show the preview mask itself at preview opacity instead of a polygon
      // outline. Independent of the stored-Mask layer above (the frame is
      // not flagged `hasMask` until the result is confirmed).
      const previewData = previewMasks.flatMap((preview) => {
        const previewType = frameData.find((track) => track.track.id === preview.trackId)?.styleType[0]
          ?? trackStore?.getPossible(preview.trackId)?.getType(0)[0];
        if (!previewType) return [];
        return [{
          trackId: preview.trackId,
          mask: getPreviewMask(preview.mask, maskColor(previewType)),
        }];
      });
      if (previewData.length) {
        segmentationPreviewMaskLayer.setMasks(previewData);
      } else {
        segmentationPreviewMaskLayer.disable();
      }

      pointLayer.changeData(frameData);
      if (visibleModes.includes('text')) {
        textLayer.changeData(frameData);
        attributeBoxLayer.changeData(frameData);
        attributeLayer.setFrame(frame);
        attributeLayer.changeData(frameData);
        globalBounds = mergeBounds(attributeLayer.getBounds(), globalBounds);
        globalBounds = mergeBounds(attributeBoxLayer.getBounds(), globalBounds);
      } else {
        textLayer.disable();
        attributeLayer.disable();
        attributeBoxLayer.disable();
      }
      if (visibleModes.includes('Time')) {
        timeLayer.changeData(frameData);
      } else {
        timeLayer.disable();
      }

      const editingVisualMask = props.camera === selectedCamera.value
        ? visualMaskManager.getEditingMask(props.camera)
        : undefined;
      if (editingVisualMask) {
        const visualMaskFrame = {
          selected: true,
          editing: true,
          track: editingVisualMask as never,
          groups: [],
          features: editingVisualMask.getFeature(frame, frameSize),
          styleType: [editingVisualMask.styleKey, 1] as [string, number],
        };
        editAnnotationLayer.disable();
        maskEditorLayer.disable();
        visualMaskEditLayer.setType('rectangle');
        visualMaskEditLayer.setKey('');
        visualMaskEditLayer.changeData([visualMaskFrame]);
        annotator.setImageCursor('mdi-vector-rectangle', true);
        rectAnnotationLayer.setDisableClicking(false);
      } else if (selectedTrackId !== null) {
        if ((editingTrack) && !(currentFrameIds || []).includes(selectedTrackId)
        && props.camera === selectedCamera.value) {
          const editTrack = trackStore?.getPossible(selectedTrackId);
          if (editTrack === undefined) {
            throw new Error(`trackMap missing trackid ${selectedTrackId}`);
          }
          const [real, lower, upper] = editTrack.getFeature(frame);
          const features = real || lower || upper;
          const trackFrame = {
            selected: true,
            editing: true,
            track: editTrack,
            groups: cameraStore.lookupGroups(editTrack.id),
            features: (features && features.interpolate) ? features : null,
            styleType: colorBy === 'group' ? cameraStore.defaultGroup : editTrack.getType(0),
          };
          editingTracks.push(trackFrame);
        }
        if (editingTracks.length && editingTrack !== 'Mask') {
          // These layers share the annotator cursor. Disable them before the
          // active edit layer sets its cursor so they cannot clear it afterward.
          visualMaskEditLayer.disable();
          maskEditorLayer.disable();
          if (editingTrack) {
            editAnnotationLayer.setType(editingTrack);
            editAnnotationLayer.setKey(selectedKey);
            editAnnotationLayer.changeData(editingTracks);
          }
        } else if (editingTracks.length && editingTrack === 'Mask') {
          maskLayer.disable();
          visualMaskEditLayer.disable();
          editAnnotationLayer.disable();
          rectAnnotationLayer.setDisableClicking(true);
          const track = editingTracks[0];
          let image: HTMLImageElement | undefined;
          if (editorOptions.useRLE.value) {
            const rle = getRLEMask(track.track.id, frame);
            if (rle) {
              image = rleObjectToImageSync(rle.rle);
            }
          } else {
            image = getMask(track.track.id, frame);
          }
          maskEditorLayer.setEditingImage({
            trackId: track.track.id,
            frameId: frame,
            image,
            type: track.styleType[0],
          });
          getOrCreateFilter(track.styleType[0], typeStylingRef.value.color(track.styleType[0]));
        } else {
          visualMaskEditLayer.disable();
          editAnnotationLayer.disable();
          maskEditorLayer.disable();
          rectAnnotationLayer.setDisableClicking(false);
        }
      } else {
        visualMaskEditLayer.disable();
        editAnnotationLayer.disable();
        rectAnnotationLayer.setDisableClicking(false);
        if (maskEditorLayer.checkEnabled()) {
          maskEditorLayer.disable();
        }
      }
      annotator.setExpandedBounds(globalBounds);
      maskPerf.end('layer.updateLayers', perfUpdateStart);
    }

    /**
     * TODO: for some reason, GeoJS requires us to initialize
     * by calling the render function twice.  This is a bug.
     * https://github.com/Kitware/dive/issues/365
     */
    [1, 2].forEach(() => {
      updateLayers(
        frameNumberRef.value,
        editingModeRef.value,
        selectedTrackIdRef.value,
        multiSeletListRef.value,
        enabledTracksRef.value,
        visibleModesRef.value,
        selectedKeyRef.value,
        props.colorBy,
      );
    });

    /** Shallow watch */
    watch(
      [
        frameNumberRef,
        editingModeRef,
        enabledTracksRef,
        selectedTrackIdRef,
        multiSeletListRef,
        visibleModesRef,
        typeStylingRef,
        visualMaskManager.revisionCounter,
        toRef(props, 'colorBy'),
        selectedCamera,
        ...(segmentationPrompt?.previewMasks ? [segmentationPrompt.previewMasks] : []),
      ],
      () => {
        updateLayers(
          frameNumberRef.value,
          editingModeRef.value,
          selectedTrackIdRef.value,
          multiSeletListRef.value,
          enabledTracksRef.value,
          visibleModesRef.value,
          selectedKeyRef.value,
          props.colorBy,
        );
      },
    );

    /** Deep watch */
    watch(
      annotatorPrefs,
      () => {
        updateLayers(
          frameNumberRef.value,
          editingModeRef.value,
          selectedTrackIdRef.value,
          multiSeletListRef.value,
          enabledTracksRef.value,
          visibleModesRef.value,
          selectedKeyRef.value,
          props.colorBy,
        );
      },
      { deep: true },
    );

    watch(attributes, () => {
      updateAttributes();
      updateLayers(
        frameNumberRef.value,
        editingModeRef.value,
        selectedTrackIdRef.value,
        multiSeletListRef.value,
        enabledTracksRef.value,
        visibleModesRef.value,
        selectedKeyRef.value,
        props.colorBy,
      );
    });

    watch(editorOptions.opacity, () => {
      maskLayer.setOpacity(editorOptions.opacity.value);
      maskEditorLayer.setOpacity(editorOptions.opacity.value);
    });

    watch(editorOptions.loadingFrame, () => {
      if (!editorOptions.loadingFrame.value) {
        updateLayers(
          frameNumberRef.value,
          editingModeRef.value,
          selectedTrackIdRef.value,
          multiSeletListRef.value,
          enabledTracksRef.value,
          visibleModesRef.value,
          selectedKeyRef.value,
          props.colorBy,
        );
      }
    });

    const Clicked = (trackId: number, editing: boolean) => {
      // If the camera isn't selected yet we ignore the click
      if (selectedCamera.value !== props.camera) {
        return;
      }
      visualMaskManager.clearSelection();
      //So we only want to pass the click whjen not in creation mode or editing mode for features
      if (editAnnotationLayer.getMode() !== 'creation' && getUISetting('UISelection')) {
        editAnnotationLayer.disable();
        const editTrack = editing && getUISetting('UIEditing') as boolean;
        handler.trackSelect(trackId, editTrack);
      }
    };

    const visualMaskClicked = (maskId: number | null, editing: boolean) => {
      if (selectedCamera.value !== props.camera) {
        return;
      }
      // Match Clicked(): clicks placing a new shape's points (polygon
      // vertices, segmentation points) are not selections.
      if (editAnnotationLayer.getMode() === 'creation') {
        return;
      }
      // Match Clicked(): do not clear track selection when UISelection is off.
      if (getUISetting('UISelection')) {
        handler.trackSelect(null, false);
      }
      if (maskId === null) {
        visualMaskManager.clearSelection();
        return;
      }
      visualMaskManager.selectMask(maskId);
      if (editing) {
        visualMaskManager.startEditing(props.camera, maskId);
      } else {
        visualMaskManager.stopEditing();
      }
    };

    //Sync of internal geoJS state with the application
    editAnnotationLayer.bus.$on('editing-annotation-sync', (editing: boolean) => {
      handler.trackSelect(selectedTrackIdRef.value, editing);
    });
    visualMaskEditLayer.bus.$on('editing-annotation-sync', (editing: boolean) => {
      if (!editing) {
        visualMaskManager.stopEditing();
      }
    });
    rectAnnotationLayer.bus.$on('annotation-clicked', Clicked);
    rectAnnotationLayer.bus.$on('annotation-right-clicked', Clicked);
    timeLayer.bus.$on('annotation-clicked', Clicked);
    timeLayer.bus.$on('annotation-right-clicked', Clicked);
    polyAnnotationLayer.bus.$on('annotation-clicked', Clicked);
    polyAnnotationLayer.bus.$on('annotation-right-clicked', Clicked);
    visualMaskRectLayer.bus.$on('annotation-clicked', (maskId: number | null) => visualMaskClicked(maskId, false));
    visualMaskRectLayer.bus.$on('annotation-right-clicked', (maskId: number | null) => visualMaskClicked(maskId, true));
    editAnnotationLayer.bus.$on('update:geojson', (
      mode: 'in-progress' | 'editing',
      geometryCompleteEvent: boolean,
      data: GeoJSON.Feature<GeoJSON.Polygon | GeoJSON.LineString | GeoJSON.Point>,
      type: string,
      key = '',
      cb: () => void,
    ) => {
      if (type === 'rectangle') {
        const bounds = geojsonToBound(data as GeoJSON.Feature<GeoJSON.Polygon>);
        cb();
        handler.updateRectBounds(frameNumberRef.value, flickNumberRef.value, bounds);
      } else if (type === 'Time') {
        const bounds = geojsonToBound(data as GeoJSON.Feature<GeoJSON.Polygon>);
        cb();
        handler.updateRectBounds(frameNumberRef.value, flickNumberRef.value, bounds, true);
        if (selectedTrackIdRef.value !== null) {
          const timeTrack = trackStore.get(selectedTrackIdRef.value);
          timeTrack.setTimeMode(true);
        }
      } else {
        handler.updateGeoJSON(mode, frameNumberRef.value, flickNumberRef.value, data, key, cb);
      }
      // Jump into edit mode if we completed a new shape
      if (geometryCompleteEvent) {
        updateLayers(
          frameNumberRef.value,
          editingModeRef.value,
          selectedTrackIdRef.value,
          multiSeletListRef.value,
          enabledTracksRef.value,
          visibleModesRef.value,
          selectedKeyRef.value,
          props.colorBy,
        );
      }
    });
    visualMaskEditLayer.bus.$on('update:geojson', (
      mode: 'in-progress' | 'editing',
      geometryCompleteEvent: boolean,
      data: GeoJSON.Feature<GeoJSON.Polygon | GeoJSON.LineString | GeoJSON.Point>,
      type: string,
      key = '',
      cb: () => void,
    ) => {
      if (key) {
        // Visual masks store a single shape per frame and do not use keyed geometries.
      }
      if (mode !== 'editing') {
        return;
      }
      if (type === 'rectangle') {
        const bounds = geojsonToBound(data as GeoJSON.Feature<GeoJSON.Polygon>);
        cb();
        visualMaskManager.updateRectBounds(
          props.camera,
          frameNumberRef.value,
          bounds,
          undefined,
          annotator.frameSize.value,
        );
      }
      if (geometryCompleteEvent) {
        updateLayers(
          frameNumberRef.value,
          editingModeRef.value,
          selectedTrackIdRef.value,
          multiSeletListRef.value,
          enabledTracksRef.value,
          visibleModesRef.value,
          selectedKeyRef.value,
          props.colorBy,
        );
      }
    });
    editAnnotationLayer.bus.$on(
      'update:selectedIndex',
      (index: number, _type: EditAnnotationTypes, key = '') => handler.selectFeatureHandle(index, key),
    );
    const annotationHoverTooltip = (
      found: {
          styleType: [string, number];
          trackId: number;
          polygon: { coordinates: Array<Array<[number, number]>>};
        }[],
    ) => {
      const hoveredVals: (ToolTipWidgetData & { maxX: number})[] = [];
      found.forEach((item) => {
        // get Max of X and Min of y for ordering
        if (item.polygon.coordinates.length) {
          let maxX = -Infinity;
          let minY = Infinity;
          item.polygon.coordinates[0].forEach((coord) => {
            if (coord.length === 2) {
              maxX = Math.max(coord[0], maxX);
              minY = Math.min(coord[1], minY);
            }
          });
          hoveredVals.push({
            type: item.styleType[0],
            confidence: item.styleType[1],
            trackId: item.trackId,
            maxX,
          });
        }
      });
      hoverOvered.value = hoveredVals.sort((a, b) => a.maxX - b.maxX);
      toolTipLayer.setToolTipWidget('customToolTip', (hoverOvered.value.length > 0));
    };
    rectAnnotationLayer.bus.$on('annotation-hover', annotationHoverTooltip);
    polyAnnotationLayer.bus.$on('annotation-hover', annotationHoverTooltip);

    const maxHeight = ref(annotator.geoViewerRef.value.size().height);

    annotator.geoViewerRef.value.geoOn(geo.event.resize, (e: GeoEvent) => {
      maxHeight.value = e.height as number;
    });

    return {
      overlayFilters,
      includesAttributeKey,
      attributes,
      maxHeight,
      selectedTrackIdRef,
      maskFilters,
    };
  },
});
</script>

<template>
  <div>
    <canvas id="maskEditingCanvas" style="display:none;" />
    <div
      v-if="includesAttributeKey"
      style="position: absolute; top: 0px; right: 0px"
    >
      <AttributeColorKey
        :attributes="attributes"
        :max-height="maxHeight"
        :selected-track-id="selectedTrackIdRef"
      />
    </div>
    <svg
      width="0"
      height="0"
      style="position: absolute; top: -1px; left: -1px"
    >
      <defs v-for="(maskFilter, key) in maskFilters" :key="`mask-filter-key-${key}`">
        <filter :id="`mask-filter-${key}`" color-interpolation-filters="sRGB">
          <!-- Create a mask of where the color is exactly white -->
          <feColorMatrix
            type="matrix"
            values="
      1 0 0 0 -1
      0 1 0 0 -1
      0 0 1 0 -1
      0 0 0 1 0"
            result="maskWhite"
          />

          <!-- Color solid replacement color -->
          <feFlood :flood-color="maskFilter" result="flood" />

          <!-- Apply only where white mask exists -->
          <feComposite in="flood" in2="maskWhite" operator="in" result="colorReplace" />

          <!-- Overlay replaced color on top of original image -->
          <feComposite in="colorReplace" in2="SourceGraphic" operator="over" />
        </filter>
      </defs>
      <defs v-for="overlay in overlayFilters" :key="overlay.id">
        <filter
          v-if="overlay.videoLayerColorTransparencyOn && overlay.videoLayerTransparencyVals.length"
          :id="`color-replace-${overlay.id}`"
          color-interpolation-filters="sRGB"
        >
          <!-- Replace rgb(87,78,29) with blue. -->
          <feComponentTransfer>
            <feFuncR
              type="discrete"
              :tableValues="overlay.videoLayerTransparencyVals[0][0].join(' ')"
            />
            <feFuncG
              type="discrete"
              :tableValues="overlay.videoLayerTransparencyVals[0][1].join(' ')"
            />
            <feFuncB
              type="discrete"
              :tableValues="overlay.videoLayerTransparencyVals[0][2].join(' ')"
            />
          </feComponentTransfer>

          <feColorMatrix
            type="matrix"
            values="1 0 0 0 0
                    0 1 0 0 0
                    0 0 1 0 0
                    1 1 1 1 -3"
            result="selectedColor"
          />

          <feComposite
            operator="out"
            in="SourceGraphic"
            result="notSelectedColor"
          />
          <feFlood
            flood-color="white"
            flood-opacity="0.0"
          />
          <feComposite
            operator="in"
            in2="selectedColor"
          />
          <feComposite
            operator="over"
            in2="notSelectedColor"
          />
        </filter>
        <filter
          v-if="overlay.colorScaleOn"
          :id="`colorScaleFilter-${overlay.id}`"
          filterUnits="objectBoundingBox"
          x="0%"
          y="0%"
          width="100%"
          height="100%"
        >
          <feColorMatrix
            id="colorScale"
            in="SourceGraphic"
            type="matrix"
            :values="overlay.colorScaleMatrix.join(' ')"
          />
        </filter>
      </defs>

    </svg>
  </div>
</template>
