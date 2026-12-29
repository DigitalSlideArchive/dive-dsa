<!-- eslint-disable max-len -->
<script lang="ts">
import {
  defineComponent, ref, PropType, computed, watch, Ref,
} from 'vue';
import type { DatasetType } from 'dive-common/apispec';
import type { EventChartDataBundle } from 'vue-media-annotator/components/controls/useTimelineKeyData';
import type { LineChartData } from 'vue-media-annotator/use/useLineChart';
import FileNameTimeDisplay from 'vue-media-annotator/components/controls/FileNameTimeDisplay.vue';
import {
  Controls,
  injectAggregateController,
  Timeline,
} from 'vue-media-annotator/components';
import { TimelineDisplay, UISettingsKey } from 'vue-media-annotator/ConfigurationManager';
import TimelineCharts from 'vue-media-annotator/components/controls/TimelineCharts.vue';
import TimelineButtons from 'vue-media-annotator/components/controls/TimelineButtons.vue';
import {
  useAttributesFilters, useConfiguration,
  useTimelineFilters,
} from '../../src/provides';

export default defineComponent({
  components: {
    Controls,
    FileNameTimeDisplay,
    Timeline,
    TimelineButtons,
    TimelineCharts,
  },
  props: {
    lineChartData: {
      type: Array as PropType<LineChartData[]>,
      required: true,
    },
    eventChartData: {
      type: Object as PropType<EventChartDataBundle>,
      required: true,
    },
    groupChartData: {
      type: Object as PropType<EventChartDataBundle>,
      required: true,
    },
    datasetType: {
      type: String as PropType<DatasetType>,
      required: true,
    },
    collapsed: {
      type: Boolean,
      default: false,
    },
  },
  emits: ['update:collapsed', 'timeline-height', 'select-track'],
  setup(_, { emit }) {
    const currentView = ref('Detections');
    const ticks = ref([0.25, 0.5, 0.75, 1.0, 2.0, 4.0, 8.0]);
    const configMan = useConfiguration();
    const attributesFilter = useAttributesFilters();
    const { enabledTimelines: enabledFilterTimelines } = useTimelineFilters();
    const getUISetting = (key: UISettingsKey) => (configMan.getUISetting(key));
    const isUISettingExplicitlyTrue = (key: UISettingsKey) => (
      configMan.getFlatUISettingMap()[key] === true
    );
    if (getUISetting('UIDetections') === false && getUISetting('UIEvents')) {
      currentView.value = 'Events';
    }
    if (getUISetting('UIDetections') === false && getUISetting('UIEvents') === false) {
      // Current view should be the first item in the list
      const timelines: { name: string; type: TimelineDisplay['type'] }[] = [];
      Object.entries(attributesFilter.timelineEnabled.value).forEach(([key, enabled]) => {
        if (enabled) {
          timelines.push({ name: key, type: 'graph' });
        }
      });
      Object.entries(attributesFilter.swimlaneEnabled.value).forEach(([key, enabled]) => {
        if (enabled) {
          timelines.push({ name: key, type: 'swimlane' });
        }
      });
      enabledFilterTimelines.value.forEach((item) => {
        timelines.push({ name: item.name, type: 'filter' });
      });
      if (timelines.length > 0) {
        currentView.value = timelines[0].name;
      }
    }
    const enabledKey = ref(isUISettingExplicitlyTrue('UILegendForceOpen'));
    const chartAreaLeftInset = ref(0);
    const chartAreaRightInset = ref(0);
    const dismissedButtons: Ref<string[]> = ref([]); // buttons that have been dismissed from the timelineConfig;
    const dismissedHeights: Ref<{name: string; height: number}[]> = ref([]);

    const showLegendToggle = computed(() => (
      getUISetting('UILegendControls')
      && !isUISettingExplicitlyTrue('UILegendHideToggle')
    ));

    const toggleLegendKey = () => {
      enabledKey.value = !enabledKey.value;
    };

    const timelineHeight = computed(() => {
      const activeConfig = configMan.getActiveTimelineConfig();
      if (activeConfig?.maxHeight) {
        let max = activeConfig.maxHeight;
        dismissedHeights.value.forEach((item) => {
          max -= item.height;
        });
        return max;
      }
      return 175;
    });
    const { timelineEnabled, timelineDefault } = useAttributesFilters();
    if (timelineDefault.value !== null) {
      currentView.value = timelineDefault.value;
    }
    watch(timelineDefault, () => {
      if (timelineDefault.value !== null) {
        currentView.value = timelineDefault.value;
      }
    });
    const timelineDisabled = ref(false);
    const isTimelineEnabled = () => {
      if (timelineDefault.value === null && !getUISetting('UIEvents') && !getUISetting('UIDetections')) {
        const entries = Object.entries(timelineEnabled.value);
        let found = false;
        for (let i = 0; i < entries.length; i += 1) {
          const key = entries[i][0];
          if (key) {
            currentView.value = key;
            found = true;
            break;
          }
        }
        if (!found) {
          timelineDisabled.value = true;
        }
      }
    };
    watch(timelineEnabled, () => isTimelineEnabled());

    /**
     * Toggles on and off the individual timeline views
     * Resizing is handled by the Annotator itself.
     */
    function toggleView(type: 'Detections' | 'Events' | 'Groups' | string) {
      currentView.value = type;
      emit('update:collapsed', false);
    }
    watch(timelineEnabled, () => {
      if (!timelineEnabled.value && currentView.value === 'Attributes') {
        toggleView('Events');
      }
    });
    const {
      maxFrame, frame, seek, volume, setVolume, setSpeed, speed,
    } = injectAggregateController().value;

    const timelineRef: Ref<typeof Timeline & {$el: HTMLElement; clientHeight: number} | null> = ref(null);
    const controlsRef: Ref<typeof Controls & {$el: HTMLElement} | null> = ref(null);
    const updateSizes = () => {
      // retained for Timeline @resize handler
    };

    const addDismissedButton = ({ name, height }: {name: string; height: number}) => {
      dismissedButtons.value.push(name);
      dismissedHeights.value.push({ name, height });
    };
    const removeDismissedButton = (name: string) => {
      const found = dismissedButtons.value.findIndex((item) => (name === item));
      if (found !== -1) {
        dismissedButtons.value.splice(found, 1);
      }
      const heightIndex = dismissedHeights.value.findIndex((item) => (name === item.name));
      if (heightIndex !== -1) {
        dismissedHeights.value.splice(heightIndex, 1);
      }
    };

    const onChartAreaInsets = ({ leftInset, rightInset }: { leftInset: number; rightInset: number }) => {
      chartAreaLeftInset.value = leftInset;
      chartAreaRightInset.value = rightInset;
    };

    watch(timelineHeight, () => {
      emit('timeline-height', timelineHeight.value);
    });

    return {
      currentView,
      toggleView,
      maxFrame,
      frame,
      seek,
      volume,
      setVolume,
      speed,
      setSpeed,
      ticks,
      getUISetting,
      timelineDisabled,
      controlsRef,
      timelineRef,
      enabledKey,
      updateSizes,
      showLegendToggle,
      toggleLegendKey,
      timelineHeight,
      dismissedButtons,
      addDismissedButton,
      removeDismissedButton,
      chartAreaLeftInset,
      chartAreaRightInset,
      onChartAreaInsets,
    };
  },
});
</script>

<template>
  <v-col
    data-testid="controls-container"
    style="position:absolute; bottom: 0px; padding: 0px; margin:0px; width: 100%;"
  >
    <Controls ref="controlsRef">
      <template
        v-if="!timelineDisabled && getUISetting('UITimeline')"
        #timelineControls
      >
        <div
          data-testid="timeline-view-buttons"
          style="min-width: 270px"
        >
          <v-tooltip
            open-delay="200"
            location="bottom"
          >
            <template #activator="{ props }">
              <v-icon
                v-mousetrap="{ bind: 'shift+t', handler: () => $emit('update:collapsed', !collapsed) }"
                data-testid="timeline-collapse-toggle"
                size="small"
                v-bind="props"
                @click="$emit('update:collapsed', !collapsed)"
              >
                {{ collapsed ? 'mdi-chevron-up-box' : 'mdi-chevron-down-box' }}
              </v-icon>
            </template>
            <span>Collapse/Expand Timeline</span>
          </v-tooltip>
          <v-tooltip
            v-if="showLegendToggle"
            open-delay="200"
            location="bottom"
          >
            <template #activator="{ props }">
              <v-icon
                size="small"
                :color="enabledKey ? 'primary' : ''"
                class="ml-2"
                v-bind="props"
                @click="toggleLegendKey"
              >
                mdi-key
              </v-icon>
            </template>
            <span>Show Legend/Key</span>
          </v-tooltip>
          <timeline-buttons
            v-if="getUISetting('UITimelineSelection')"
            :dismissed-buttons="dismissedButtons"
            :collapsed="collapsed"
            :current-view="currentView"
            class="ml-2"
            @toggle="toggleView($event)"
            @collapse="$emit('update:collapsed', $event)"
            @enable="removeDismissedButton($event)"
          />
        </div>
      </template>
      <template #middle>
        <div data-testid="controls-middle-content">
          <file-name-time-display
            v-if="getUISetting('UIImageNameDisplay') && datasetType === 'image-sequence'"
            class="text-middle px-3"
            display-type="filename"
          />
          <span v-else-if="datasetType === 'video'">
            <span
              v-if="getUISetting('UIAudioControls')"
              class="mr-2"
            >
              <v-menu
                :close-on-content-click="false"
                location="top start"
                :offset="8"
                open-on-hover
                close-delay="500"
                open-delay="250"
              >
                <template #activator="{ props }">
                  <v-icon
                    v-bind="props"
                    @click="(!volume && setVolume(1)) || (volume && setVolume(0))"
                  > {{ volume === 0 ? 'mdi-volume-off' : 'mdi-volume-medium' }}
                  </v-icon>
                </template>
                <v-card
                  data-testid="controls-volume-menu"
                  rounded="pill"
                  style="overflow:hidden; width:30px"
                >
                  <v-slider
                    :model-value="volume"
                    min="0"
                    max="1.0"
                    step="0.05"
                    direction="vertical"
                    @update:model-value="setVolume"
                  />
                </v-card>
              </v-menu>
            </span>
            <span
              v-if="getUISetting('UISpeedControls')"
              class="mr-2"
            >
              <v-menu
                :close-on-content-click="false"
                location="top start"
                :offset="8"
                open-on-hover
                close-delay="500"
                open-delay="250"
              >
                <template #activator="{ props }">
                  <v-badge
                    :model-value="speed != 1.0"
                    color="#0277bd88"
                    :content="`${speed}X`"
                    location="top end"
                    floating
                  >
                    <v-icon
                      v-bind="props"
                      @click="setSpeed(1)"
                    > mdi-speedometer
                    </v-icon>
                  </v-badge>
                </template>
                <v-card
                  data-testid="controls-speed-menu"
                  rounded="lg"
                  style="overflow:hidden; width:90px;"
                >
                  <v-slider
                    :model-value="ticks.indexOf(speed)"
                    min="0"
                    max="6"
                    step="1"
                    :ticks="ticks"
                    show-ticks="always"
                    :tick-size="4"
                    style="font-size:0.75em;"
                    direction="vertical"
                    @update:model-value="setSpeed(ticks[$event])"
                  />

                </v-card>
              </v-menu>
            </span>
            <file-name-time-display
              class="text-middle pl-2"
              display-type="time"
            />
          </span>
        </div>
      </template>
    </Controls>
    <Timeline
      v-if="(!collapsed) && !timelineDisabled && getUISetting('UITimeline')"
      ref="timelineRef"
      :max-frame="maxFrame"
      :frame="frame"
      :display="!collapsed"
      :timeline-height="timelineHeight"
      :key-inset="chartAreaLeftInset"
      :chart-right-inset="chartAreaRightInset"
      @seek="seek"
      @resize="updateSizes"
    >
      <template
        #child="{
          startFrame,
          endFrame,
          maxFrame: childMaxFrame,
          clientWidth,
          clientHeight,
          margin,
        }"
      >
        <timeline-charts
          :line-chart-data="lineChartData"
          :event-chart-data="eventChartData"
          :group-chart-data="groupChartData"
          :current-view="currentView"
          :collapsed="collapsed"
          :show-key="enabledKey"
          :start-frame="startFrame"
          :end-frame="endFrame"
          :child-max-frame="childMaxFrame"
          :client-width="clientWidth"
          :client-height="clientHeight"
          :margin="margin"
          :dismissed-buttons="dismissedButtons"
          @select-track="$emit('select-track', $event)"
          @dismiss="addDismissedButton($event)"
          @chart-area-insets="onChartAreaInsets"
        />
      </template>
    </Timeline>
  </v-col>
</template>

<style lang="scss" scoped>
.text-middle {
  vertical-align: baseline;
  font-family: monospace;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 11px;
  font-weight: bold;
}
.timeline-button {
  border: thin solid transparent;
}
</style>
