<script lang="ts">
import type { DatasetType } from 'dive-common/apispec';
import { defineComponent, PropType } from 'vue';

export const DefaultButtonAttrs = {
  block: true,
  color: 'primary',
  class: ['flex-grow-1', 'flex-shrink-0'],
};

export default defineComponent({
  name: 'ImportMultiCamAddType',
  props: {
    name: {
      type: String,
      required: true,
    },
    icon: {
      type: String,
      required: true,
    },
    openType: {
      type: String as PropType<DatasetType | 'zip'>,
      required: true,
    },
    multiCamImport: { //TODO: Temporarily used to hide the stereo settings from users
      type: Boolean,
      default: false,
    },
    buttonAttrs: {
      type: Object,
      default: () => DefaultButtonAttrs,
    },
    small: { // Smaller setting for "Add Another ..."
      type: Boolean,
      default: false,
    },
  },
  emits: ['open', 'multi-cam'],
});
</script>

<template>
  <div>
    <v-menu
      location="bottom end"
      max-width="180"
    >
      <template #activator="{ props }">
        <v-btn
          v-bind="buttonAttrs"
          :data-testid="'import-btn-' + openType"
          :size="small ? 'small' : 'large'"
          class="px-0 import-button"
          @click="$emit('open', openType)"
        >
          <div class="import-button-label">
            {{ name }}
            <v-icon class="ml-2">
              {{ icon }}
            </v-icon>
          </div>
          <v-icon
            v-if="multiCamImport"
            class="button-dropdown"
            v-bind="props"
          >
            mdi-chevron-down
          </v-icon>
        </v-btn>
      </template>
      <v-card
        :data-testid="'import-menu-' + openType"
        border
      >
        <v-list density="compact">
          <v-list-item
            v-if="openType === 'image-sequence'"
            prepend-icon="mdi-folder-open"
            @click="$emit('open', openType)"
          >
            <v-list-item-title>Directory</v-list-item-title>
          </v-list-item>
          <v-list-item
            v-else-if="openType === 'video'"
            prepend-icon="mdi-file-video"
            @click="$emit('open', openType)"
          >
            <v-list-item-title>From File</v-list-item-title>
          </v-list-item>
          <v-list-item
            v-if="openType === 'image-sequence'"
            prepend-icon="mdi-view-list-outline"
            @click="$emit('open', 'text')"
          >
            <v-list-item-title>Image List</v-list-item-title>
          </v-list-item>
          <v-list-item
            prepend-icon="mdi-binoculars"
            @click="$emit('multi-cam', { stereo: true, openType })"
          >
            <v-list-item-title>Stereoscopic</v-list-item-title>
          </v-list-item>
          <v-list-item
            prepend-icon="mdi-camera-burst"
            @click="$emit('multi-cam', { stereo: false, openType })"
          >
            <v-list-item-title>MultiCam</v-list-item-title>
          </v-list-item>
        </v-list>
      </v-card>
    </v-menu>
  </div>
</template>

<style scoped lang="scss">
.import-button :deep(.v-btn__content) {
  width: 100%;
}
.import-button-label {
  flex: 1 1 auto;
}
.button-dropdown {
  flex: 0 0 auto;
  height: 44px;
  border-left: 1px solid white;
}
.button-dropdown::after {
  border-radius: 5px !important;
}
</style>
