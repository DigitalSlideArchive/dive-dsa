<script lang="ts">
import { defineComponent } from 'vue';
import { useLocation } from '../store/useLocation';

export default defineComponent({
  name: 'ShareTab',
  props: {
    value: {
      type: Number,
      required: true,
    },
  },
  setup() {
    const { locationRoute, setSelected } = useLocation();

    const clearSelected = () => {
      setSelected([]);
    };

    return {
      locationRoute,
      clearSelected,
    };
  },
});
</script>

<template>
  <v-tabs
    density="compact"
    align-tabs="end"
    class="px-4 flex-grow-1"
    data-testid="girder-share-tabs"
    @update:model-value="clearSelected"
  >
    <v-tab
      :to="locationRoute"
      data-testid="girder-browse-tab"
    >
      <v-icon class="mr-2">
        mdi-folder-multiple
      </v-icon>
      Browse Data
    </v-tab>
    <v-tab
      :to="{ name: 'shared' }"
      data-testid="girder-shared-tab"
    >
      <v-icon class="tab-icon">
        mdi-share-variant
      </v-icon>
      Shared with Me
    </v-tab>
    <v-tab
      :to="{ name: 'summary' }"
      data-testid="girder-summary-tab"
    >
      <v-icon class="tab-icon">
        mdi-tag
      </v-icon>
      Label summaries
    </v-tab>
  </v-tabs>
</template>

<style scoped>
.tab-icon {
  width: 28px;
  margin-right: 10px;
}
</style>
