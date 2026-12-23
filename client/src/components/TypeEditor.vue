<script lang="ts">
import {
  defineComponent, PropType, reactive, toRef, watch,
} from 'vue';

import { usePrompt } from 'dive-common/vue-utilities/prompt-service';

import TrackFilterControls from '../TrackFilterControls';
import BaseFilterControls from '../BaseFilterControls';
import type Group from '../Group';
import type StyleManager from '../StyleManager';
import type Track from '../track';
import { useCameraStore, useReadOnlyMode } from '../provides';

export default defineComponent({
  name: 'TypeEditor',

  props: {
    selectedType: {
      type: String,
      required: true,
    },
    filterControls: {
      type: Object as PropType<BaseFilterControls<Track | Group>>,
      required: true,
    },
    styleManager: {
      type: Object as PropType<StyleManager>,
      required: true,
    },
    group: {
      type: Boolean,
      default: false,
    },
  },

  setup(props, { emit }) {
    const typeStylingRef = props.styleManager.typeStyling;
    const trackFilters = props.filterControls;
    const usedTypesRef = trackFilters.usedTypes;
    const readOnlyMode = useReadOnlyMode();
    const cameraStore = useCameraStore();
    const { prompt } = usePrompt();

    const data = reactive({
      selectedColor: '',
      selectedType: '',
      editingType: '',
      editingColor: '',
      editingThickness: 5,
      editingFill: false,
      editingOpacity: 1.0,
      editingShowLabel: true,
      editingShowConfidence: true,
      valid: true,
    });

    function acceptChanges() {
      if (data.editingType !== data.selectedType) {
        const updatedTypeObj = {
          currentType: data.selectedType,
          newType: data.editingType,
        };
        trackFilters.updateTypeName(updatedTypeObj);
        if (trackFilters instanceof TrackFilterControls) {
          cameraStore.changeTrackTypes(updatedTypeObj);
        }
      }
      props.styleManager.updateTypeStyle({
        type: data.editingType,
        value: {
          color: data.editingColor,
          strokeWidth: data.editingThickness,
          fill: data.editingFill,
          opacity: data.editingOpacity,
          showLabel: data.editingShowLabel,
          showConfidence: data.editingShowConfidence,
        },
      });
      emit('close');
    }

    async function clickDeleteType(type: string) {
      const text = `Do you want to delete this empty Type: ${type}`;
      const result = await prompt({
        title: 'Confirm',
        text,
        confirm: true,
      });
      if (result) {
        trackFilters.deleteType(type);
        emit('close');
      }
    }

    function init() {
      data.selectedType = props.selectedType;
      data.editingType = props.selectedType;
      data.editingColor = typeStylingRef.value.color(props.selectedType);
      data.editingThickness = typeStylingRef.value.strokeWidth(props.selectedType);
      data.editingFill = typeStylingRef.value.fill(props.selectedType);
      data.editingOpacity = typeStylingRef.value.opacity(props.selectedType);
      const labelSettings = typeStylingRef.value.labelSettings(props.selectedType);
      data.editingShowConfidence = labelSettings.showConfidence;
      data.editingShowLabel = labelSettings.showLabel;
    }
    watch(toRef(props, 'selectedType'), init);
    init();

    return {
      data,
      usedTypesRef,
      readOnlyMode,
      acceptChanges,
      clickDeleteType,
    };
  },
});
</script>

<template>
  <div
    data-testid="typelist-editor"
    class="type-edit"
  >
    <v-card>
      <v-card-title
        data-testid="typelist-editor-title"
        class="d-flex align-center"
      >
        Editing Type
        <v-spacer />
        <v-btn
          icon
          size="small"
          color="white"
          variant="text"
          @click="$emit('close')"
        >
          <v-icon
            size="small"
          >
            mdi-close
          </v-icon>
        </v-btn>
      </v-card-title>
      <v-card-subtitle class="my-0 py-0">
        <v-container class="py-0">
          <v-row>
            {{ data.selectedType }}
          </v-row>
        </v-container>
      </v-card-subtitle>
      <v-card-text>
        <v-form v-model="data.valid">
          <v-row>
            <v-col
              class="py-0"
              data-testid="typelist-editor-name"
            >
              <v-text-field
                v-model="data.editingType"
                :disabled="readOnlyMode"
                :label="readOnlyMode ? 'Type Name (disabled in ReadOnly Mode)' : 'Type Name'"
                hide-details
              />
            </v-col>
          </v-row>
          <v-row v-if="!group">
            <v-col>
              <v-checkbox
                v-model="data.editingShowLabel"
                class="type-editor-checkbox"
                label="Show Label"
                density="compact"
                hide-details
              />
              <v-checkbox
                v-model="data.editingShowConfidence"
                class="type-editor-checkbox"
                label="Show Confidence"
                density="compact"
                hide-details
              />
            </v-col>
          </v-row>

          <v-row class="align-center">
            <v-col data-testid="typelist-editor-thickness">
              <v-text-field
                v-model="data.editingThickness"
                type="number"
                :rules="[
                  val => val >= 0 || 'Must be >= 0',
                ]"
                required
                hide-details
                label="Box Border Thickness"
              />
            </v-col>
            <v-col>
              <v-checkbox
                v-model="data.editingFill"
                label="Fill"
                density="compact"
                hint="Toggle Box Shading"
                persistent-hint
              />
            </v-col>
          </v-row>
          <v-row>
            <v-col data-testid="typelist-editor-opacity">
              <v-slider
                v-model="data.editingOpacity"
                :label="`${data.editingOpacity.toFixed(2)}`"
                min="0.0"
                max="1.0"
                step="0.01"
                hint="Border & Fill Opacity"
                class="pr-3"
                persistent-hint
              />
            </v-col>
          </v-row>
          <v-row
            density="compact"
            class="align-center"
          >
            <v-col class="mx-2" data-testid="typelist-editor-color">
              <v-color-picker
                v-model="data.editingColor"
                hide-inputs
              />
            </v-col>
          </v-row>
        </v-form>
      </v-card-text>
      <v-card-actions data-testid="typelist-editor-actions" class="">
        <v-tooltip
          v-if="!group"
          open-delay="100"
          location="bottom"
          :color="usedTypesRef.includes(data.selectedType) ? 'error' : ''"
        >
          <template #activator="{ props }">
            <div v-bind="props">
              <v-btn
                class="hover-show-child"
                :disabled="usedTypesRef.includes(data.selectedType)"
                size="small"
                color="error"
                @click="clickDeleteType(data.selectedType)"
              >
                Delete Type
              </v-btn>
            </div>
          </template>
          <span
            class="ma-0 pa-1"
          >
            Only types without any annotations can be deleted.
          </span>
        </v-tooltip>
        <v-spacer />
        <v-btn
          variant="text"
          @click="$emit('close')"
        >
          Cancel
        </v-btn>
        <v-btn
          color="primary"
          variant="flat"
          :disabled="!data.valid"
          @click="acceptChanges"
        >
          Save
        </v-btn>
      </v-card-actions>
    </v-card>
  </div>
</template>

<style scoped>
/* v2 dense checkboxes stacked at 32px; v3 compact checkboxes are 40px. */
.type-editor-checkbox {
  --v-input-control-height: 32px;
}
</style>
