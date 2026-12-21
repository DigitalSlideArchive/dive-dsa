<script lang="ts">
import {
  defineComponent, ref, computed, watch, PropType, mergeProps,
} from 'vue';
import { cloneDeep, flatten } from 'lodash';
import { Mousetrap, OverlayPreferences } from 'vue-media-annotator/types';
import { EditAnnotationTypes, VisibleAnnotationTypes } from 'vue-media-annotator/layers';
import Recipe from 'vue-media-annotator/recipe';
import { hexToRgb } from 'vue-media-annotator/utils';
import { useMasks, useConfiguration, useVisualMaskManager } from 'vue-media-annotator/provides';
import { useUser } from 'platform/web-girder/store/useUser';
import MaskTracking from 'dive-common/components/MaskTracking.vue';
import SegmentationPointClick, { SegmentationRecipeName } from 'dive-common/recipes/segmentationpointclick';
import {
  EDITING_MODE_INSTRUCTIONS,
  GROUP_EDIT_INSTRUCTION,
  IDLE_INSTRUCTION,
  MULTI_SELECT_INSTRUCTION,
  SEGMENTATION_INSTRUCTION,
  SEGMENTATION_LOADING_INSTRUCTION,
} from 'dive-common/use/editingModeInstructions';

/**
 * Position of each editing button in the UIToolBar `UIEditingTypes` setting.
 * Fixed so adding a tool does not shift saved configurations.
 */
const EditingTypeIndex: Record<string, number> = {
  rectangle: 0,
  PolygonBase: 1,
  HeadTail: 2,
  Time: 3,
  Mask: 4,
  Segment: 5,
};

/** Numbered keyboard shortcut shown on (and bound to) each editing button. */
const EditingHotkey: Record<string, string> = {
  rectangle: '1',
  PolygonBase: '2',
  HeadTail: '3',
  Time: '4',
  Mask: '5',
  Segment: '6',
};

interface ButtonData {
  id: string;
  /** Index in the UIEditingTypes setting */
  uiIndex: number;
  icon: string;
  type?: VisibleAnnotationTypes;
  active: boolean;
  mousetrap?: Mousetrap[];
  tooltip?: string;
  disabled?: boolean;
  disabledReason?: string;
  color?: string;
  click: () => void;
}

// v2 `outlined` + `text` + `depressed` was a transparent button with a border.
const buttonOptions = {
  variant: 'outlined',
  color: 'grey-lighten-1',
  class: ['mx-1'],
};

const menuOptions = {
  location: 'bottom',
};

export default defineComponent({
  name: 'EditorMenu',
  components: {
    MaskTracking,
  },
  props: {
    editingTrack: { type: Boolean, required: true },
    visibleModes: { type: Array as PropType<(VisibleAnnotationTypes)[]>, required: true },
    editingMode: { type: [String, Boolean] as PropType<false | EditAnnotationTypes>, required: true },
    editingDetails: { type: String as PropType<'disabled' | 'Creating' | 'Editing'>, required: true },
    recipes: { type: Array as PropType<Recipe[]>, required: true },
    multiSelectActive: { type: Boolean, default: false },
    groupEditActive: { type: Boolean, default: false },
    attributeKey: { type: Boolean, default: false },
    tailSettings: {
      type: Object as PropType<{ before: number; after: number }>,
      default: () => ({ before: 20, after: 10 }),
    },
    overlaySettings: {
      type: Array as PropType<OverlayPreferences[]>,
      default: () => ([{
        name: 'default',
        enabled: true,
        opacity: 0.25,
        colorTransparency: false,
        overrideValue: false,
        overrideColor: 'white',
        overrideVariance: 0,
        colorScale: false,
        blackColorScale: '#FF0000',
        whiteColorScale: '#00FF00',
      }]),
    },
    overlays: {
      type: Array as PropType<{ filename: string; url: string; id: string }[]>,
      default: () => [],
    },
    getUISetting: { type: Function, required: true },
  },
  emits: ['set-annotation-state', 'update:overlay-settings', 'update:tail-settings'],
  setup(props, { emit }) {
    const toolTipForce = ref(false);
    let toolTimeTimeout: number | undefined;
    const { editorOptions, editorFunctions } = useMasks();
    const configMan = useConfiguration();
    const visualMaskManager = useVisualMaskManager();
    const { user } = useUser();
    const isOwnerAdmin = computed(() => {
      const currentUser = user.value as ({
        admin?: boolean;
        _id?: string;
        groups?: string[];
      } | null);
      return configMan.isConfigOwnerAdmin(currentUser);
    });
    const modeToolTips = EDITING_MODE_INSTRUCTIONS;

    const editBlackColorScale = ref(false);
    const editWhiteColorScale = ref(false);
    const editTransparentcolor = ref(false);

    const segmentationRecipe = computed(() => props.recipes
      .find((r): r is SegmentationPointClick => r instanceof SegmentationPointClick));
    const segmentationActive = computed(() => !!segmentationRecipe.value?.active.value && props.editingTrack);
    const segmentationLoading = computed(() => !!segmentationRecipe.value?.loading.value);
    /** SAM point placement (or its model load) owns the editing bar. */
    const inSegmentationMode = computed(() => segmentationActive.value
      || (segmentationLoading.value && props.editingTrack));

    const editButtons = computed((): ButtonData[] => {
      const recipeButtons = props.recipes
        .filter((r) => r.toggleable.value)
        .map((r, i) => ({
          id: r.name,
          uiIndex: EditingTypeIndex[r.name] ?? Object.keys(EditingTypeIndex).length + i,
          icon: r.icon.value || 'mdi-pencil',
          active: props.editingTrack && r.active.value,
          tooltip: r instanceof SegmentationPointClick
            ? 'Segment: click the object to outline it with SAM2' : undefined,
          click: () => r.activate(),
          mousetrap: [
            { bind: EditingHotkey[r.name] || r.hotkey || (i + 2).toString(), handler: () => r.activate() },
            ...r.mousetrap(),
          ],
        }));
      const buttons: ButtonData[] = [{
        id: 'rectangle',
        uiIndex: EditingTypeIndex.rectangle,
        icon: 'mdi-vector-square',
        active: props.editingTrack && props.editingMode === 'rectangle',
        mousetrap: [{
          bind: EditingHotkey.rectangle,
          handler: () => emit('set-annotation-state', { editing: 'rectangle' }),
        }],
        click: () => emit('set-annotation-state', { editing: 'rectangle' }),
      },
      // The Segment (magic wand) button goes last, after Time and Mask.
      ...recipeButtons.filter((b) => b.id !== SegmentationRecipeName),
      {
        id: 'Time',
        uiIndex: EditingTypeIndex.Time,
        icon: 'mdi-timer-outline',
        active: props.editingTrack && props.editingMode === 'Time',
        mousetrap: [{
          bind: EditingHotkey.Time,
          handler: () => emit('set-annotation-state', { editing: 'Time' }),
        }],
        click: () => emit('set-annotation-state', { editing: 'Time' }),
      },
      {
        id: 'Mask',
        uiIndex: EditingTypeIndex.Mask,
        icon: 'mdi-draw',
        active: props.editingTrack && props.editingMode === 'Mask',
        mousetrap: [{
          bind: EditingHotkey.Mask,
          handler: () => emit('set-annotation-state', { editing: 'Mask' }),
        }],
        click: () => emit('set-annotation-state', { editing: 'Mask' }),
      },
      ...recipeButtons.filter((b) => b.id === SegmentationRecipeName),
      ];
      // Others should be disabled with a reason
      for (let i = 0; i < buttons.length; i += 1) {
        const button = buttons[i];
        if (button.id !== 'Time' && props.editingTrack && props.editingMode === 'Time') {
          button.disabled = true;
          button.disabledReason = 'Time Annotation is Active, delete the Time annotation to enable other modes';
          button.color = 'error';
        } else if (button.id !== 'Mask' && props.editingTrack && props.editingMode === 'Mask') {
          button.disabled = true;
          button.disabledReason = 'Mask Annotation is Active, delete/save or exit Mask mode to reanble';
          button.color = 'error';
        } else {
          button.disabled = !props.editingMode;
          button.disabledReason = undefined;
          button.color = button.active ? editingHeader.value.color : '';
        }
      }
      if (props.editingTrack && props.editingMode !== 'Mask') {
        // In SAM mode the other editing tools (1-5) are hidden; only the
        // Segment button remains, alongside Reset/Confirm. Filtering here
        // also unbinds their numbered shortcuts via the mousetrap computed.
        if (inSegmentationMode.value) {
          return buttons.filter((b) => b.id === SegmentationRecipeName);
        }
        return buttons;
      }
      return [];
    });

    const viewButtons = computed((): ButtonData[] => {
      const buttons: ButtonData[] = [
        {
          id: 'rectangle',
          type: 'rectangle',
          icon: 'mdi-vector-square',
          active: isVisible('rectangle'),
          tooltip: 'Bounding Box Annotation',
          click: () => toggleVisible('rectangle'),
        },
        {
          id: 'Polygon',
          type: 'Polygon',
          icon: 'mdi-vector-polygon',
          active: isVisible('Polygon'),
          tooltip: 'Polygon Annotation',
          click: () => toggleVisible('Polygon'),
        },
        {
          id: 'LineString',
          type: 'LineString',
          active: isVisible('LineString'),
          icon: 'mdi-vector-line',
          tooltip: '2-Point Line',
          click: () => toggleVisible('LineString'),
        },
        {
          id: 'Mask',
          type: 'Mask',
          active: isVisible('Mask'),
          icon: 'mdi-draw',
          tooltip: 'Segmentation Masks',
          click: () => toggleVisible('Mask'),
        },
        {
          id: 'text',
          type: 'text',
          active: isVisible('text'),
          icon: 'mdi-format-text',
          tooltip: 'Confidence/Attribute Text Display',
          click: () => toggleVisible('text'),
        },
        {
          id: 'tooltip',
          type: 'tooltip',
          active: isVisible('tooltip'),
          icon: 'mdi-tooltip-text-outline',
          tooltip: 'Tooltip Information about Hovered over annotations',
          click: () => toggleVisible('tooltip'),
        },
        {
          id: 'VisualMask',
          type: 'VisualMask',
          active: isVisible('VisualMask'),
          icon: 'mdi-image-filter-center-focus-strong',
          tooltip: 'Configuration visual masks',
          click: () => toggleVisible('VisualMask'),
        },
      ];
      if (props.attributeKey) {
        buttons.push({
          id: 'attributeKey',
          type: 'attributeKey',
          active: isVisible('attributeKey'),
          icon: 'mdi-view-list',
          tooltip: 'Attribute Colors Key',
          click: () => toggleVisible('attributeKey'),
        });
      }
      if (!isOwnerAdmin.value || !visualMaskManager.hasMasks.value) {
        return buttons.filter((button) => button.id !== 'VisualMask');
      }
      return buttons;
    });

    const isVisible = (mode: VisibleAnnotationTypes) => props.visibleModes.includes(mode);

    const toggleVisible = (mode: VisibleAnnotationTypes) => {
      if (mode === 'VisualMask' && (!isOwnerAdmin.value || !visualMaskManager.hasMasks.value)) {
        return;
      }
      if (isVisible(mode)) {
        emit('set-annotation-state', {
          visible: props.visibleModes.filter((m) => m !== mode),
        });
      } else {
        emit('set-annotation-state', {
          visible: props.visibleModes.concat([mode]),
        });
      }
    };

    const copyJSON = (index: number) => {
      const variance = props.overlaySettings[index].overrideVariance;
      const rgb = hexToRgb(props.overlaySettings[index].overrideColor || '#000000');
      const colorScale = {
        black: props.overlaySettings[index].blackColorScale,
        white: props.overlaySettings[index].whiteColorScale,
      };
      const obj = {
        transparency: [{ rgb, variance }],
        colorScale: props.overlaySettings[index].colorScale ? colorScale : undefined,
      };
      navigator.clipboard.writeText(JSON.stringify(obj));
    };

    const updateOverlaySetting = (index: number, key: keyof OverlayPreferences, val: number | boolean | string | undefined) => {
      if (index < props.overlaySettings.length) {
        const overLayCopy = cloneDeep(props.overlaySettings);
        overLayCopy[index][key] = val as never;
        emit('update:overlay-settings', overLayCopy);
      }
    };

    watch(
      () => props.editingDetails,
      (newVal) => {
        clearTimeout(toolTimeTimeout);
        if (newVal !== 'disabled') {
          toolTipForce.value = true;
          toolTimeTimeout = setTimeout(() => { toolTipForce.value = false; }, 2000) as unknown as number;
        } else {
          toolTipForce.value = false;
        }
      },
    );

    const mousetrap = computed((): Mousetrap[] => flatten(editButtons.value.filter((b) => !b.disabled).map((b) => b.mousetrap || [])));
    const editingInstruction = computed(() => {
      if (segmentationLoading.value) return SEGMENTATION_LOADING_INSTRUCTION;
      if (segmentationActive.value) return SEGMENTATION_INSTRUCTION;
      if (props.editingDetails === 'disabled' || !props.editingMode) return '';
      return modeToolTips[props.editingDetails][props.editingMode];
    });
    const editingHeader = computed(() => {
      if (props.groupEditActive) {
        return { text: 'Group Edit Mode', icon: 'mdi-group', color: 'primary' };
      }
      if (props.multiSelectActive) {
        return { text: 'Multi-select Mode', icon: 'mdi-call-merge', color: 'error' };
      }
      if (segmentationActive.value || (segmentationLoading.value && props.editingTrack)) {
        return { text: 'Segmenting', icon: 'mdi-auto-fix', color: 'success' };
      }
      if (props.editingDetails !== 'disabled') {
        return {
          text: `${props.editingDetails} ${props.editingMode}`,
          icon: props.editingDetails === 'Creating' ? 'mdi-pencil-plus' : 'mdi-pencil',
          color: props.editingDetails === 'Creating' ? 'success' : 'primary',
        };
      }
      return { text: 'Not editing', icon: 'mdi-pencil-off-outline', color: '' };
    });

    const updateMaskOpacity = (event: Event) => {
      const target = event.target as HTMLInputElement;
      const value = Number.parseFloat(target.value);
      editorFunctions.setEditorOptions({ opacity: value });
    };

    const updateMaskCacheSeconds = (event: Event) => {
      const target = event.target as HTMLInputElement;
      const value = Number.parseFloat(target.value);
      editorFunctions.setEditorOptions({ maskCacheSeconds: value });
    };

    const maskOpacity = computed(() => editorOptions.opacity.value);
    const maskCacheSeconds = computed(() => editorOptions.maskCacheSeconds.value);
    const maxCacheSeconds = computed(() => editorOptions.maskMaxCacheSeconds.value);
    const maskLoadingPercent = computed(() => editorOptions.maskLoadingPercent?.value || 0);
    const tooManyMasks = computed(() => editorOptions.tooManyMasks.value);
    const loadingFrame = computed(() => editorOptions.loadingFrame.value);
    const maskWarningMessage = computed(() => editorOptions.maskWarningMessage.value);
    const pauseOnLoading = computed({
      get() {
        return editorOptions.pauseOnLoading.value;
      },
      set(val: boolean) {
        editorFunctions.setEditorOptions({ pauseOnLoading: val });
      },
    });

    const maskIcon = computed(() => {
      if (tooManyMasks.value) {
        return {
          icon: 'mdi-alert-circle-outline',
          color: 'error',
          value: true,
          content: undefined,
          offsetX: 25,
        };
      }
      if (maskWarningMessage.value) {
        return {
          icon: 'mdi-alert-circle-outline',
          color: 'warning',
          value: true,
          content: undefined,
          offsetX: 25,
        };
      }
      if (loadingFrame.value) {
        return {
          icon: 'mdi-spin mdi-sync',
          color: 'primary',
          value: true,
          content: undefined,
          offsetX: 25,
        };
      }
      if (maskLoadingPercent.value && maskLoadingPercent.value < 100) {
        return {
          icon: undefined,
          color: 'warning',
          value: maskLoadingPercent.value && maskLoadingPercent.value < 100,
          content: `${Math.round(maskLoadingPercent.value)}%`,
          offsetX: 35,
        };
      }
      return {
        icon: undefined,
        color: undefined,
        value: false,
        content: undefined,
        offsetX: 25,
      };
    });
    return {
      mergeProps,
      toolTipForce,
      editButtons,
      viewButtons,
      copyJSON,
      updateOverlaySetting,
      toggleVisible,
      isVisible,
      mousetrap,
      inSegmentationMode,
      editingHeader,
      editingInstruction,
      modeToolTips,
      groupEditInstruction: GROUP_EDIT_INSTRUCTION,
      multiSelectInstruction: MULTI_SELECT_INSTRUCTION,
      idleInstruction: IDLE_INSTRUCTION,
      updateMaskOpacity,
      maskOpacity,
      maskCacheSeconds,
      maxCacheSeconds,
      maskLoadingPercent,
      pauseOnLoading,
      tooManyMasks,
      maskIcon,
      updateMaskCacheSeconds,
      loadingFrame,
      maskWarningMessage,
      buttonOptions,
      menuOptions,
      editWhiteColorScale,
      editBlackColorScale,
      editTransparentcolor,
    };
  },
});
</script>

<template>
  <v-row
    v-mousetrap="mousetrap"
    data-testid="editbar"
    class="pa-0 ma-0 flex-grow-1 flex-shrink-0"
    no-gutters
  >
    <div class="d-flex align-center flex-grow-1 flex-shrink-0">
      <div
        v-if="getUISetting('UIEditingInfo')"
        data-testid="editbar-mode-header"
        class="pa-1 d-flex"
        style="width: 280px;"
      >
        <v-icon class="pr-1">
          {{ editingHeader.icon }}
        </v-icon>
        <div>
          <div class="text-title-small">
            {{ editingHeader.text }}
          </div>
          <div
            style="line-height: 1.22em; font-size: 10px;"
          >
            <span v-if="groupEditActive">
              {{ groupEditInstruction }}
            </span>
            <span v-else-if="multiSelectActive">
              {{ multiSelectInstruction }}
            </span>
            <span v-else-if="editingInstruction">
              {{ editingInstruction }}
            </span>
            <span v-else>{{ idleInstruction }}</span>
          </div>
        </div>
      </div>
      <span
        data-testid="editbar-edit-buttons"
        class="d-inline-flex align-center flex-nowrap"
      >
        <span
          v-for="(button, index) in editButtons"
          :key="button.id + 'view'"
        >
          <v-tooltip location="bottom">
            <template #activator="{ props }">
              <div v-bind="props">
                <v-btn
                  v-if="getUISetting('UIEditingTypes') === true || getUISetting('UIEditingTypes')[button.uiIndex] !== false"
                  :data-testid="'editbar-btn-' + index"
                  :disabled="button.disabled"
                  :variant="button.active ? 'flat' : 'outlined'"
                  :color="button.color || ''"
                  class="mx-1"
                  size="small"
                  @click="button.click"
                >
                  <pre v-if="button.mousetrap">{{ button.mousetrap[0].bind }}:</pre>
                  <v-icon>{{ button.icon }}</v-icon>
                </v-btn>
              </div>
            </template>
            <span v-if="button.disabledReason"> {{ button.disabledReason }}</span>
            <span v-else-if="button.tooltip"> {{ button.tooltip }}</span>
          </v-tooltip></span>
      </span>
      <!-- No Del Point/Del Annotation in SAM mode: Reset clears the prompt
           points and the previewed polygon instead. -->
      <slot
        v-if="!inSegmentationMode"
        name="delete-controls"
      />
      <slot name="additional-controls" />
      <v-spacer />
      <MaskTracking
        :button-options="buttonOptions"
        :menu-options="menuOptions"
      />
      <span
        data-testid="visibility-bar"
        class="visibility-bar pb-1 d-inline-flex align-center"
      >
        <span class="mr-1 px-3 py-1">
          <v-icon class="pr-1">
            mdi-eye
          </v-icon>
          <span class="text-title-small">
            Visibility
          </span>
        </span>
        <span data-testid="visibility-buttons-group">
          <span
            v-for="(button, index) in viewButtons"
            :key="button.id"
          >
            <v-tooltip
              v-if="button.tooltip
                && (getUISetting('UIVisibility') === true || getUISetting('UIVisibility')[index])"
            >
              <template #activator="{ props: tooltipProps }">
                <v-badge
                  v-if="button.id === 'Mask'"
                  v-bind="tooltipProps"
                  overlap
                  location="bottom end"
                  :color="maskIcon.color"
                  :content="maskIcon.content"
                  :icon="maskIcon.icon"
                  :model-value="maskIcon.value"
                  :offset-x="maskIcon.offsetX"
                  offset-y="18"
                >

                  <v-menu
                    open-on-hover
                    location="bottom"
                    offset-y
                    :close-on-content-click="false"
                  >
                    <template #activator="{ props: menuProps }">
                      <v-btn
                        v-if="getUISetting('Masks')"
                        v-bind="mergeProps(menuProps, tooltipProps)"
                        :data-testid="'visibility-btn-' + index"
                        :color="isVisible('Mask') ? 'grey-darken-2' : ''"
                        class="mx-1 mode-button"
                        variant="flat"
                        size="small"
                        @click="button.click"
                      >
                        <v-icon>{{ button.icon }}</v-icon>
                      </v-btn>
                    </template>
                    <v-card
                      data-testid="visibility-menu-mask-settings"
                      class="pa-4 flex-column d-flex"
                      border
                    >
                      <v-card-text>Segementation Masks</v-card-text>
                      <v-alert
                        v-if="maskWarningMessage"
                        density="compact"
                        text
                        type="warning"
                        class="mb-2"
                      >
                        {{ maskWarningMessage }}
                      </v-alert>
                      <v-progress-linear
                        v-if="maskLoadingPercent && maskLoadingPercent < 100"
                        :model-value="maskLoadingPercent"
                        height="10"
                        class="mb-4"
                        color="primary"
                      />
                      <label for="frames-before">Opacity: {{ maskOpacity }}</label>
                      <input
                        id="frames-before"
                        type="range"
                        name="frames-before"
                        class="tail-slider-width"
                        label
                        min="0"
                        max="100"
                        :value="maskOpacity"
                        @input="updateMaskOpacity($event)"
                      >
                      <label for="cache-seconds">Cache Seconds: {{ maskCacheSeconds }}</label>
                      <input
                        id="cache-seconds"
                        type="range"
                        name="cache-seconds"
                        class="tail-slider-width"
                        label
                        min="0.1"
                        :max="maxCacheSeconds"
                        step="0.1"
                        :value="maskCacheSeconds"
                        @input="updateMaskCacheSeconds($event)"
                      >
                      <v-checkbox
                        v-model="pauseOnLoading"
                        label="Pause on Loading Masks"
                        hide-details
                      />
                    </v-card>
                  </v-menu>
                </v-badge>
                <v-btn
                  v-else
                  :data-testid="'visibility-btn-' + index"
                  :color="button.active ? 'grey-darken-2' : ''"
                  class="mx-1 mode-button"
                  variant="flat"
                  size="small"
                  v-bind="tooltipProps"
                  @click="button.click"
                >
                  <v-icon>{{ button.icon }}</v-icon>
                </v-btn>
              </template>
              <span v-if="button.id === 'Mask' && tooManyMasks">
                Too many masks in the current cache window.
              </span>
              <span v-else-if="button.id === 'Mask' && maskWarningMessage">
                {{ maskWarningMessage }}
              </span>
              <span v-else> {{ button.tooltip }}</span>
            </v-tooltip>
            <v-btn
              v-else-if="getUISetting('UIVisibility') === true || getUISetting('UIVisibility')[index]"
              :data-testid="'visibility-btn-' + index"
              :color="button.active ? 'grey-darken-2' : ''"
              class="mx-1 mode-button"
              variant="flat"
              size="small"
              @click="button.click"
            >
              <v-icon>{{ button.icon }}</v-icon>
            </v-btn>
          </span>
        </span>
        <v-menu
          open-on-hover
          location="bottom"
          offset-y
          :close-on-content-click="false"
        >
          <template #activator="{ props }">
            <v-btn
              v-if="getUISetting('UITrackTrails')"

              :color="isVisible('TrackTail') ? 'grey-darken-2' : ''"
              class="mx-1 mode-button"
              variant="flat"
              size="small"
              v-bind="props"
              @click="toggleVisible('TrackTail')"
            >
              <v-icon>mdi-navigation</v-icon>
            </v-btn>
          </template>
          <v-card
            data-testid="visibility-menu-tail-settings"
            class="pa-4 flex-column d-flex"
            border
          >
            <label for="frames-before">Frames before: {{ tailSettings.before }}</label>
            <input
              id="frames-before"
              type="range"
              name="frames-before"
              class="tail-slider-width"
              label
              min="0"
              max="100"
              :value="tailSettings.before"
              @input="$emit('update:tail-settings', { ...tailSettings, before: Number.parseFloat($event.target.value) })"
            >
            <div class="py-2" />
            <label for="frames-after">Frames after: {{ tailSettings.after }}</label>
            <input
              id="frames-after"
              type="range"
              name="frames-after"
              class="tail-slider-width"
              min="0"
              max="100"
              :value="tailSettings.after"
              @input="$emit('update:tail-settings', { ...tailSettings, after: Number.parseFloat($event.target.value) })"
            >
          </v-card>
        </v-menu>
        <v-menu
          v-if="overlays.length"
          open-on-hover
          location="bottom"
          offset-y
          :close-on-content-click="false"
          persistent
          min-width="400"
          max-width="400"
        >
          <template #activator="{ props }">
            <v-btn

              :color="isVisible('overlays') ? 'grey-darken-2' : ''"
              class="mx-1 mode-button"
              variant="flat"
              size="small"
              v-bind="props"
              @click="toggleVisible('overlays')"
            >
              <v-icon>mdi-layers</v-icon>
            </v-btn>
          </template>
          <v-card
            data-testid="visibility-menu-overlay-settings"
            class="pa-4 flex-column d-flex"
            border
          >
            <v-expansion-panels>
              <v-expansion-panel
                v-for="(overlay, index) in overlaySettings"
                :key="`overlay-${index}`"
                :data-testid="'visibility-overlay-row-' + index"
                :title="`Video Overlay:${index}`"
              >
                <v-expansion-panel-title>
                  <span style="max-width:300px; overflow:hidden; white-space: nowrap; text-overflow: ellipsis">
                    <v-icon v-if="overlay.enabled" color="success" class="pr-2">mdi-check</v-icon>
                    <v-icon v-else color="error" class="pr-2">mdi-close</v-icon>
                    <span>
                      Video: {{ overlay.name }}
                    </span>
                  </span>
                </v-expansion-panel-title>
                <v-expansion-panel-text>
                  <v-row density="compact">
                    <v-checkbox
                      :model-value="overlay.enabled"
                      label="Enabled"
                      @update:model-value="updateOverlaySetting(index, 'enabled', $event)"
                    />
                  </v-row>

                  <v-row density="compact">
                    <label for="overlay-opacity">Opacity: {{ overlay.opacity }}%</label>
                    <v-tooltip
                      open-delay="100"
                      location="bottom"
                    >
                      <template #activator="{ props }">
                        <v-icon
                          class="ml-2"
                          v-bind="props"
                        >
                          mdi-information
                        </v-icon>
                      </template>
                      <span>Change the opacity of the overlay video</span>
                    </v-tooltip>
                  </v-row>
                  <input
                    id="overlay-opacity"
                    type="range"
                    name="overlay-opacity"
                    class="tail-slider-width"
                    label
                    min="0"
                    max="100"
                    :value="overlay.opacity"
                    @change="updateOverlaySetting(index, 'opacity', Number.parseFloat($event.target.value))"
                  >
                  <v-row density="compact">
                    <v-checkbox
                      :model-value="overlay.colorTransparency"
                      label="Color Transparency"
                      @update:model-value="updateOverlaySetting(index, 'colorTransparency', $event)"
                    />
                    <v-tooltip
                      open-delay="100"
                      location="bottom"
                    >
                      <template #activator="{ props }">
                        <v-icon
                          class="ml-2"
                          v-bind="props"
                        >
                          mdi-information
                        </v-icon>
                      </template>
                      <span>If the video has color opacity metadat this
                        will replace that color with transparency</span>
                    </v-tooltip>
                  </v-row>
                  <v-row density="compact">
                    <v-checkbox
                      v-if="overlay.colorTransparency"
                      :model-value="overlay.overrideValue"
                      label="Override"
                      @update:model-value="updateOverlaySetting(index, 'overrideValue', $event)"
                    />
                    <v-tooltip
                      v-if="overlay.colorTransparency"
                      open-delay="100"
                      location="bottom"
                    >
                      <template #activator="{ props }">
                        <v-icon
                          class="ml-2"
                          v-bind="props"
                        >
                          mdi-information
                        </v-icon>
                      </template>
                      <span>Allows you override the color and transparency set in
                        the metadata for testing new values</span>
                    </v-tooltip>
                  </v-row>
                  <v-row density="compact">
                    <label
                      v-if="overlay.colorTransparency && overlay.overrideValue"
                      for="overlay-variance"
                    >Variance: {{ overlay.overrideVariance }}</label>
                  </v-row>
                  <input
                    v-if="overlay.colorTransparency && overlay.overrideValue"
                    id="overlay-variance"
                    type="range"
                    name="overlay-variance"
                    class="tail-slider-width"
                    label="Variance"
                    min="0"
                    max="255"
                    :value="overlay.overrideVariance || 0"
                    @change="updateOverlaySetting(index, 'overrideVariance', Number.parseFloat($event.target.value))"
                  >
                  <v-row
                    v-if="overlay.colorTransparency"
                    density="compact"
                    class="align-center"
                  >
                    <span> Transparency Color:</span>
                    <div
                      class="color-box mx-2 edit-color-box"
                      :style="{
                        backgroundColor: overlay.overrideColor,
                      }"
                      @click="editTransparentcolor = !editTransparentcolor"
                    />

                    <v-color-picker
                      v-if="overlay.colorTransparency
                        && overlay.overrideValue && editTransparentcolor"
                      :model-value="overlay.overrideColor || 'white'"
                      hide-inputs
                      @update:model-value="updateOverlaySetting(index, 'overrideColor', $event)"
                    />
                  </v-row>
                  <v-row density="compact">
                    <v-checkbox
                      :model-value="overlay.colorScale"
                      label="Color Scaling"
                      @update:model-value="updateOverlaySetting(index, 'colorScale', $event)"
                    />
                    <v-tooltip
                      v-if="overlay.colorTransparency"
                      open-delay="100"
                      location="bottom"
                    >
                      <template #activator="{ props }">
                        <v-icon
                          class="ml-2"
                          v-bind="props"
                        >
                          mdi-information
                        </v-icon>
                      </template>
                      <span>Create a custom color scale to replace the Black to White defaults</span>
                    </v-tooltip>
                  </v-row>
                  <v-row
                    v-if="overlay.colorScale"
                    density="compact"
                    class="align-center"
                  >
                    <span> Black Color Replacement:</span>
                    <div
                      class="color-box mx-2 edit-color-box"
                      :style="{
                        backgroundColor: overlay.blackColorScale,
                      }"
                      @click="editBlackColorScale = !editBlackColorScale"
                    />
                    <v-color-picker
                      v-if="editBlackColorScale"
                      :model-value="overlay.blackColorScale || '#00FF00'"
                      hide-inputs
                      @update:model-value="updateOverlaySetting(index, 'blackColorScale', $event)"
                    />

                  </v-row>
                  <v-row
                    v-if="overlay.colorScale"
                    density="compact"
                    class="mt-2 align-center"
                  >
                    <span> White Color Replacement:</span>
                    <div
                      class="color-box mx-2 edit-color-box"
                      :style="{
                        backgroundColor: overlay.whiteColorScale,
                      }"
                      @click="editWhiteColorScale = !editWhiteColorScale"
                    />

                    <v-color-picker
                      v-if="editWhiteColorScale"
                      :model-value="overlay.whiteColorScale || '#FF0000'"
                      hide-inputs
                      @update:model-value="updateOverlaySetting(index, 'whiteColorScale', $event)"
                    />

                  </v-row>

                  <v-row
                    v-if="overlay.colorTransparency && overlay.overrideValue
                      || overlay.colorScale"
                    density="compact"
                  >
                    <v-spacer />
                    <v-tooltip
                      open-delay="100"
                      location="bottom"
                    >
                      <template #activator="{ props }">
                        <v-btn
                          class="ml-2"
                          v-bind="props"
                          @click="copyJSON"
                        >
                          Copy:
                          <v-icon>
                            mdi-content-copy
                          </v-icon>
                        </v-btn>
                      </template>
                      <span>Copies the override values to a JSON string to be used in the metadata</span>
                    </v-tooltip>
                    <v-spacer />

                  </v-row>
                </v-expansion-panel-text>
              </v-expansion-panel>
            </v-expansion-panels>
          </v-card>
        </v-menu>

      </span>
    </div>
  </v-row>
</template>

<style scoped>
.modechip {
  border-radius: 16px;
  white-space: nowrap;
  border: 1px solid;
  cursor: default;
}
.mode-group {
  border: 1px solid grey;
  border-radius: 4px;
}
.mode-button{
  border: 1px solid grey;
}
.visibility-bar :deep(.v-badge),
.visibility-bar :deep(.v-menu) {
  display: inline-flex;
  align-items: center;
  vertical-align: middle;
}
.tail-slider-width {
  width: 240px;
}
.color-box {
  display: inline-block;
  min-width: 40px;
  max-width: 40px;
  min-height: 40px;
  max-height: 40px;
  border: 1px solid white;
}
.edit-color-box {
  &:hover {
    cursor: pointer;
    border: 2px solid white
  }
}

</style>
