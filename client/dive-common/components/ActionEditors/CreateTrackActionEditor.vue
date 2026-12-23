<script lang="ts">
import {
  defineComponent, PropType, ref, Ref,
  watch,
} from 'vue';
import { EditAnnotationTypes } from 'vue-media-annotator/layers/';
import {
  CreateTrackAction,
  CREATE_TRACK_AFTER_SELECTION_OPTIONS,
  normalizeCreateTrackAfterSelection,
} from 'dive-common/use/useActions';

export default defineComponent({
  name: 'CreateTrackActionEditor',
  props: {
    action: {
      type: Object as PropType<CreateTrackAction>,
      required: true,
    },
  },
  emits: ['update:action', 'cancel'],
  setup(props, { emit }) {
    const geometryTypes: EditAnnotationTypes[] = ['Point', 'rectangle', 'Polygon', 'LineString', 'Time', 'Mask'];
    const localAction = ref({
      ...props.action,
      selectTrackAfter: normalizeCreateTrackAfterSelection(props.action.selectTrackAfter),
    });
    const editableTypeListEnabled = ref(!!props.action.editableTypeList?.length);
    const editableTypeList: Ref<string> = ref((props.action.editableTypeList || []).join(', '));
    watch(editableTypeList, () => {
      localAction.value.editableTypeList = editableTypeList.value.split(',').map((type) => type.trim());
    });
    const afterSelectionOptions = CREATE_TRACK_AFTER_SELECTION_OPTIONS;
    const cancel = () => {
      emit('cancel');
    };
    const save = () => {
      emit('update:action', localAction.value);
    };
    return {
      localAction,
      geometryTypes,
      editableTypeList,
      editableTypeListEnabled,
      afterSelectionOptions,
      cancel,
      save,
    };
  },
});
</script>

<template>
  <div
    data-testid="action-editor-create-track"
    class="ma-2 action-editor"
  >
    <v-card>
      <v-card-title>Edit: Create Track Action</v-card-title>
      <v-card-text>
        <v-select
          v-model="localAction.geometryType"
          :items="geometryTypes"
          label="Geometry Type"
          variant="outlined"
          density="compact"
        />
        <v-alert
          v-if="localAction.geometryType === 'Mask'"
          type="info"
          density="compact"
          variant="outlined"
          class="mt-2"
        >
          Opens mask editing on a new track. Users must click Save in the mask toolbar to commit;
          pressing ESC without saving removes an empty track.
        </v-alert>

        <!-- Editable Type Toggle -->
        <v-row density="compact" class="align-center justify-center">
          <v-switch
            v-model="localAction.editableType"
            label="Editable Type"
            class="mt-2 mr-2"
          />
          <v-tooltip
            open-delay="200"
            location="bottom"
          >
            <template #activator="{ props }">
              <v-icon class="mb-3" v-bind="props">
                mdi-help-circle
              </v-icon>
            </template>
            <span>This enables a popup that will ask the user what type of track they want to create.  The Title and Text are the information displayed to the user</span>
          </v-tooltip>
          <v-spacer />
        </v-row>

        <!-- Editable Title and Text (Shown if Editable Type is On) -->
        <v-text-field
          v-if="localAction.editableType"
          v-model="localAction.editableTitle"
          label="Editable Title"
          variant="outlined"
          density="compact"
        />

        <v-textarea
          v-if="localAction.editableType"
          v-model="localAction.editableText"
          label="Editable Text"
          variant="outlined"
          density="compact"
        />

        <v-row density="compact" class="align-center justify-center">
          <v-switch
            v-model="editableTypeListEnabled"
            label="Type List"
            class="mt-2 mr-2"
          />
          <v-tooltip
            open-delay="200"
            location="bottom"
          >
            <template #activator="{ props }">
              <v-icon class="mb-3" v-bind="props">
                mdi-help-circle
              </v-icon>
            </template>
            <span>Provide a comma separate list of types that can be used</span>
          </v-tooltip>
          <v-spacer />
        </v-row>

        <v-text-field
          v-if="editableTypeListEnabled"
          v-model="editableTypeList"
          label="Type List"
          details="Comma separated list of types"
          variant="outlined"
          density="compact"
        />

        <div class="text-title-small mt-3 mb-1">
          After track creation
        </div>
        <v-radio-group
          v-model="localAction.selectTrackAfter"
          density="compact"
          hide-details
          class="mt-0"
        >
          <v-radio
            v-for="option in afterSelectionOptions"
            :key="option.value"
            :label="option.label"
            :value="option.value"
          />
        </v-radio-group>
      </v-card-text>
      <v-card-actions>
        <v-row density="compact">
          <v-spacer />
          <v-btn class="mx-2" @click="cancel">
            Cancel
          </v-btn>
          <v-btn
            color="primary"
            class="mx-2"
            @click="save"
          >
            Save
          </v-btn>
        </v-row>
      </v-card-actions>
    </v-card>
  </div>
</template>

<style scoped>
.action-editor {
  width: 100%;
  border: 1px solid gray;
}
</style>
