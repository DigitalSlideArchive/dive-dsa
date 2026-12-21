<script lang="ts">
import { defineComponent, PropType } from 'vue';
import { LaunchConfigRow } from 'vue-media-annotator/launchConfigs';

export default defineComponent({
  name: 'LaunchConfigsEditor',
  props: {
    rows: {
      type: Array as PropType<LaunchConfigRow[]>,
      required: true,
    },
    description: {
      type: String,
      default: '',
    },
  },
  setup(_props, { emit }) {
    const addRow = () => emit('add');
    const removeRow = (index: number) => emit('remove', index);
    const validateRow = (row: LaunchConfigRow) => emit('validate', row);
    return { addRow, removeRow, validateRow };
  },
});
</script>

<template>
  <div data-testid="config-launch-configs-editor">
    <div
      v-if="description"
      class="mb-3"
    >
      {{ description }}
    </div>
    <v-table density="compact" class="launch-configs-table">
      <thead>
        <tr>
          <th class="text-left">
            Label
          </th>
          <th class="text-left">
            Config folder id
          </th>
          <th class="text-left">
            Color
          </th>
          <th class="text-left">
            Tooltip
          </th>
          <th style="width: 48px" />
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="(row, index) in rows"
          :key="row.id"
          :data-testid="'launch-config-row-' + index"
        >
          <td class="align-top py-2">
            <v-text-field
              v-model="row.label"
              density="compact"
              hide-details
              placeholder="Label"
              class="mt-0 pt-0"
            />
          </td>
          <td class="align-top py-2 folder-id-cell">
            <v-text-field
              v-model="row.configurationFolderId"
              density="compact"
              hide-details
              placeholder="Folder id"
              :error="!!row.error"
              class="mt-0 pt-0"
              @blur="validateRow(row)"
            />
            <div
              v-if="row.error || row.folderName"
              class="text-body-small mt-1"
              :class="row.error ? 'text-error' : 'text-medium-emphasis'"
            >
              {{ row.error || row.folderName }}
            </div>
          </td>
          <td class="align-top py-2">
            <div class="d-flex align-center">
              <v-menu
                :close-on-content-click="false"
                offset-y
                location="bottom start"
              >
                <template #activator="{ on, attrs }">
                  <v-btn
                    v-bind="attrs"
                    icon
                    size="small"
                    class="mr-1"
                    v-on="on"
                  >
                    <span
                      class="color-swatch"
                      :style="{ backgroundColor: row.color || '#1976D2' }"
                    />
                  </v-btn>
                </template>
                <v-card>
                  <v-color-picker
                    v-model="row.color"
                    mode="hexa"
                    hide-mode-switch
                  />
                </v-card>
              </v-menu>
              <v-text-field
                v-model="row.color"
                density="compact"
                hide-details
                placeholder="#1976D2"
                class="mt-0 pt-0 hex-field"
              />
            </div>
          </td>
          <td class="align-top py-2">
            <v-text-field
              v-model="row.tooltip"
              density="compact"
              hide-details
              placeholder="Optional"
              class="mt-0 pt-0"
            />
          </td>
          <td class="align-top py-2 text-center">
            <v-btn
              icon
              size="small"
              @click="removeRow(index)"
            >
              <v-icon size="small">
                mdi-delete
              </v-icon>
            </v-btn>
          </td>
        </tr>
        <tr v-if="!rows.length">
          <td
            colspan="5"
            class="text-medium-emphasis text-center py-4"
          >
            No launch configs — default Launch Annotator button will be shown.
          </td>
        </tr>
      </tbody>
    </v-table>
    <v-btn
      size="small"
      class="mt-3"
      @click="addRow"
    >
      <v-icon
        size="small"
        start
      >
        mdi-plus
      </v-icon>
      Add
    </v-btn>
  </div>
</template>

<style scoped>
.launch-configs-table td.align-top {
  vertical-align: top;
}
.folder-id-cell {
  min-width: 180px;
}
.color-swatch {
  display: inline-block;
  width: 22px;
  height: 22px;
  border-radius: 4px;
  border: 1px solid rgba(0, 0, 0, 0.25);
}
.hex-field {
  max-width: 110px;
}
</style>
