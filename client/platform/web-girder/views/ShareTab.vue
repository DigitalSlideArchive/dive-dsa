<script lang="ts">
import { defineComponent } from 'vue';
import { useStore } from '../store/types';

export default defineComponent({
  name: 'ShareTab',
  props: {
    value: {
      type: Number,
      required: true,
    },
  },
  setup() {
    const store = useStore();
    const locationStore = store.state.Location;
    const { getters } = store;

    const clearSelected = () => {
      store.commit('Location/setSelected', []);
    };

    return {
      locationStore,
      getters,
      clearSelected,
    };
  },
});
</script>

<template>
  <v-tabs
    dense
    right
    class="px-4"
    data-testid="girder-share-tabs"
    @change="clearSelected"
  >
    <v-tab
      :to="getters['Location/locationRoute']"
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
