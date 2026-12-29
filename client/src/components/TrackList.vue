<script lang="ts">
import {
  defineComponent, reactive, computed, Ref,
} from 'vue';

import { usePrompt } from 'dive-common/vue-utilities/prompt-service';
import { AnnotationId } from 'vue-media-annotator/BaseAnnotation';
import { UISettingsKey } from 'vue-media-annotator/ConfigurationManager';

import {
  useEditingMode,
  useHandler,
  useSelectedTrackId,
  useTrackFilters,
  useTime,
  useReadOnlyMode,
  useTrackStyleManager,
  useMultiSelectList,
  useCameraStore,
  useConfiguration,
} from '../provides';
import type Track from '../track';
import useVirtualScrollTo from '../use/useVirtualScrollTo';
import TrackItem from './TrackItem.vue';

/* Magic numbers involved in height calculation */
const TrackListHeaderHeight = 52;

export default defineComponent({
  name: 'TrackList',

  components: { TrackItem },

  props: {
    newTrackMode: {
      type: String,
      required: true,
    },
    newTrackType: {
      type: String,
      required: true,
    },
    lockTypes: {
      type: Boolean,
      default: false,
    },
    hotkeysDisabled: {
      type: Boolean,
      required: true,
    },
    height: {
      type: Number,
      default: 420,
    },
  },

  setup(props) {
    const { prompt } = usePrompt();
    const readOnlyMode = useReadOnlyMode();
    const trackFilters = useTrackFilters();
    const allTypesRef = trackFilters.allTypes;
    const checkedTrackIdsRef = trackFilters.checkedIDs;
    const editingModeRef = useEditingMode();
    const selectedTrackIdRef = useSelectedTrackId();
    const configMan = useConfiguration();
    const getUISetting = (key: UISettingsKey) => (configMan.getUISetting(key));

    const cameraStore = useCameraStore();
    const filteredTracksRef = trackFilters.filteredAnnotations;
    const typeStylingRef = useTrackStyleManager().typeStyling;
    const { frame: frameRef } = useTime();
    const multiSelectList = useMultiSelectList();
    const {
      trackSelectNext, trackSplit, removeTrack, trackAdd,
    } = useHandler();

    const data = reactive({
      itemHeight: 70, // in pixelx
      settingsActive: false,
    });

    const virtualListItems = computed(() => {
      const selectedTrackId = selectedTrackIdRef.value;
      const multiSelect = multiSelectList.value;
      const checkedTrackIds = checkedTrackIdsRef.value;
      const editingMode = editingModeRef.value;
      const allTypes = allTypesRef.value;
      return filteredTracksRef.value.map((filtered) => ({
        filteredTrack: filtered,
        selectedTrackId,
        checkedTrackIds,
        multiSelect,
        editingTrack: !!editingMode,
        allTypes,
      }));
    });

    const newTrackColor: Ref<string> = computed(() => {
      if (props.newTrackType !== 'unknown') {
        return typeStylingRef.value.color(props.newTrackType);
      }
      // Return default color
      return '';
    });

    const getAnnotation = (id: AnnotationId) => cameraStore.getAnyPossibleTrack(id);

    const virtualScroll = useVirtualScrollTo({
      itemHeight: data.itemHeight,
      getAnnotation,
      filteredListRef: filteredTracksRef,
      selectedIdRef: selectedTrackIdRef,
      multiSelectList,
      selectNext: trackSelectNext,
    });

    function getItemProps(item: typeof virtualListItems.value[number]) {
      const confidencePair = item.filteredTrack.annotation.getType(
        item.filteredTrack.context.confidencePairIndex,
      );
      const trackType = confidencePair[0];
      const selected = item.selectedTrackId === item.filteredTrack.annotation.id;
      return {
        trackType,
        track: item.filteredTrack.annotation as Track,
        inputValue: item.checkedTrackIds.includes(item.filteredTrack.annotation.id),
        selected,
        secondarySelected: item.multiSelect.includes(item.filteredTrack.annotation.id),
        editing: selected && item.editingTrack,
        color: typeStylingRef.value.color(trackType),
      };
    }

    async function multiDelete() {
      const tracksDisplayed: number[] = [];
      const text = ['Do you want to delete the following tracks:'];
      let count = 0;
      const limit = 20;
      virtualListItems.value.forEach((item) => {
        if (item.checkedTrackIds.includes(item.filteredTrack.annotation.id)) {
          if (count < limit) {
            text.push(item.filteredTrack.annotation.trackId.toString());
          }
          tracksDisplayed.push(item.filteredTrack.annotation.id);
          count += 1;
        }
      });
      if (count >= limit) {
        text.push(`And ${count - limit} more tracks...`);
      }

      const result = await prompt({
        title: 'Confirm',
        text,
        confirm: true,
      });
      if (result) {
        removeTrack(tracksDisplayed, true);
      }
    }

    const mouseTrap = computed(() => {
      const disabled = props.hotkeysDisabled;
      return [
        {
          bind: 'up',
          handler: (el: HTMLElement, event: KeyboardEvent) => {
            if (getUISetting('UISelection')) {
              virtualScroll.scrollPreventDefault(el, event, 'up');
            }
          },
          disabled,
        },
        {
          bind: 'down',
          handler: (el: HTMLElement, event: KeyboardEvent) => {
            if (getUISetting('UISelection')) {
              virtualScroll.scrollPreventDefault(el, event, 'down');
            }
          },
          disabled,
        },
        {
          bind: 'del',
          handler: () => {
            if (!readOnlyMode.value && selectedTrackIdRef.value !== null && getUISetting('UIEditing')) {
              removeTrack([selectedTrackIdRef.value]);
            }
          },
          disabled,
        },
        {
          bind: 'x',
          handler: () => !readOnlyMode.value
          && trackSplit(selectedTrackIdRef.value, frameRef.value),
          disabled,
        },
      ];
    });

    const virtualHeight = computed(() => props.height - TrackListHeaderHeight);

    return {
      allTypes: allTypesRef,
      data,
      getItemProps,
      mouseTrap,
      newTrackColor,
      filteredTracks: filteredTracksRef,
      readOnlyMode,
      trackAdd,
      virtualHeight,
      virtualListItems,
      virtualList: virtualScroll.virtualList,
      multiDelete,
      getUISetting,
    };
  },
});
</script>

<template>
  <div data-testid="tracklist" class="d-flex flex-column">
    <div data-testid="tracklist-header" class="flex-grow-1 trackHeader px-2">
      <v-container class="py-2 px-3">
        <v-row data-testid="tracklist-toolbar" class="align-center">
          Tracks ({{ filteredTracks.length }})
          <v-spacer />
          <v-menu
            v-if="getUISetting('UIEditing')"
            v-model="data.settingsActive"
            :close-on-content-click="false"
            location="bottom"
            :offset="28"
          >
            <template #activator="{ props }">
              <v-btn
                data-testid="tracklist-settings-btn"
                icon
                size="small"
                class="mr-2"

                v-bind="props"
              >
                <v-icon
                  size="small"
                  :color="data.settingsActive ? 'accent' : 'default'"
                >
                  mdi-cog
                </v-icon>
              </v-btn>
            </template>
            <slot
              v-if="data.settingsActive"
              name="settings"
            />
          </v-menu>
          <v-tooltip
            v-if="getUISetting('UIEditing')"
            open-delay="100"
            location="bottom"
          >
            <template #activator="{ props }">
              <v-btn
                data-testid="tracklist-delete-btn"
                :disabled="filteredTracks.length === 0 || readOnlyMode"
                icon
                size="small"
                class="mr-2"
                v-bind="props"
                @click="multiDelete()"
              >
                <v-icon
                  size="small"
                  color="error"
                >
                  mdi-delete
                </v-icon>
              </v-btn>
            </template>
            <span>Delete visible items</span>
          </v-tooltip>
          <v-tooltip
            v-if="getUISetting('UIEditing')"
            open-delay="200"
            location="bottom"
            max-width="200"
          >
            <template #activator="{ props }">
              <v-btn
                data-testid="tracklist-add-btn"
                :disabled="readOnlyMode"
                variant="outlined"
                size="x-small"
                class="mr-2"
                :color="newTrackColor"
                v-bind="props"
                @click="trackAdd()"
              >
                <v-icon size="small">
                  mdi-plus
                </v-icon>
                {{ newTrackMode }}
              </v-btn>
            </template>
            <span>Default Type: {{ newTrackType }}</span>
          </v-tooltip>
        </v-row>
      </v-container>
    </div>
    <datalist id="allTypesOptions">
      <option
        v-for="type in allTypes"
        :key="type"
        :value="type"
      >
        {{ type }}
      </option>
    </datalist>
    <v-virtual-scroll
      ref="virtualList"
      v-mousetrap="mouseTrap"
      data-testid="tracklist-rows"
      class="tracks"
      :items="virtualListItems"
      :item-height="data.itemHeight"
      :height="virtualHeight"
    >
      <template #default="{ item, index }">
        <track-item
          :data-testid="'tracklist-row-' + index"
          v-bind="getItemProps(item)"
          :lock-types="lockTypes"
          @seek="$emit('track-seek', $event)"
        />
      </template>
    </v-virtual-scroll>
  </div>
</template>

<style lang="scss">
.strcoller {
  height: 100%;
}
.trackHeader{
  display: flex;
  align-items: center;
  min-height: 48px;
  font-size: 14px;
}
.tracks {
  overflow-y: auto;
  overflow-x: hidden;

  .v-selection-control .v-label {
    white-space: pre-wrap;
  }
}
</style>
