<script lang="ts">
import {
  computed,
  defineComponent,
  Ref,
  ref,
} from 'vue';
import { flatten } from 'lodash';
import {
  useSelectedTrackId,
  useEditingMode,
  useHandler,
  useTrackFilters,
  useAttributes,
  useMultiSelectList,
  useTime,
  useReadOnlyMode,
  useTrackStyleManager,
  useEditingGroupId,
  useGroupFilterControls,
  useCameraStore,
  useSelectedCamera,
  useConfiguration,
} from 'vue-media-annotator/provides';
import { Attribute } from 'vue-media-annotator/use/AttributeTypes';
import TrackItem from 'vue-media-annotator/components/TrackItem.vue';
import TooltipBtn from 'vue-media-annotator/components/TooltipButton.vue';
import TypePicker from 'vue-media-annotator/components/TypePicker.vue';
import RangeEditor from 'vue-media-annotator/components/RangeEditor.vue';

import AttributeInput from 'dive-common/components/Attributes/AttributeInput.vue';
import AttributeEditor from 'dive-common/components/Attributes/AttributeEditor.vue';
import AttributeSubsection from 'dive-common/components/Attributes/AttributesSubsection.vue';
import ConfidenceSubsection from 'dive-common/components/ConfidenceSubsection.vue';
import { UISettingsKey } from 'vue-media-annotator/ConfigurationManager';

export default defineComponent({
  components: {
    AttributeInput,
    TrackItem,
    AttributeEditor,
    AttributeSubsection,
    ConfidenceSubsection,
    RangeEditor,
    TooltipBtn,
    TypePicker,
  },
  props: {
    lockTypes: {
      type: Boolean,
      default: false,
    },
    width: {
      type: Number,
      default: 300,
    },
    hotkeysDisabled: {
      type: Boolean,
      required: true,
    },
  },
  setup(props) {
    const readOnlyMode = useReadOnlyMode();
    const attributes = useAttributes();
    const configMan = useConfiguration();
    const getUISetting = (key: UISettingsKey) => (configMan.getUISetting(key));
    const editingAttribute: Ref<Attribute | null> = ref(null);
    const editingError: Ref<string | null> = ref(null);
    const editingModeRef = useEditingMode();
    const typeStylingRef = useTrackStyleManager().typeStyling;
    const allTypesRef = useTrackFilters().allTypes;
    const cameraStore = useCameraStore();
    const multiCam = ref(cameraStore.camMap.value.size > 1);
    const selectedCamera = useSelectedCamera();
    const { allTypes: allGroupTypesRef } = useGroupFilterControls();
    const multiSelectList = useMultiSelectList();
    const multiSelectInProgress = computed(() => multiSelectList.value.length > 0);
    const {
      trackSelectNext, trackSplit, removeTrack, unstageFromMerge,
      setAttribute, deleteAttribute, removeGroup, toggleMerge,
    } = useHandler();

    //Edit/Set single value by clicking
    const editIndividual: Ref<Attribute | null> = ref(null);

    const { frame: frameRef } = useTime();
    const selectedTrackIdRef = useSelectedTrackId();
    const editingGroupIdRef = useEditingGroupId();
    const groupStoreRef = computed(
      () => cameraStore.camMap.value.get(selectedCamera.value)?.groupStore,
    );
    const editingGroup = computed(() => {
      const editingGroupId = editingGroupIdRef.value;
      if (editingGroupId !== null) {
        if (groupStoreRef.value) {
          return groupStoreRef.value.get(editingGroupId);
        }
      }
      return null;
    });

    const selectedTrackList = computed(() => {
      if (multiSelectList.value.length > 0) {
        return multiSelectList.value.map(
          (trackId) => cameraStore.getTrack(trackId, selectedCamera.value),
        );
      }
      if (selectedTrackIdRef.value !== null) {
        return [cameraStore.getAnyTrack(selectedTrackIdRef.value)];
      }
      return [];
    });

    function setEditIndividual(attribute: Attribute | null) {
      editIndividual.value = attribute;
    }
    function resetEditIndividual(event: MouseEvent) {
      // Only reset if not clicking on a v-input object
      if (editIndividual.value) {
        const path = event.composedPath() as HTMLElement[];
        const inputs = ['INPUT', 'SELECT'];
        if (
          path.find(
            (item: HTMLElement) => (item.classList && item.classList.contains('v-input'))
              || inputs.includes(item.nodeName),
          )
        ) {
          return;
        }
        editIndividual.value = null;
      }
    }

    async function closeEditor() {
      editingAttribute.value = null;
      editingError.value = null;
    }

    function addAttribute(type: 'Track' | 'Detection') {
      //TS doesn't understand
      const belongs = type.toLowerCase() as 'track' | 'detection';
      editingAttribute.value = {
        belongs,
        datatype: 'text',
        name: `New${type}Attribute`,
        key: '',
      };
    }
    function editAttribute(attribute: Attribute) {
      editingAttribute.value = attribute;
    }
    async function saveAttributeHandler({ data, oldAttribute, close }: {
      oldAttribute?: Attribute;
      data: Attribute;
      close: boolean;
    }) {
      editingError.value = null;
      if (!oldAttribute && attributes.value.some((attribute) => (
        attribute.name === data.name
        && attribute.belongs === data.belongs))) {
        editingError.value = 'Attribute with that name exists';
        return;
      }

      try {
        await setAttribute({ data, oldAttribute });
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      } catch (err: any) {
        editingError.value = err.message;
      }
      if (!editingError.value && close) {
        closeEditor();
      }
    }
    async function deleteAttributeHandler(data: Attribute) {
      editingError.value = null;
      try {
        await deleteAttribute({ data });
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      } catch (err: any) {
        editingError.value = err.message;
      }
      if (!editingError.value) {
        closeEditor();
      }
    }

    const mouseTrap = computed(() => {
      const disabled = props.hotkeysDisabled;
      return [
        {
          bind: 'up',
          handler: () => {
            trackSelectNext(-1);
          },
          disabled,
        },
        {
          bind: 'down',
          handler: () => {
            trackSelectNext(1);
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

    return {
      selectedTrackIdRef,
      editingGroupIdRef,
      editingGroup,
      readOnlyMode,
      multiCam,
      /* Attributes */
      attributes,
      /* Editing */
      editingAttribute,
      saveAttributeHandler,
      deleteAttributeHandler,
      editingError,
      editIndividual,
      frameRef,
      /* Selected */
      selectedTrackList,
      multiSelectList,
      multiSelectInProgress,
      /* Update functions */
      closeEditor,
      editAttribute,
      addAttribute,
      editingModeRef,
      typeStylingRef,
      allTypesRef,
      allGroupTypesRef,
      setEditIndividual,
      resetEditIndividual,
      mouseTrap,
      flatten,
      removeGroup,
      toggleMerge,
      unstageFromMerge,
      getUISetting,
    };
  },
});
</script>

<template>
  <div
    v-mousetrap="mouseTrap"
    data-testid="trackdetails"
    :style="{ width: `${width}px` }"
    class="d-flex flex-column fill-height overflow-hidden"
    @click="resetEditIndividual"
  >
    <div
      data-testid="trackdetails-header"
      class="pl-2 py-2 text-body-medium"
    >
      {{ multiSelectInProgress
        ? (editingGroupIdRef !== null ? 'Editing Group' : 'Merge Candidates')
        : 'Track Editor'
      }}
    </div>
    <div
      v-if="!selectedTrackList.length"
      data-testid="trackdetails-empty"
      class="ml-4 text-body-medium text-body-small "
    >
      <p>No track or group selected.</p>
      <p>
        This panel is used for:
        <ul>
          <li>Setting attributes on tracks and keyframes</li>
          <li v-if="getUISetting('UITrackMerge')">
            Merging several tracks together
          </li>
          <li>Viewing and managing class types and confidence values</li>
          <li v-if="!multiCam">
            Creating and editing track groups
          </li>
        </ul>
      </p>
      <p>Select a track or group to populate this editor.</p>
      <span
        style="text-decoration: underline; cursor: pointer;"
        @click="$emit('back')"
      >
        ← back to track list (press `a` to toggle)
      </span>
    </div>
    <template v-else>
      <div
        v-if="getUISetting('UIGroupManager') && editingGroup && !multiCam"
        data-testid="trackdetails-group"
        class="px-2"
      >
        <div class="d-flex">
          <span class="trackNumber">{{ editingGroup.id }}</span>
          <v-spacer />
          <div data-testid="trackdetails-group-type">
            <TypePicker
              :model-value="editingGroup.getType()[0]"
              :all-types="allGroupTypesRef"
              :read-only-mode="readOnlyMode"
              data-list-source="allGroupTypesOptions"
              @update:model-value="editingGroup.setType($event)"
            />
          </div>
        </div>
        <RangeEditor
          v-model:begin="editingGroup.begin"
          v-model:end="editingGroup.end"
          :frame="frameRef"
          disabled
          class="my-2 input-box px-0"
        />
        <v-btn
          data-testid="trackdetails-group-delete-btn"
          color="error"
          :disabled="readOnlyMode"
          variant="flat"
          block
          size="x-small"
          @click="removeGroup([editingGroup.id])"
        >
          <v-icon
            size="small"
            class="pr-1"
          >
            mdi-delete
          </v-icon>
          <v-spacer />
          Delete Group
        </v-btn>
        <v-btn
          data-testid="trackdetails-group-cancel-btn"
          color="secondary"
          class="mt-2"
          :disabled="readOnlyMode"
          variant="flat"
          block
          size="x-small"
          @click="toggleMerge"
        >
          <v-icon
            size="small"
            class="pr-1"
          >
            mdi-close
          </v-icon>
          <v-spacer />
          Cancel (esc)
        </v-btn>
        <div class="pl-0 py-2 text-body-medium">
          Group Members:
        </div>
      </div>
      <datalist id="allTypesOptions">
        <option
          v-for="type in allTypesRef"
          :key="type"
          :value="type"
        >
          {{ type }}
        </option>
      </datalist>
      <div
        v-if="getUISetting('UITrackBrowser')"
        data-testid="trackdetails-tracks"
        :class="{ 'multi-select-list': true, unlimited: editingGroup !== null }"
        class="track-details"
      >
        <v-card
          v-for="(track, index) in selectedTrackList"
          :key="track.trackId"
          :data-testid="'trackdetails-track-' + index"
          class="mx-2 mb-2"
          border
          variant="flat"
        >
          <div class="d-flex align-center">
            <TrackItem
              :solo="true"
              :merging="multiSelectInProgress"
              :track="track"
              :track-type="track.confidencePairs[0][0]"
              :selected="selectedTrackIdRef === track.id"
              :secondary-selected="true"
              :editing="!!editingModeRef"
              :input-value="true"
              :color="typeStylingRef.color(track.confidencePairs[0][0])"
              :lock-types="lockTypes"
              class="flex-grow-1"
              @seek="$emit('track-seek', $event)"
            />
            <tooltip-btn
              v-if="multiSelectInProgress && !multiCam"
              icon="mdi-close"
              :tooltip-text="editingGroup ? 'Remove from group' : 'Remove from merge candidates'"
              :disabled="(editingGroup && selectedTrackList.length === 1) || readOnlyMode"
              @click="unstageFromMerge([track.trackId])"
            />
          </div>
          <template v-if="editingGroup && !multiCam">
            <RangeEditor
              v-for="(range, idx) in editingGroup.members[track.id].ranges"
              :key="`rangeEditor-${editingGroup.id}-${track.revision}-${idx}`"
              :frame="frameRef"
              :begin="range[0]"
              :end="range[1]"
              :disabled="readOnlyMode"
              :last="idx === (editingGroup.members[track.id].ranges.length - 1)"
              :min="track.begin"
              :max="track.end"
              @update:begin="editingGroup.setMemberRange(
                track.id, idx, [$event, range[1]])"
              @update:end="editingGroup.setMemberRange(
                track.id, idx, [range[0], $event])"
              @click:begin="editingGroup.setMemberRange(
                track.id, idx, [frameRef, range[1]])"
              @click:end="editingGroup.setMemberRange(
                track.id, idx, [range[0], frameRef])"
              @click:add-range="editingGroup.addMemberRange(
                track.id, idx + 1, [frameRef, range[1]])"
              @click:remove-range="editingGroup.removeMemberRange(
                track.id, idx)"
            />
          </template>
        </v-card>
      </div>
      <div
        data-testid="trackdetails-actions"
        class="d-flex flex-column"
      >
        <v-btn
          v-if="getUISetting('UITrackMerge') && !multiSelectInProgress && !multiCam"
          data-testid="trackdetails-merge-btn"
          color="primary-lighten-1"
          class="mx-2 mb-2 flex-grow-1"
          :disabled="readOnlyMode"
          variant="flat"
          size="x-small"
          @click="$emit('toggle-merge')"
        >
          <v-icon
            size="small"
            class="pr-1"
          >
            mdi-call-merge
          </v-icon>
          <v-spacer />
          Begin Track Merge (m)
        </v-btn>
        <v-btn
          v-if="getUISetting('UIGroupManager') && !multiSelectInProgress && !multiCam"
          data-testid="trackdetails-create-group-btn"
          color="primary-darken-1"
          class="mx-2 mb-2 flex-grow-1"
          :disabled="readOnlyMode"
          variant="flat"
          size="x-small"
          @click="$emit('create-group')"
        >
          <v-icon
            size="small"
            class="pr-1"
          >
            mdi-group
          </v-icon>
          <v-spacer />
          Create New Group from Track (g)
        </v-btn>
        <v-btn
          v-if="multiSelectInProgress && (editingGroupIdRef === null)"
          data-testid="trackdetails-commit-merge-btn"
          color="primary-lighten-1"
          size="x-small"
          variant="flat"
          :disabled="multiSelectList.length < 2"
          class="mx-2 mb-2 flex-grow-1"
          @click="$emit('commit-merge')"
        >
          <v-icon
            class="pr-1"
            size="small"
          >
            mdi-call-merge
          </v-icon>
          <v-icon
            class="pr-1"
            size="small"
          >
            mdi-check
          </v-icon>
          <v-spacer />
          Commit Merge (shift+m)
        </v-btn>
        <v-btn
          v-if="multiSelectInProgress && (editingGroupIdRef === null)"
          data-testid="trackdetails-abort-merge-btn"
          color="error"
          class="mx-2 mb-2 flex-grow-1"
          :disabled="readOnlyMode"
          variant="flat"
          size="x-small"
          @click="$emit('toggle-merge')"
        >
          <v-spacer />
          Abort (esc)
        </v-btn>
      </div>
      <confidence-subsection
        v-if="getUISetting('UIConfidencePairs') && editingGroupIdRef === null"
        style="max-height:33vh;"
        :confidence-pairs="
          flatten(selectedTrackList.map((t) => t.confidencePairs)).sort((a, b) => b[1] - a[1])
        "
        :disabled="selectedTrackList.length > 1"
        @set-type="selectedTrackList[0].setType($event)"
      />
      <attribute-subsection
        v-if="getUISetting('UITrackAttributes') && !multiSelectInProgress"
        mode="Track"
        :attributes="attributes"
        :edit-individual="editIndividual"
        @edit-attribute="editAttribute($event)"
        @set-edit-individual="setEditIndividual($event)"
        @add-attribute="addAttribute"
      />
      <attribute-subsection
        v-if="getUISetting('UIDetectionAttributes') && !multiSelectInProgress"
        mode="Detection"
        :attributes="attributes"
        :edit-individual="editIndividual"
        @edit-attribute="editAttribute($event)"
        @set-edit-individual="setEditIndividual($event)"
        @add-attribute="addAttribute"
      />
    </template>
    <v-spacer />
    <v-dialog
      :model-value="editingAttribute != null"
      max-width="800"
      @click:outside="closeEditor"
      @keydown.esc.stop="closeEditor"
    >
      <attribute-editor
        v-if="editingAttribute != null"
        :selected-attribute="editingAttribute"
        :all-attributes="attributes"
        :error="editingError || undefined"
        @close="closeEditor"
        @save="saveAttributeHandler"
        @delete="deleteAttributeHandler"
      />
    </v-dialog>
  </div>
</template>

<style lang="scss" scoped>
@import 'vue-media-annotator/components/styles/common.scss';
.track-details {
  min-height: 85px;
}
.multi-select-list {
  overflow-y: auto;
  max-height: 50vh;

  &.unlimited {
    max-height: initial;
  }
}
</style>
