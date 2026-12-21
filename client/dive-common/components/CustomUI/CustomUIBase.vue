<script lang="ts">
import {
  defineComponent, computed, ref,
  Ref,
  watch,
} from 'vue';
import { isEqual } from 'lodash';
import { injectAggregateController } from 'vue-media-annotator/components/annotators/useMediaController';
import usePlaybackThrottledFrame from 'dive-common/use/usePlaybackThrottledFrame';

import StackedVirtualSidebarContainer from 'dive-common/components/StackedVirtualSidebarContainer.vue';
import CustomUIAttributeValueDisplay from 'dive-common/components/CustomUI/CustomUIAttributeValueDisplay.vue';
import CustomUITrackList from 'dive-common/components/CustomUI/CustomUITrackList.vue';
import CustomUIEditingStatus from 'dive-common/components/CustomUI/CustomUIEditingStatus.vue';
import {
  useAttributes, useCameraStore, useConfiguration, useEditingGroupId, useMultiSelectList,
  useSelectedTrackId, useTime,
  useHandler, useTrackStyleManager,
} from 'vue-media-annotator/provides';
import AttributeSubsection from 'dive-common/components/Attributes/AttributesSubsection.vue';
import { useUser } from 'platform/web-girder/store/useUser';
import { usePrompt } from 'dive-common/vue-utilities/prompt-service';
import { Attribute, AttributeShortcut } from 'vue-media-annotator/use/AttributeTypes';
import {
  formatAttributeDisplayValue,
  getCustomUIDisplayValueColorStyle,
  getStickyValueIndicatorStyle,
  getStickyValueTooltip,
  LONG_VALUE_EXPAND_THRESHOLD,
  ResolvedAttributeCustomUI,
  resolveAttributeCustomUI,
  resolveCustomUIDisplayValueColor,
  resolveStickyAttributeValue,
  shouldShowAttributeInCustomUI,
} from 'vue-media-annotator/use/attributeCustomUI';
import type { AttributeDisplayValueInfo } from 'vue-media-annotator/use/attributeCustomUI';
import createGetAttributeValueColor from 'vue-media-annotator/use/attributeValueColor';
import { DIVEAction, DIVEMetadataAction } from 'dive-common/use/useActions';
import useMetadataLinkUpdater from 'dive-common/use/useMetadataLinkUpdater';
import type { MetadataLinkUpdateContext } from 'dive-common/use/useMetadataLinkUpdater';
import { StringKeyObject } from 'vue-media-annotator/BaseAnnotation';
import { locateSegment } from 'vue-media-annotator/listUtils';
import context from 'dive-common/store/context';

interface AttributeDisplayButton {
  name: string;
  color: string;
  prependIcon?: string;
  appendIcon?: string;
  buttonToolTip?: string;
  attrName: string;
  type: Attribute['belongs'];
  userAttribute: boolean;
  segment?: boolean;
  actionType: 'set' | 'remove' | 'dialog';
  disabled: boolean;
  action: () => void;
}

interface ActionDisplayButton {
  name: string;
  color: string;
  prependIcon?: string;
  appendIcon?: string;
  buttonToolTip?: string;
  action: () => void;
}

interface AttributeButtons {
  name: string;
  attrName: string;
  type: 'track' | 'detection';
  description?: string;
  buttons: AttributeDisplayButton[];
  customUI: ResolvedAttributeCustomUI;
}

type AttributeButtonList = AttributeButtons[];

export default defineComponent({
  name: 'CustomUIBase',

  components: {
    StackedVirtualSidebarContainer,
    AttributeSubsection,
    CustomUIAttributeValueDisplay,
    CustomUITrackList,
    CustomUIEditingStatus,
  },

  props: {
    width: {
      type: Number,
      default: 300,
    },
  },

  setup(props) {
    const configMan = useConfiguration();
    const attributes = useAttributes();
    const getAttributeValueColor = createGetAttributeValueColor(useTrackStyleManager());
    const { inputValue } = usePrompt();
    const { frame: frameRef, frameRate } = useTime();
    const aggregateController = injectAggregateController();
    const playing = computed(() => {
      try {
        return !!aggregateController.value.playing.value;
      } catch {
        // The controller throws until a camera is registered; nothing can be playing yet.
        // Its camera list is still tracked, so this re-evaluates once one exists.
        return false;
      }
    });

    /**
     * Frame that button states and displayed values are computed for. While playing it only
     * updates every 250 ms: otherwise every button and value in the panel is rebuilt and
     * re-rendered on every frame of playback. Click handlers still act on the real frame.
     */
    const panelFrame = usePlaybackThrottledFrame(frameRef, playing);
    const { user: currentUser } = useUser();
    const cameraStore = useCameraStore();
    const selectedTrackIdRef = useSelectedTrackId();
    const editingGroupIdRef = useEditingGroupId();
    const multiSelectListRef = useMultiSelectList();
    const systemHandler = useHandler();
    const { updateAttributeMetadataLink } = useMetadataLinkUpdater();
    const panelExpanded: Ref<Record<string, number | undefined>> = ref({});
    const trackPercentSize = 0.01; // 5% of the track length is used for segment creation

    const DEFAULT_ATTRIBUTE_GROUP_SPACING = 4;

    const title = computed(() => configMan.configuration.value?.customUI?.title || 'Custom Actions');
    const information = computed(() => configMan.configuration.value?.customUI?.information || []);
    const updatedWidth = computed(() => configMan.configuration.value?.customUI?.width || props.width);
    const attributeGroupSpacing = computed(() => {
      const spacing = configMan.configuration.value?.customUI?.attributeGroupSpacing;
      if (typeof spacing === 'number' && Number.isFinite(spacing) && spacing >= 0) {
        return spacing;
      }
      return DEFAULT_ATTRIBUTE_GROUP_SPACING;
    });
    const trackListSettings = computed(() => configMan.configuration.value?.customUI?.trackList);
    const trackListEnabled = computed(() => (
      trackListSettings.value !== undefined && trackListSettings.value.enabled !== false
    ));
    const showEditingStatus = computed(() => (
      trackListEnabled.value && trackListSettings.value?.showEditingStatus !== false
    ));
    const editingStatusTitle = computed(() => (
      trackListSettings.value?.editingStatusTitle || 'Current Mode'
    ));
    const trackListAboveActions = computed(() => (
      trackListSettings.value?.position === 'above'
    ));
    context.nudgeWidth(updatedWidth.value);
    function getAttributeUser({ name, belongs }: { name: string; belongs: 'track' | 'detection' }) {
      const attribute = attributes.value.find((attr) => attr.name === name && attr.belongs === belongs);
      if (attribute?.user) {
        return currentUser.value?.login || null;
      }
      return null;
    }

    function getButtonDisabled(attribute: Attribute, shortcut: AttributeShortcut) {
      if (selectedTrackIdRef.value === null) {
        return { disabled: true, tooltip: 'No track selected' };
      }

      if (shortcut.segment && selectedTrackIdRef.value !== null && panelFrame.value !== undefined) {
        const track = cameraStore.getAnyTrack(selectedTrackIdRef.value);
        // Segment edits change the result without changing the frame, so depend on them too
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const _revision = track.revision.value;
        const ranges = track.getAttributeSegmentFrames(attribute.name, currentUser.value?.login || null);
        if (ranges.length > 0) {
          if (ranges.length % 2 !== 0) {
            return { disabled: true, tooltip: 'Segments are uneven' };
          }
          if (panelFrame.value !== undefined) {
            const frame = panelFrame.value;
            let segmentCreationFrames = (track.end - track.begin) * trackPercentSize;
            const { segmentSize, segmentSizeType } = shortcut;
            if (segmentSize && segmentSizeType) {
              if (segmentSizeType === 'frames' && segmentSize > 0) {
                // segment size is in frames
                segmentCreationFrames = segmentSize;
              }
              if (segmentSizeType === 'seconds' && segmentSize > 0 && frameRate.value) {
                // segment size is in seconds
                segmentCreationFrames = segmentSize * frameRate.value;
              }
              if (segmentSizeType === 'percent' && segmentSize > 0) {
                // segment size is in percent of track
                segmentCreationFrames = (track.end - track.begin) * segmentSize;
              }
            }
            // Segments are sorted and non-overlapping, so only the nearest segment on each
            // side can be within segmentCreationFrames of this frame
            const { inside, before, after } = locateSegment(ranges, frame);
            const inRange = inside !== null;
            const varianceRange = inRange
              || (after !== null && frame > after[0] - segmentCreationFrames)
              || (before !== null && frame < before[1] + segmentCreationFrames);
            if (shortcut.type === 'remove' && !inRange) {
              return { disabled: true, tooltip: 'Frame not in segment range' };
            }
            if ((shortcut.type === 'set' || shortcut.type === 'dialog') && varianceRange && !shortcut.segmentEditable) {
              return { disabled: true, tooltip: 'Cannot Create Segment, too close to other segments' };
            }
          }
        }
      }

      return { disabled: false, tooltip: shortcut.button?.buttonToolTip || '' };
    }

    function updateAttribute({
      name, value, belongs, frame,
    }: { name: string; value: unknown; belongs: 'track' | 'detection', frame?: number }) {
      const frameVal = frame || frameRef.value;
      const sourceAttribute = attributes.value.find((item) => item.name === name && item.belongs === belongs);
      if (selectedTrackIdRef.value !== null) {
        // Tracks across all cameras get the same attributes set if they are linked
        const tracks = cameraStore.getTrackAll(selectedTrackIdRef.value);
        const user = getAttributeUser({ name, belongs });
        if (tracks.length) {
          if (belongs === 'track') {
            tracks.forEach((track) => track.setAttribute(name, value, user));
          } else if (belongs === 'detection' && frameRef.value !== undefined) {
            tracks.forEach((track) => track.setFeatureAttribute(frameVal, name, value, user));
          }
        }
      }
      if (sourceAttribute) {
        let metaCtx: MetadataLinkUpdateContext | undefined;
        if (
          belongs === 'detection'
          && frameVal !== undefined
          && selectedTrackIdRef.value !== null
        ) {
          const track = cameraStore.getAnyTrack(selectedTrackIdRef.value);
          const [feat] = track?.getFeature(frameVal) ?? [null];
          metaCtx = {
            featureAttributes: feat?.attributes,
            userLogin: currentUser.value?.login || null,
            frame: frameVal,
            track: track ?? undefined,
          };
        }
        updateAttributeMetadataLink(sourceAttribute, value, metaCtx).catch((error) => {
          console.warn('Metadata link update failed from custom UI action.', error);
        });
      }
    }

    const createSegmentHandler = (shortcut: AttributeShortcut, attribute: Attribute, val: number | string | boolean) => {
      if (selectedTrackIdRef.value === null || frameRef.value === undefined) {
        return;
      }
      const track = cameraStore.getAnyTrack(selectedTrackIdRef.value);
      // Check if inside segment
      if (shortcut.segmentEditable) {
        const ranges = track.getAttributeSegmentFrames(attribute.name, currentUser.value?.login || null);
        const { inside } = locateSegment(ranges, frameRef.value);
        const insideSegmentBounds = inside ? { start: inside[0], end: inside[1] } : null;
        if (insideSegmentBounds) {
          updateAttribute({
            name: attribute.name,
            value: val,
            belongs: attribute.belongs,
            frame: insideSegmentBounds.start,
          });
          updateAttribute({
            name: attribute.name,
            value: val,
            belongs: attribute.belongs,
            frame: insideSegmentBounds.end,
          });
          return;
        }
      }
      // Create attribute segment if not inside segment and it is editable
      const frame = frameRef.value;
      let segmentCreationFrames = (track.end - track.begin) * trackPercentSize;
      const { segmentSize, segmentSizeType } = shortcut;
      if (segmentSize && segmentSizeType) {
        if (segmentSizeType === 'frames' && segmentSize > 0) {
          // segment size is in frames
          segmentCreationFrames = segmentSize;
        }
        if (segmentSizeType === 'seconds' && segmentSize > 0 && frameRate.value) {
          // segment size is in seconds
          segmentCreationFrames = segmentSize * frameRate.value;
        }
        if (segmentSizeType === 'percent' && segmentSize > 0) {
          // segment size is in percent of track
          segmentCreationFrames = (track.end - track.begin) * segmentSize;
        }
      }
      // Check the ranges so we don't clobber another Segment with our new size:
      const rangesCheck = track.getAttributeSegmentFrames(attribute.name, currentUser.value?.login || null);
      let start = Math.max(0, Math.round(frame - (segmentCreationFrames / 2.0)));
      let end = Math.min(track.end, Math.round(frame + (segmentCreationFrames / 2.0)));

      // We have this new start/End point need to check and see if they intersect any ranges or are larger than a range

      if (rangesCheck && rangesCheck.length > 0) {
        for (let i = 0; i < rangesCheck.length; i += 2) {
          const starts = rangesCheck[i];
          const ends = rangesCheck[i + 1];
          if ((start >= starts && start <= ends) || (end >= starts && end <= ends)
            || (start <= starts && end >= ends)) {
            // intersects se we shrink the segment to 1 frame smaller than the new segments
            if (start >= starts && start <= ends) {
              // our start is inside a segment so move it to the end of that segment
              // but make sure we don't go past the end point
              const newStart = Math.min(end - 1, ends + 1);
              if (newStart >= end) {
                return; // can't make a segment here
              }
              start = newStart;
            } else if (end >= starts && end <= ends) {
              // our end is inside a segment so move it to the start of that segment
              // but make sure we don't go before the start point
              const newEnd = Math.max(start + 1, starts - 1);
              if (newEnd <= start) {
                return; // can't make a segment here
              }
              end = newEnd;
            } else if (start <= starts && end >= ends) {
              // we are larger than an existing segment so just shrink to either side of it
              if (starts - 1 <= start && ends + 1 >= end) {
                return; // can't make a segment here
              }
              // If the midpoint is to the left of the segment, move the end, else move the start
              const midPoint = (start + end) / 2.0;
              if (midPoint < starts) {
                end = starts - 1;
              } else {
                start = starts - 1;
              }
            }
          }
        }
      }
      updateAttribute({
        name: attribute.name,
        value: val,
        belongs: attribute.belongs,
        frame: start,
      });
      updateAttribute({
        name: attribute.name,
        value: val,
        belongs: attribute.belongs,
        frame: end,
      });
    };

    const createShortcutHandler = (shortcut: AttributeShortcut, attribute: Attribute) => {
      // eslint-disable-next-line @typescript-eslint/ban-types
      let handler: () => void = () => undefined;
      if (shortcut.type === 'set') {
        handler = () => {
          let val: number | string | boolean = shortcut.value;
          if (attribute.datatype === 'number' && typeof (shortcut.value) === 'string') {
            val = parseFloat(shortcut.value);
          }
          if (shortcut.segment && selectedTrackIdRef.value !== null && frameRef.value !== undefined) {
            createSegmentHandler(shortcut, attribute, val);
            updateButtonMap();
            return;
          }
          updateAttribute({
            name: attribute.name,
            value: val,
            belongs: attribute.belongs,
          });
        };
      }
      if (shortcut.type === 'remove') {
        handler = () => {
          if (shortcut.segment && selectedTrackIdRef.value !== null && frameRef.value !== undefined) {
            const track = cameraStore.getAnyTrack(selectedTrackIdRef.value);
            const ranges = track.getAttributeSegmentFrames(attribute.name, currentUser.value?.login || null);
            // find the range that contains the current frame
            const { inside } = locateSegment(ranges, frameRef.value);
            if (inside) {
              const [start, end] = inside;
              // remove the range
              updateAttribute({
                name: attribute.name,
                value: undefined,
                belongs: attribute.belongs,
                frame: start,
              });
              updateAttribute({
                name: attribute.name,
                value: undefined,
                belongs: attribute.belongs,
                frame: end,
              });
            }
          } else {
            updateAttribute({
              name: attribute.name,
              value: undefined,
              belongs: attribute.belongs,
            });
          }
          updateButtonMap();
        };
      }
      if (shortcut.type === 'dialog') {
        handler = async () => {
          let value = getAttributeValue(attribute.name, attribute.belongs, !!attribute.user) as string | number | boolean | undefined;
          if (!value && buttonValueMap.value[attribute.name]?.value) {
            value = buttonValueMap.value[attribute.name].value as string | number | boolean | undefined;
          }
          const val = await inputValue({
            title: `Set ${attribute.displayText || attribute.name} Value`,
            text: attribute.values?.length ? 'Press Spacebar to choose a selection, then Enter to select' : `Set the ${attribute.displayText || attribute.name}  Value below`,
            positiveButton: 'Save',
            negativeButton: 'Cancel',
            confirm: true,
            valueType: attribute.datatype,
            valueList: attribute.values,
            lockedValueList: !!attribute.lockedValues,
            value,
            maxWidth: '45vw',
          });
          if (val !== null) {
            if (shortcut.segment && selectedTrackIdRef.value !== null && frameRef.value !== undefined) {
              createSegmentHandler(shortcut, attribute, val);
              updateButtonMap();
              return;
            }
            updateAttribute({
              name: attribute.name,
              value: val,
              belongs: attribute.belongs,
            });
            updateButtonMap();
          }
        };
      }
      return handler;
    };

    const getAttributeDisplayValueInfo = (
      attribute: Attribute,
    ): AttributeDisplayValueInfo => {
      const customUI = resolveAttributeCustomUI(attribute);
      let currentValue: unknown;
      const hasSegmentShortcut = attribute.shortcuts?.some((shortcut) => shortcut.segment);
      if (hasSegmentShortcut && selectedTrackIdRef.value !== null && frameRef.value !== undefined) {
        const track = cameraStore.getAnyTrack(selectedTrackIdRef.value);
        const ranges = track.getAttributeSegmentFrames(
          attribute.name,
          currentUser.value?.login || null,
        );
        const { inside } = locateSegment(ranges, frameRef.value);
        if (inside) {
          const [real] = track.getFeature(inside[0]);
          if (real?.attributes) {
            if (attribute.user && real.attributes.userAttributes) {
              const user = currentUser.value?.login;
              if (user && real.attributes.userAttributes[user]) {
                currentValue = (real.attributes.userAttributes[user] as StringKeyObject)[attribute.name];
              }
            } else {
              currentValue = real.attributes[attribute.name];
            }
          }
        }
      }
      if (currentValue === undefined) {
        currentValue = getAttributeValue(attribute.name, attribute.belongs, !!attribute.user);
      }
      const track = selectedTrackIdRef.value !== null
        ? cameraStore.getAnyTrack(selectedTrackIdRef.value)
        : null;
      return resolveStickyAttributeValue(attribute, {
        frame: frameRef.value,
        track,
        userLogin: currentUser.value?.login || null,
        stickyValue: customUI.stickyValue,
        currentValue,
      });
    };

    const attributeButtons = computed(() => {
      const attributeButtonList: AttributeButtonList = [];
      attributes.value.forEach((attribute) => {
        const customUI = resolveAttributeCustomUI(attribute);
        const buttons: AttributeDisplayButton[] = [];
        if (attribute.shortcuts?.length) {
          attribute.shortcuts.forEach((shortcut) => {
            if (shortcut.button) {
              const { disabled, tooltip } = getButtonDisabled(attribute, shortcut);
              buttons.push({
                name: shortcut.button.buttonText,
                color: shortcut.button.buttonColor || attribute.color || 'primary',
                prependIcon: shortcut.button.iconPrepend,
                appendIcon: shortcut.button.iconAppend,
                buttonToolTip: tooltip,
                attrName: attribute.name,
                type: attribute.belongs,
                userAttribute: !!attribute.user,
                segment: shortcut.segment,
                actionType: shortcut.type,
                disabled,
                action: createShortcutHandler(shortcut, attribute),
              });
            }
          });
        }
        if (shouldShowAttributeInCustomUI(attribute, buttons.length)) {
          attributeButtonList.push({
            name: attribute.displayText || attribute.name,
            attrName: attribute.name,
            description: attribute.description,
            type: attribute.belongs,
            buttons,
            customUI,
          });
        }
      });
      const order = configMan.configuration.value?.customUI?.attributeButtonOrder || [];
      if (order.length) {
        attributeButtonList.sort((a, b) => {
          const keyA = `${a.type}_${a.attrName}`;
          const keyB = `${b.type}_${b.attrName}`;
          const idxA = order.indexOf(keyA);
          const idxB = order.indexOf(keyB);
          const sortA = idxA === -1 ? Number.MAX_SAFE_INTEGER : idxA;
          const sortB = idxB === -1 ? Number.MAX_SAFE_INTEGER : idxB;
          return sortA - sortB;
        });
      }
      return attributeButtonList;
    });

    // Dive Action Shortcuts

    const actionButtons = computed(() => {
      const dataList: ActionDisplayButton[] = [];
      const user = currentUser.value?.login;
      if (configMan.configuration.value?.shortcuts) {
        configMan.configuration.value.shortcuts.forEach((item) => {
          if (item.button) {
            // We need to check if the DIVE Action is of Type Metadata and the visibility check
            if (item.actions.some((action: DIVEAction) => action.action.type === 'Metadata')) {
              const diveMetadataAction = item.actions.find((action: DIVEAction) => action.action.type === 'Metadata') as DIVEAction;
              const metadataAction = diveMetadataAction.action as DIVEMetadataAction;
              if (metadataAction.visibility === 'connected') {
                // only show if dataset is connected
                const rootDatasetId = systemHandler.getDiveMetadataRootId();
                if (!rootDatasetId) {
                  return; // skip adding this button
                }
              }
            }
            dataList.push({
              name: item.button.buttonText,
              buttonToolTip: item.button.buttonToolTip,
              color: item.button.buttonColor || 'primary',
              prependIcon: item.button.iconPrepend,
              appendIcon: item.button.iconAppend,
              action: () => {
                const returnToTrackId = trackListSettings.value?.returnToTrackId;
                const hasCreateTrackAction = item.actions.some(
                  (action: DIVEAction) => action.action.type === 'CreateTrackAction'
                    || action.action.type === 'CreateFullFrameTrackAction',
                );
                const processOptions = returnToTrackId != null && hasCreateTrackAction
                  ? { returnToTrackId }
                  : undefined;
                item.actions.forEach((action: DIVEAction) => {
                  systemHandler.processAction(
                    action,
                    true,
                    { frame: frameRef.value },
                    user,
                    processOptions,
                  );
                });
              },
            });
          }
        });
      }
      return dataList;
    });

    const selectedTrack = computed(() => {
      if (selectedTrackIdRef.value !== null) {
        return cameraStore.getAnyTrack(selectedTrackIdRef.value);
      }
      return null;
    });

    const selectedAttributes = computed(() => {
      if (selectedTrack.value && selectedTrack.value.revision.value) {
        const t = selectedTrack.value;
        if (t !== undefined && t !== null) {
          const [real] = t.getFeature(frameRef.value);
          return { trackAttributes: t.attributes, detectionAttributes: real?.attributes };
        }
      }
      return { trackAttributes: {}, detectionAttributes: {} };
    });

    const getAttributeValue = (key: string, type: Attribute['belongs'], userAttr: boolean): string | number | boolean | unknown => {
      const attributes = type === 'detection' ? selectedAttributes.value.detectionAttributes : selectedAttributes.value.trackAttributes;
      if (userAttr && attributes?.userAttributes) {
        const user = currentUser.value?.login;
        if (user && attributes.userAttributes[user]) {
          return (attributes.userAttributes[user] as StringKeyObject)[key];
        }
      } else if (attributes) {
        return attributes[key];
      }
      return '';
    };

    // const buttonValueMap = computed(() => {
    //   const buttonMapping: Record<string, {attribute: string, button: string; value: string | boolean | number | unknown; length: number }> = {};
    //   attributeButtons.value.forEach((attribute) => attribute.buttons.forEach((button) => {
    //     if (button.displayValue) {
    //       if (button.segment && selectedTrackIdRef.value !== null) {
    //         const track = cameraStore.getAnyTrack(selectedTrackIdRef.value);
    //         const rangeVals = track.getFrameAttributeRanges([attribute.attrName], currentUser.value?.login || null);
    //         const ranges = rangeVals[attribute.attrName];
    //         if (ranges && ranges.length > 0) {
    //           for (let i = 0; i < ranges.length; i += 2) {
    //             const start = ranges[i];
    //             const end = ranges[i + 1];
    //             if (frameRef.value >= start && frameRef.value <= end) {
    //               const [real] = track.getFeature(start);
    //               if (real && real.attributes) {
    //                 if (button.userAttribute && real.attributes.userAttributes) {
    //                   const user = currentUser.value?.login;
    //                   if (user && real.attributes.userAttributes[user]) {
    //                     const val = ((real.attributes.userAttributes[user] as StringKeyObject)[button.attrName] as string | boolean | number);
    //                     buttonMapping[button.attrName] = {
    //                       attribute: attribute.name, button: button.attrName, value: val, length: val ? (val as string | boolean | number).toString()?.length : 0,
    //                     };
    //                   }
    //                 } else if (real.attributes) {
    //                   const val = (real.attributes[button.attrName] as string | boolean | number);
    //                   buttonMapping[button.attrName] = {
    //                     attribute: attribute.name, button: button.attrName, value: val, length: val ? (val as string | boolean | number).toString()?.length : 0,
    //                   };
    //                 }
    //               }
    //             }
    //           }
    //         }
    //       } else {
    //         const val = getAttributeValue(button.attrName, button.type, button.userAttribute);
    //         buttonMapping[button.attrName] = {
    //           attribute: attribute.name, button: button.attrName, value: val, length: val ? (val as string | boolean | number).toString()?.length : 0,
    //         };
    //       }
    //     }
    //   }));
    //   return buttonMapping;
    // });

    const buttonValueMap: Ref<Record<string, {
      attribute: string;
      value: string;
      rawLength: number;
      longValueMode: ResolvedAttributeCustomUI['longValueMode'];
      inherited: boolean;
      indicatorStyle: Record<string, string>;
      tooltip: string;
      valuePrepend?: string;
      valueAppend?: string;
      valueFontSizeScale: number;
      valueAlign: ResolvedAttributeCustomUI['valueAlign'];
      valueColorStyle: Record<string, string>;
    }>> = ref({});

    const updateButtonMap = () => {
      const buttonMapping: Record<string, {
        attribute: string;
        value: string;
        rawLength: number;
        longValueMode: ResolvedAttributeCustomUI['longValueMode'];
        inherited: boolean;
        indicatorStyle: Record<string, string>;
        tooltip: string;
        valuePrepend?: string;
        valueAppend?: string;
        valueFontSizeScale: number;
        valueAlign: ResolvedAttributeCustomUI['valueAlign'];
        valueColorStyle: Record<string, string>;
      }> = {};
      attributeButtons.value.forEach((attributeGroup) => {
        if (!attributeGroup.customUI.displayValue) {
          return;
        }
        const attribute = attributes.value.find(
          (item) => item.name === attributeGroup.attrName && item.belongs === attributeGroup.type,
        );
        if (!attribute) {
          return;
        }
        const { value: rawValue, inherited } = getAttributeDisplayValueInfo(attribute);
        const displayText = formatAttributeDisplayValue(
          rawValue,
          attributeGroup.customUI.emptyValueLabel,
        );
        const resolvedValueColor = resolveCustomUIDisplayValueColor(
          attributeGroup.customUI.valueColor,
          rawValue,
          attribute,
          getAttributeValueColor,
        );
        buttonMapping[attributeGroup.attrName] = {
          attribute: attributeGroup.name,
          value: displayText,
          rawLength: displayText.length,
          longValueMode: attributeGroup.customUI.longValueMode,
          inherited,
          indicatorStyle: getStickyValueIndicatorStyle(
            attributeGroup.customUI.stickyValueIndicator,
            attributeGroup.customUI.stickyValue && !inherited,
            attribute.color,
          ),
          tooltip: getStickyValueTooltip(inherited, displayText),
          valuePrepend: attributeGroup.customUI.valuePrepend,
          valueAppend: attributeGroup.customUI.valueAppend,
          valueFontSizeScale: attributeGroup.customUI.valueFontSizeScale,
          valueAlign: attributeGroup.customUI.valueAlign,
          valueColorStyle: getCustomUIDisplayValueColorStyle(resolvedValueColor),
        };
      });
      // Skip no-op updates so unchanged values don't re-render the panel
      if (!isEqual(buttonMapping, buttonValueMap.value)) {
        buttonValueMap.value = buttonMapping;
      }
    };

    watch([attributeButtons, panelFrame, selectedTrackIdRef], () => {
      updateButtonMap();
    }, { immediate: true });

    watch(selectedTrackIdRef, (newTrackId, oldTrackId) => {
      const returnToTrackId = trackListSettings.value?.returnToTrackId;
      if (
        !trackListEnabled.value
        || newTrackId !== null
        || returnToTrackId == null
        || oldTrackId == null
        || editingGroupIdRef.value !== null
        || multiSelectListRef.value.length > 0
      ) {
        return;
      }
      const track = cameraStore.getAnyPossibleTrack(returnToTrackId);
      if (track) {
        systemHandler.trackSeek(returnToTrackId);
      }
    });

    const getDisplayValueEntry = (attributeGroup: AttributeButtons) => {
      const existing = buttonValueMap.value[attributeGroup.attrName];
      if (existing) {
        return existing;
      }
      return {
        attribute: attributeGroup.name,
        value: attributeGroup.customUI.emptyValueLabel ?? '',
        rawLength: 0,
        longValueMode: attributeGroup.customUI.longValueMode,
        inherited: false,
        indicatorStyle: {},
        tooltip: '',
        valuePrepend: attributeGroup.customUI.valuePrepend,
        valueAppend: attributeGroup.customUI.valueAppend,
        valueFontSizeScale: attributeGroup.customUI.valueFontSizeScale,
        valueAlign: attributeGroup.customUI.valueAlign,
        valueColorStyle: {},
      };
    };

    const shouldShowDisplayValue = (attributeGroup: AttributeButtons) => (
      attributeGroup.customUI.displayValue
    );

    const expandPanel = (buttonName: string) => {
      if (panelExpanded.value[buttonName] !== undefined) {
        panelExpanded.value[buttonName] = undefined;
      } else {
        panelExpanded.value[buttonName] = 0;
      }
      panelExpanded.value = { ...panelExpanded.value };
    };

    return {
      attributes,
      title,
      information,
      updatedWidth,
      attributeGroupSpacing,
      attributeButtons,
      actionButtons,
      selectedTrackIdRef,
      getAttributeValue,
      buttonValueMap,
      panelExpanded,
      expandPanel,
      getButtonDisabled,
      getDisplayValueEntry,
      shouldShowDisplayValue,
      LONG_VALUE_EXPAND_THRESHOLD,
      trackListSettings,
      trackListEnabled,
      showEditingStatus,
      editingStatusTitle,
      trackListAboveActions,
    };
  },
});
</script>

<template>
  <StackedVirtualSidebarContainer
    data-testid="context-panel-custom-ui"
    :width="updatedWidth"
    :enable-slot="false"
  >
    <template #default>
      <v-container>
        <p v-for="(item, index) in information" :key="`information_${index}`">
          {{ item }}
        </p>
        <v-divider />
        <template v-if="trackListEnabled && trackListAboveActions">
          <CustomUIEditingStatus
            v-if="showEditingStatus"
            :title="editingStatusTitle"
          />
          <CustomUITrackList :settings="trackListSettings" />
          <v-divider class="my-2" />
        </template>
        <v-row v-if="actionButtons.length" density="compact">
          Action Buttons
        </v-row>
        <v-row v-if="actionButtons.length" class="my-1">
          <v-col
            v-for="(button, index) in actionButtons"
            :key="`action_${index}`"
            :data-testid="'customui-action-btn-' + index"
          >
            <v-tooltip location="bottom">
              <template #activator="{ props }">
                <v-btn
                  :color="button.color"
                  variant="outlined"
                  class="mx-2"
                  v-bind="button.buttonToolTip ? props : {}"
                  @click="button.action"
                >
                  <template v-if="button.prependIcon !== undefined">
                    <v-icon>{{ button.prependIcon }}</v-icon>
                  </template>
                  {{ button.name }}
                  <template v-if="button.appendIcon !== undefined">
                    <v-icon>{{ button.appendIcon }}</v-icon>
                  </template>
                </v-btn>
              </template>
              <span>{{ button.buttonToolTip }}</span>
            </v-tooltip>
          </v-col>
        </v-row>
        <template v-if="trackListEnabled && !trackListAboveActions">
          <v-divider class="my-2" />
          <CustomUIEditingStatus
            v-if="showEditingStatus"
            :title="editingStatusTitle"
          />
          <CustomUITrackList :settings="trackListSettings" />
        </template>
        <v-divider />
        <p v-if="attributeButtons.length && selectedTrackIdRef === null && !trackListEnabled">
          Attribute Action Buttons are disabled because no track is selected
        </p>
        <p v-else-if="attributeButtons.length && selectedTrackIdRef === null && trackListEnabled">
          Select a track from the list above to use attribute buttons
        </p>
        <p v-else>
          Attribute Buttons
        </p>
        <div
          v-for="(attribute, index) in attributeButtons"
          :key="`attribute_${index}`"
          :data-testid="'customui-attribute-group-' + index"
          class="custom-ui-attribute-group"
          :style="{ marginBottom: `${attributeGroupSpacing}px` }"
        >
          <h4
            v-if="attribute.customUI.showHeader
              || (shouldShowDisplayValue(attribute)
                && attribute.customUI.valuePosition === 'header')"
            class="custom-ui-attribute-title"
            :class="{
              'custom-ui-attribute-title--with-value':
                shouldShowDisplayValue(attribute)
                && attribute.customUI.valuePosition === 'header',
            }"
          >
            <span
              v-if="attribute.customUI.showHeader"
              class="custom-ui-attribute-title__label"
            >
              {{ attribute.name }}
            </span>
            <span
              v-if="shouldShowDisplayValue(attribute)
                && attribute.customUI.valuePosition === 'header'"
              class="custom-ui-attribute-title__value"
            >
              <span
                v-if="attribute.customUI.showHeader"
                class="custom-ui-attribute-title__separator"
              >{{ attribute.customUI.headerValueSeparator }}</span>
              <CustomUIAttributeValueDisplay
                :entry="getDisplayValueEntry(attribute)"
                :attribute-name="attribute.name"
                :panel-expanded="panelExpanded[attribute.attrName]"
                inline
                :header-value-offset="attribute.customUI.headerValueOffset"
                @toggle-panel="expandPanel"
              />
            </span>
          </h4>
          <p
            v-if="attribute.description && attribute.customUI.showDescription"
            class="custom-ui-attribute-description"
          >
            {{ attribute.description }}
          </p>
          <div
            v-if="shouldShowDisplayValue(attribute)
              && attribute.customUI.valuePosition === 'above'"
            class="custom-ui-attribute-value-row"
          >
            <CustomUIAttributeValueDisplay
              :entry="getDisplayValueEntry(attribute)"
              :attribute-name="attribute.name"
              :panel-expanded="panelExpanded[attribute.attrName]"
              @toggle-panel="expandPanel"
            />
          </div>
          <div
            v-if="attribute.buttons.length"
            class="custom-ui-attribute-buttons-row"
          >
            <v-tooltip
              v-for="(button, subIndex) in attribute.buttons"
              :key="`button_${subIndex}`"
              location="bottom"
            >
              <template #activator="{ props }">
                <v-btn
                  :color="button.disabled ? 'rgba(255, 255, 255, 0.3)' : button.color"
                  variant="outlined"
                  class="custom-ui-attribute-button"
                  v-bind="button.buttonToolTip ? props : {}"
                  @click="!button.disabled ? button.action() : () => undefined"
                >
                  <template v-if="button.prependIcon !== undefined">
                    <v-icon>{{ button.prependIcon }}</v-icon>
                  </template>
                  {{ button.name }}
                  <template v-if="button.appendIcon !== undefined">
                    <v-icon>{{ button.appendIcon }}</v-icon>
                  </template>
                </v-btn>
              </template>
              <span>{{ button.buttonToolTip }}</span>
            </v-tooltip>
          </div>
          <div
            v-if="shouldShowDisplayValue(attribute)
              && attribute.customUI.valuePosition === 'below'"
            class="custom-ui-attribute-value-row"
          >
            <CustomUIAttributeValueDisplay
              :entry="getDisplayValueEntry(attribute)"
              :attribute-name="attribute.name"
              :panel-expanded="panelExpanded[attribute.attrName]"
              @toggle-panel="expandPanel"
            />
          </div>
        </div>
      </v-container>
    </template>
  </StackedVirtualSidebarContainer>
</template>

<style scoped lang="scss">
.custom-ui-attribute-title {
  margin-bottom: 4px;
}

.custom-ui-attribute-title--with-value {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0;
}

.custom-ui-attribute-title__label {
  flex: 0 0 auto;
}

.custom-ui-attribute-title__value {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: baseline;
  min-width: 0;
  min-height: 1.25em;
}

.custom-ui-attribute-title__separator {
  flex: 0 0 auto;
}

.custom-ui-attribute-description {
  margin: 0 0 8px;
}

.custom-ui-attribute-value-row {
  display: block;
  width: 100%;
  min-height: 1.25rem;
  margin: 4px 0 8px;
}

.custom-ui-attribute-buttons-row {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  align-items: center;
}

.custom-ui-attribute-button {
  margin: 0;
}
</style>
