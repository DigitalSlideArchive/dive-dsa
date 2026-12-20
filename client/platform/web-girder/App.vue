<template>
  <v-app data-testid="girder-app">
    <router-view />
  </v-app>
</template>

<script lang="ts">
import { defineComponent } from 'vue';
import {
  DatasetMeta, DatasetMetaMutable, provideApi,
} from 'dive-common/apispec';
import { DiveConfiguration } from 'vue-media-annotator/ConfigurationManager';
import { useDataset } from 'platform/web-girder/store/useDataset';
import { useLocation } from 'platform/web-girder/store/useLocation';
import { useRoute } from 'vue-router/composables';
import {
  saveMetadata,
  saveAttributes,
  saveStyling,
  importAnnotationFile,
  loadDetections,
  saveDetections,
  unwrap,
  saveTimelines,
  saveSwimlanes,
  saveFilters,
  saveConfiguration,
  transferConfiguration,
  getSamModelHost,
} from './api';
import { openFromDisk } from './utils';

export default defineComponent({
  name: 'App',
  components: {},
  setup() {
    const { load } = useDataset();
    const { setLocationFromRoute } = useLocation();
    const route = useRoute();
    async function loadMetadata(datasetId: string): Promise<{
      metadata: DatasetMeta & DatasetMetaMutable;
    diveConfig: DiveConfiguration;
    }> {
      return load(datasetId);
    }

    setLocationFromRoute(route);

    provideApi({
      loadDetections,
      saveDetections: unwrap(saveDetections),
      saveMetadata: unwrap(saveMetadata),
      saveAttributes: unwrap(saveAttributes),
      saveTimelines: unwrap(saveTimelines),
      saveSwimlanes: unwrap(saveSwimlanes),
      saveStyling: unwrap(saveStyling),
      saveFilters: unwrap(saveFilters),
      saveConfiguration: unwrap(saveConfiguration),
      transferConfiguration: unwrap(transferConfiguration),
      loadMetadata,
      openFromDisk,
      importAnnotationFile,
      getSamModelHost,
    });
  },
});
</script>

<style lang="scss">
html {
  overflow-y: auto;
}

.text-xs-center {
  text-align: center !important;
}
</style>
