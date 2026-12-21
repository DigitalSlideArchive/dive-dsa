<!-- eslint-disable max-len -->
<script lang="ts">
import {
  computed,
  defineComponent, PropType, ref, Ref, toRefs, watch,
} from 'vue';
import { TimelineDisplay } from 'vue-media-annotator/ConfigurationManager';
import { LineChartData } from 'vue-media-annotator/use/useLineChart';
import {
  getChartInnerHeight,
  getEventChartDrawHeight,
  getSwimlaneChartContentTopOffset,
  isDetectionsTimeline,
  SWIMLANE_ROW_HEIGHT,
  SWIMLANE_BAR_TOP_OFFSET,
  TIMELINE_CHART_BORDER,
  EVENT_CHART_MARGIN_Y,
} from './timelineLayout';
import { EventChartDataBundle, useTimelineKeyData } from './useTimelineKeyData';

export default defineComponent({
  name: 'TimelineKeySection',
  props: {
    timeline: {
      type: Object as PropType<TimelineDisplay | null>,
      default: null,
    },
    legacyView: {
      type: String,
      default: '',
    },
    legacyKeyKind: {
      type: String as PropType<'detections' | 'events' | 'groups' | 'graph' | 'swimlane' | 'filter' | ''>,
      default: '',
    },
    sectionHeight: {
      type: Number,
      required: true,
    },
    keyPanelWidth: {
      type: Number,
      required: true,
    },
    swimlaneScrollOffset: {
      type: Number,
      default: 0,
    },
    startFrame: {
      type: Number,
      default: 0,
    },
    endFrame: {
      type: Number,
      default: 0,
    },
    lineChartData: {
      type: Array as PropType<LineChartData[]>,
      default: () => [],
    },
    eventChartData: {
      type: Object as PropType<EventChartDataBundle>,
      default: () => ({ values: [] }),
    },
    groupChartData: {
      type: Object as PropType<EventChartDataBundle>,
      default: () => ({ values: [] }),
    },
  },
  setup(props) {
    const keyRef: Ref<HTMLElement | null> = ref(null);
    const {
      lineChartData, eventChartData, groupChartData, startFrame, endFrame,
    } = toRefs(props);

    const {
      uniqueKeys,
      uniqueFilterItems,
      getMinMax,
      getTimelineByName,
      selectedTrackIdRef,
      getSwimlaneRowLabel,
      getSwimlaneTooltipTitle,
      getGraphAttributeItems,
      getDetectionTypeItems,
      isEventTimeline,
      getEventChartValues,
      getFilterTypeItems,
      getKeyRowStyle,
      getSwimlaneEntries,
      getLegacySwimlaneEntries,
      legacySwimlaneData,
    } = useTimelineKeyData({
      lineChartData,
      eventChartData,
      groupChartData,
      startFrame,
      endFrame,
    });

    watch(() => props.swimlaneScrollOffset, (offset) => {
      if (keyRef.value !== null) {
        keyRef.value.scrollTop = offset;
      }
    });

    const sectionStyle = computed(() => ({
      width: '100%',
      minHeight: `${props.sectionHeight}px`,
      height: `${props.sectionHeight}px`,
    }));

    /** Matches LineChart / full-height chart draw area inside the bordered row */
    const lineChartKeyStyle = computed(() => ({
      ...sectionStyle.value,
      paddingTop: `${TIMELINE_CHART_BORDER}px`,
      height: `${props.sectionHeight}px`,
    }));

    /** Matches EventChart inner block (margin + height clientHeight-10) */
    const eventChartKeyStyle = computed(() => ({
      ...sectionStyle.value,
      paddingTop: `${TIMELINE_CHART_BORDER + EVENT_CHART_MARGIN_Y}px`,
      height: `${getEventChartDrawHeight(props.sectionHeight) + EVENT_CHART_MARGIN_Y}px`,
    }));

    const swimlaneBodyStyle = computed(() => ({
      ...sectionStyle.value,
      paddingTop: `${getSwimlaneChartContentTopOffset()}px`,
    }));

    const legacyLabel = computed(() => props.legacyView);

    return {
      uniqueKeys,
      uniqueFilterItems,
      getMinMax,
      getTimelineByName,
      keyRef,
      selectedTrackIdRef,
      getSwimlaneRowLabel,
      getSwimlaneTooltipTitle,
      getGraphAttributeItems,
      getDetectionTypeItems,
      isEventTimeline,
      getEventChartValues,
      getFilterTypeItems,
      getKeyRowStyle,
      sectionStyle,
      lineChartKeyStyle,
      eventChartKeyStyle,
      swimlaneBodyStyle,
      getSwimlaneEntries,
      getLegacySwimlaneEntries,
      isDetectionsTimeline,
      legacyLabel,
      legacySwimlaneData,
      SWIMLANE_ROW_HEIGHT,
      SWIMLANE_BAR_TOP_OFFSET,
      getChartInnerHeight,
    };
  },
});
</script>

<template>
  <div
    class="timeline-key-cell"
    :style="{ width: `${keyPanelWidth}px` }"
  >
    <!-- Config-mode section keyed to a timeline entry -->
    <template v-if="timeline">
      <div
        v-if="isDetectionsTimeline(timeline)"
        class="key-section-body key-section-centered"
        :style="lineChartKeyStyle"
      >
        <v-tooltip
          open-delay="100"
          location="top"
          max-width="220"
          content-class="customTooltip"
        >
          <template #activator="{ props }">
            <span
              class="key-centered-title-row"
              v-bind="props"
            >
              <span>{{ timeline.name }}</span>
              <v-icon
                size="small"
                class="ml-1 key-info-icon"
              >mdi-information-outline</v-icon>
            </span>
          </template>
          <div class="key-tooltip-title">
            {{ timeline.name }}
          </div>
          <v-row
            v-for="item in getDetectionTypeItems"
            :key="item.name"
            density="compact"
            class="justify-center"
          >
            <span
              class="key-subitem"
              :style="{ color: item.color, border: `1px solid ${item.color}` }"
            >{{ item.name }}</span>
          </v-row>
        </v-tooltip>
      </div>

      <div
        v-else-if="timeline.type === 'graph'"
        class="key-section-body key-section-centered"
        :style="lineChartKeyStyle"
      >
        <v-tooltip
          v-if="getGraphAttributeItems(timeline.name).length"
          open-delay="100"
          location="top"
          max-width="220"
          content-class="customTooltip"
        >
          <template #activator="{ props }">
            <span
              class="key-centered-title-row"
              v-bind="props"
            >
              <span>{{ timeline.name }}</span>
              <v-icon
                size="small"
                class="ml-1 key-info-icon"
              >mdi-information-outline</v-icon>
            </span>
          </template>
          <div class="key-tooltip-title">
            {{ timeline.name }}
          </div>
          <v-row
            v-for="item in getGraphAttributeItems(timeline.name)"
            :key="item.name"
            density="compact"
            class="justify-center"
          >
            <span
              class="key-subitem"
              :style="{ color: item.color, border: `1px solid ${item.color}` }"
            >{{ item.name }}</span>
          </v-row>
        </v-tooltip>
        <v-tooltip
          v-else
          open-delay="100"
          location="top"
          content-class="customTooltip"
        >
          <template #activator="{ props }">
            <span
              class="key-centered-title"
              v-bind="props"
            >{{ timeline.name }}</span>
          </template>
          <span>{{ timeline.name }}</span>
        </v-tooltip>
      </div>

      <div
        v-else-if="isEventTimeline(timeline)"
        class="key-section-body key-section-centered"
        :style="eventChartKeyStyle"
      >
        <v-tooltip
          open-delay="100"
          location="top"
          max-width="220"
          content-class="customTooltip"
        >
          <template #activator="{ props }">
            <span
              class="key-centered-title"
              v-bind="props"
            >{{ timeline.name }}</span>
          </template>
          <div class="key-tooltip-title">
            {{ timeline.name }}
          </div>
          <v-row
            v-for="item in uniqueFilterItems(getEventChartValues(timeline))"
            :key="item.value"
            density="compact"
            class="justify-center"
          >
            <span
              class="key-subitem"
              :style="{ color: item.color, border: `1px solid ${item.color}` }"
            >{{ item.value }}</span>
          </v-row>
        </v-tooltip>
      </div>

      <div
        v-else-if="timeline.type === 'filter'"
        class="key-section-body key-section-centered"
        :style="eventChartKeyStyle"
      >
        <v-tooltip
          v-if="getFilterTypeItems(timeline.name).length"
          open-delay="100"
          location="top"
          max-width="220"
          content-class="customTooltip"
        >
          <template #activator="{ props }">
            <span
              class="key-centered-title-row"
              v-bind="props"
            >
              <span>{{ timeline.name }}</span>
              <v-icon
                size="small"
                class="ml-1 key-info-icon"
              >mdi-information-outline</v-icon>
            </span>
          </template>
          <div class="key-tooltip-title">
            {{ timeline.name }}
          </div>
          <v-row
            v-for="item in getFilterTypeItems(timeline.name)"
            :key="item.value"
            density="compact"
            class="justify-center"
          >
            <span
              class="key-subitem"
              :style="{ color: item.color, border: `1px solid ${item.color}` }"
            >{{ item.value }}</span>
          </v-row>
        </v-tooltip>
        <v-tooltip
          v-else
          open-delay="100"
          location="top"
          content-class="customTooltip"
        >
          <template #activator="{ props }">
            <span
              class="key-centered-title"
              v-bind="props"
            >{{ timeline.name }}</span>
          </template>
          <span>{{ timeline.name }}</span>
        </v-tooltip>
      </div>

      <div
        v-else-if="timeline.type === 'swimlane'"
        ref="keyRef"
        class="key-section-body key-swimlane-body"
        :class="{
          'key-section-centered': !getSwimlaneEntries(timeline.name).length,
        }"
        :style="getSwimlaneEntries(timeline.name).length
          ? swimlaneBodyStyle
          : lineChartKeyStyle"
        @wheel.prevent
        @touchmove.prevent
      >
        <template v-if="getSwimlaneEntries(timeline.name).length">
          <v-tooltip
            v-for="([subKey, subItem]) in getSwimlaneEntries(timeline.name)"
            :key="`${subItem.name}`"
            open-delay="100"
            location="top"
            max-width="200"
            content-class="customTooltip"
          >
            <template #activator="{ props }">
              <div
                class="key-row key-swimlane-row"
                v-bind="props"
              >
                <div
                  class="key-item"
                  :style="getKeyRowStyle(subItem.color)"
                >
                  <span
                    v-if="getSwimlaneRowLabel(subKey, timeline.name, getTimelineByName(timeline.name, 'swimlane'))"
                    class="key-text"
                  >{{ getSwimlaneRowLabel(subKey, timeline.name, getTimelineByName(timeline.name, 'swimlane')) }}</span>
                </div>
              </div>
            </template>
            <div class="key-tooltip-title">
              {{ getSwimlaneTooltipTitle(subKey, timeline.name, getTimelineByName(timeline.name, 'swimlane')) }}
            </div>
            <div v-if="subItem.type === 'text'">
              <v-row
                v-for="subData in uniqueKeys(subItem.data, subItem.order)"
                :key="subData.value"
                density="compact"
                class="justify-center"
              >
                <span
                  class="key-subitem"
                  :style="{ color: subData.color, border: `1px solid ${subData.color}`, height: '20px' }"
                >
                  {{ subData.value }}</span>
              </v-row>
            </div>
            <div v-else>
              {{ getMinMax(subItem.data) }}
            </div>
          </v-tooltip>
        </template>
        <v-tooltip
          v-else
          open-delay="100"
          location="top"
          content-class="customTooltip"
        >
          <template #activator="{ props }">
            <span
              class="key-centered-title"
              v-bind="props"
            >{{ timeline.name }}</span>
          </template>
          <span>{{ timeline.name }}</span>
        </v-tooltip>
      </div>
    </template>

    <!-- Legacy single-view key -->
    <template v-else-if="legacyView">
      <div
        v-if="legacyKeyKind === 'detections'"
        class="key-section-body key-section-centered"
        :style="lineChartKeyStyle"
      >
        <v-tooltip
          open-delay="100"
          location="top"
          max-width="220"
          content-class="customTooltip"
        >
          <template #activator="{ props }">
            <span
              class="key-centered-title"
              v-bind="props"
            >Detections</span>
          </template>
          <div class="key-tooltip-title">
            Detections
          </div>
          <v-row
            v-for="item in getDetectionTypeItems"
            :key="item.name"
            density="compact"
            class="justify-center"
          >
            <span
              class="key-subitem"
              :style="{ color: item.color, border: `1px solid ${item.color}` }"
            >{{ item.name }}</span>
          </v-row>
        </v-tooltip>
      </div>
      <div
        v-else-if="legacyKeyKind === 'events'"
        class="key-section-body key-section-centered"
        :style="eventChartKeyStyle"
      >
        <v-tooltip
          open-delay="100"
          location="top"
          max-width="220"
          content-class="customTooltip"
        >
          <template #activator="{ props }">
            <span
              class="key-centered-title"
              v-bind="props"
            >Events</span>
          </template>
          <div class="key-tooltip-title">
            Events
          </div>
          <v-row
            v-for="item in uniqueFilterItems(eventChartData.values || [])"
            :key="item.value"
            density="compact"
            class="justify-center"
          >
            <span
              class="key-subitem"
              :style="{ color: item.color, border: `1px solid ${item.color}` }"
            >{{ item.value }}</span>
          </v-row>
        </v-tooltip>
      </div>
      <div
        v-else-if="legacyKeyKind === 'groups'"
        class="key-section-body key-section-centered"
        :style="eventChartKeyStyle"
      >
        <v-tooltip
          open-delay="100"
          location="top"
          max-width="220"
          content-class="customTooltip"
        >
          <template #activator="{ props }">
            <span
              class="key-centered-title"
              v-bind="props"
            >Groups</span>
          </template>
          <div class="key-tooltip-title">
            Groups
          </div>
          <v-row
            v-for="item in uniqueFilterItems(groupChartData.values || [])"
            :key="item.value"
            density="compact"
            class="justify-center"
          >
            <span
              class="key-subitem"
              :style="{ color: item.color, border: `1px solid ${item.color}` }"
            >{{ item.value }}</span>
          </v-row>
        </v-tooltip>
      </div>
      <div
        v-else-if="legacyKeyKind === 'graph'"
        class="key-section-body key-section-centered"
        :style="lineChartKeyStyle"
      >
        <v-tooltip
          v-if="getGraphAttributeItems(legacyView).length"
          open-delay="100"
          location="top"
          max-width="220"
          content-class="customTooltip"
        >
          <template #activator="{ props }">
            <span
              class="key-centered-title-row"
              v-bind="props"
            >
              <span>{{ legacyView }}</span>
              <v-icon
                size="small"
                class="ml-1 key-info-icon"
              >mdi-information-outline</v-icon>
            </span>
          </template>
          <div class="key-tooltip-title">
            {{ legacyView }}
          </div>
          <v-row
            v-for="item in getGraphAttributeItems(legacyView)"
            :key="item.name"
            density="compact"
            class="justify-center"
          >
            <span
              class="key-subitem"
              :style="{ color: item.color, border: `1px solid ${item.color}` }"
            >{{ item.name }}</span>
          </v-row>
        </v-tooltip>
        <v-tooltip
          v-else
          open-delay="100"
          location="top"
          content-class="customTooltip"
        >
          <template #activator="{ props }">
            <span
              class="key-centered-title"
              v-bind="props"
            >{{ legacyView }}</span>
          </template>
          <span>{{ legacyView }}</span>
        </v-tooltip>
      </div>
      <div
        v-else-if="legacyKeyKind === 'filter'"
        class="key-section-body key-section-centered"
        :style="eventChartKeyStyle"
      >
        <v-tooltip
          v-if="getFilterTypeItems(legacyView).length"
          open-delay="100"
          location="top"
          max-width="220"
          content-class="customTooltip"
        >
          <template #activator="{ props }">
            <span
              class="key-centered-title-row"
              v-bind="props"
            >
              <span>{{ legacyView }}</span>
              <v-icon
                size="small"
                class="ml-1 key-info-icon"
              >mdi-information-outline</v-icon>
            </span>
          </template>
          <div class="key-tooltip-title">
            {{ legacyView }}
          </div>
          <v-row
            v-for="item in getFilterTypeItems(legacyView)"
            :key="item.value"
            density="compact"
            class="justify-center"
          >
            <span
              class="key-subitem"
              :style="{ color: item.color, border: `1px solid ${item.color}` }"
            >{{ item.value }}</span>
          </v-row>
        </v-tooltip>
        <v-tooltip
          v-else
          open-delay="100"
          location="top"
          content-class="customTooltip"
        >
          <template #activator="{ props }">
            <span
              class="key-centered-title"
              v-bind="props"
            >{{ legacyView }}</span>
          </template>
          <span>{{ legacyView }}</span>
        </v-tooltip>
      </div>
      <div
        v-else-if="legacyKeyKind === 'swimlane'"
        ref="keyRef"
        class="key-section-body key-swimlane-body"
        :class="{
          'key-section-centered': !getLegacySwimlaneEntries(legacyView).length,
        }"
        :style="getLegacySwimlaneEntries(legacyView).length
          ? swimlaneBodyStyle
          : lineChartKeyStyle"
        @wheel.prevent
        @touchmove.prevent
      >
        <template v-if="getLegacySwimlaneEntries(legacyView).length">
          <v-tooltip
            v-for="([subKey, subItem]) in getLegacySwimlaneEntries(legacyView)"
            :key="`${subItem.name}`"
            open-delay="100"
            location="top"
            max-width="200"
            content-class="customTooltip"
          >
            <template #activator="{ props }">
              <div
                class="key-row key-swimlane-row"
                v-bind="props"
              >
                <div
                  class="key-item"
                  :style="getKeyRowStyle(subItem.color)"
                >
                  <span
                    v-if="getSwimlaneRowLabel(subKey, legacyView, legacySwimlaneData(legacyView))"
                    class="key-text"
                  >{{ getSwimlaneRowLabel(subKey, legacyView, legacySwimlaneData(legacyView)) }}</span>
                </div>
              </div>
            </template>
            <div class="key-tooltip-title">
              {{ getSwimlaneTooltipTitle(subKey, legacyView, legacySwimlaneData(legacyView)) }}
            </div>
            <div v-if="subItem.type === 'text'">
              <v-row
                v-for="subData in uniqueKeys(subItem.data, subItem.order)"
                :key="subData.value"
                density="compact"
                class="justify-center"
              >
                <span
                  class="key-subitem"
                  :style="{ color: subData.color, border: `1px solid ${subData.color}`, height: '20px' }"
                >
                  {{ subData.value }}</span>
              </v-row>
            </div>
            <div v-else>
              {{ getMinMax(subItem.data) }}
            </div>
          </v-tooltip>
        </template>
        <v-tooltip
          v-else
          open-delay="100"
          location="top"
          content-class="customTooltip"
        >
          <template #activator="{ props }">
            <span
              class="key-centered-title"
              v-bind="props"
            >{{ legacyView }}</span>
          </template>
          <span>{{ legacyView }}</span>
        </v-tooltip>
      </div>
    </template>
  </div>
</template>

<style scoped lang="scss">
.timeline-key-cell {
  flex-shrink: 0;
  background: black;
  color: white;
  border: 1px solid white;
  border-right: none;
  padding: 0 8px;
  font-size: 13px;
  font-weight: bolder;
  box-sizing: border-box;
}

.key-centered-title,
.key-centered-title-row {
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
  white-space: nowrap;
}

.key-centered-title-row {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  max-width: 100%;
  cursor: pointer;
}

.key-info-icon {
  flex-shrink: 0;
  opacity: 0.85;
}

.key-section-body {
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
}

.key-section-centered {
  align-items: center;
  justify-content: center;
}

.key-swimlane-body {
  overflow-y: auto;
  overflow-x: hidden;
  -webkit-user-select: none;
  -ms-user-select: none;
  user-select: none;
  -ms-overflow-style: none;
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }
}

.key-row {
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  flex-shrink: 0;
}

.key-swimlane-row {
  height: 30px;
  align-items: flex-start;
  justify-content: center;
}

.key-item {
  padding: 0 3px;
  width: 100%;
  text-align: center;
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;

  &:hover {
    cursor: pointer;
  }
}

.key-text {
  width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  line-height: 1;
  -webkit-user-select: none;
  -ms-user-select: none;
  user-select: none;
}

.customTooltip {
  background: black;
  border: 1px solid white;
  padding: 6px 8px 10px;
}

.key-tooltip-title {
  text-align: center;
  font-weight: bolder;
  margin-bottom: 4px;
  white-space: nowrap;
}

.key-subitem {
  width: 100%;
  padding: 0 3px;
  text-align: center;
}
</style>
