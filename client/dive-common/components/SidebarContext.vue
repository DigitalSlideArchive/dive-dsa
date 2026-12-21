<script lang="ts">
import {
  computed, defineComponent, ref, watch,
} from 'vue';
import context from 'dive-common/store/context';
import { useConfiguration } from 'vue-media-annotator/provides';
import { UISettingsKey } from 'vue-media-annotator/ConfigurationManager';

export default defineComponent({
  props: {
    width: {
      type: Number,
      default: 300,
    },
  },
  setup(props) {
    const configMan = useConfiguration();
    const getUISetting = (key: UISettingsKey) => (configMan.getUISetting(key));

    const options = computed(() => Object.entries(context.componentMap).map(([value, entry]) => ({
      text: entry.description,
      value,
    })));
    const updatedWidth = ref(context.state.width || props.width);
    watch(() => context.state.width, () => {
      updatedWidth.value = context.state.width || props.width;
    });
    const getOptionText = (text: string) => options.value.find((item) => item.value === text)?.text || 'Custom UI';
    return {
      context, options, getUISetting, updatedWidth, getOptionText,
    };
  },
});
</script>

<template>
  <div>
    <v-card
      v-if="context.state.active !== null"
      data-testid="sidebar-context"
      :width="updatedWidth"
      tile
      border
      class="d-flex flex-column sidebar"
      style="z-index:1;"
    >
      <div
        data-testid="sidebar-context-header"
        class="d-flex align-center mx-1"
      >
        <v-select
          v-if="options.length > 1"
          :items="options"
          :model-value="context.state.active"
          density="compact"
          variant="solo"
          flat
          hide-details
          style="max-width: 240px;"
          @update:model-value="context.toggle($event)"
        />
        <h2 v-else>
          {{ getOptionText(context.state.active) }}
        </h2>
        <v-spacer />
        <v-btn
          v-if="getUISetting('UIContextBarNotStatic')"
          data-testid="sidebar-context-close-btn"
          icon
          color="white"
          class="shrink"
          variant="text"
          @click="context.toggle(null)"
        >
          <v-icon>
            mdi-close
          </v-icon>
        </v-btn>
      </div>
      <div
        data-testid="sidebar-context-content"
        class="sidebar-content"
      >
        <slot
          v-bind="{ name: context.state.active, subCategory: context.state.subCategory }"
        />
      </div>
    </v-card>
  </div>
</template>

<style scoped lang="scss">
.sidebar {
  height: calc(100vh - 112px);
  overflow-y: hidden;
}
.sidebar-content {
  flex: 1 1 auto;
  min-height: 0;
  overflow: hidden;
}
</style>
