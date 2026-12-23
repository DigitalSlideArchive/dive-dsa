<script>
import {
  defineComponent,
  ref,
} from 'vue';
import {
  GirderFileManager, GirderMarkdown,
} from '@girder/components';
import { usePrompt } from 'dive-common/vue-utilities/prompt-service';

import { deleteResources } from '../api';
import Export from './Export.vue';
import Upload from './Upload.vue';
import DataDetails from './DataDetails.vue';
import Clone from './Clone.vue';
import ShareTab from './ShareTab.vue';
import DataShared from './DataShared.vue';
import { useLocation } from '../store/useLocation';
import { useJobs } from '../store/useJobs';
import eventBus from '../eventBus';
import CreateDIVEMetadata from './CreateDIVEMetadata.vue';

// v2 `depressed` -> `flat`; `left` (icon side) has no v4 counterpart.
const buttonOptions = {
  block: true,
  variant: 'flat',
  color: 'primary',
  class: ['my-2', 'd-flex', 'justify-start'],
};

// v2 `offsetX` + `right` + `nudgeRight: 8` -> open to the end side, top-aligned, 8px away.
// `right` stays as a flag: Clone and Export read it to show the chevron.
const menuOptions = {
  location: 'end top',
  offset: 8,
  right: true,
};

export default defineComponent({
  name: 'Home',
  components: {
    Clone,
    DataDetails,
    Export,
    GirderFileManager,
    GirderMarkdown,
    Upload,
    DataShared,
    ShareTab,
    CreateDIVEMetadata,
  },
  // everything below needs to be refactored to composition-api
  inject: ['girderRest'],
  setup() {
    const loading = ref(false);
    const { prompt } = usePrompt();
    const {
      location, selected, locationIsViameFolder, setSelected,
    } = useLocation();
    const { datasetRunningState } = useJobs();

    const clearSelected = () => {
      setSelected([]);
    };

    return {
      // data
      buttonOptions,
      menuOptions,
      loading,
      location,
      selected,
      locationIsViameFolder,
      datasetRunningState,
      // methods
      prompt,
      clearSelected,
      eventBus,
    };
  },
  computed: {
    selectedViameFolderIds() {
      return this.selected.filter(
        ({ _modelType, meta }) => _modelType === 'folder' && meta && meta.annotate,
      ).map(({ _id }) => _id);
    },
    locationInputs() {
      return this.locationIsViameFolder ? [this.location._id] : this.selectedViameFolderIds;
    },
    selectedDescription() {
      return this.location?.description;
    },
    runningPipelines() {
      const results = [];
      this.locationInputs.forEach((item) => {
        if (this.datasetRunningState(item)) {
          results.push(item);
        }
      });
      return results;
    },
    metadataLocationId() {
      return this.location?._id ?? null;
    },
    metadataResourceType() {
      const modelType = this.location?._modelType;
      if (modelType === 'collection' || modelType === 'folder') {
        return modelType;
      }
      return null;
    },
    metadataResourceName() {
      return this.location?.name ?? '';
    },
  },
  methods: {
    async deleteSelection() {
      const result = await this.prompt({
        title: 'Confirm',
        text: 'Do you want to delete selected items?',
        confirm: true,
      });
      if (!result) {
        return;
      }
      try {
        this.loading = true;
        await deleteResources(this.selected);
        eventBus.$emit('refresh-data-browser');
        this.clearSelected();
      } catch (err) {
        let text = 'Unable to delete resource(s)';
        if (err.response && err.response.status === 403) {
          text = 'You do not have permission to delete selected resource(s).';
        }
        this.prompt({
          title: 'Delete Failed',
          text,
          positiveButton: 'OK',
        });
      } finally {
        this.loading = false;
      }
    },
  },
});

</script>

<template>
  <div data-testid="girder-home">
    <v-progress-linear
      :indeterminate="loading"
      height="6"
      :style="{ visibility: loading ? 'visible' : 'hidden' }"
    />
    <v-container class="fill-height">
      <v-row
        class="fill-height nowraptable"
      >
        <v-col
          cols="3"
          data-testid="girder-home-details-col"
        >
          <DataDetails
            :value="selected.length ? selected : [location]"
          >
            <template #actions>
              <div
                class="pa-2"
                data-testid="girder-home-actions"
              >
                <Clone
                  v-bind="{ buttonOptions, menuOptions }"
                  :dataset-id="locationInputs.length === 1 ? locationInputs[0] : null"
                />
                <export
                  v-bind="{ buttonOptions, menuOptions }"
                  :dataset-ids="locationInputs"
                />
                <CreateDIVEMetadata
                  v-bind="{ buttonOptions, menuOptions }"
                  :dataset-id="metadataLocationId"
                  :resource-type="metadataResourceType"
                  :resource-name="metadataResourceName"
                />

                <v-btn
                  :disabled="!selected.length"
                  v-bind="{ ...buttonOptions }"
                  color="error"
                  data-testid="girder-home-delete-btn"
                  @click="deleteSelection"
                >
                  <v-icon>
                    mdi-delete
                  </v-icon>
                  <span class="pl-1">
                    Delete
                  </span>
                </v-btn>
              </div>
            </template>
          </DataDetails>
        </v-col>
        <v-col
          :cols="9"
          data-testid="girder-home-browser-col"
        >
          <v-toolbar
            density="compact"
            class="mb-4"
            rounded
            data-testid="girder-share-toolbar"
          >
            <ShareTab
              :value="0"
            />
          </v-toolbar>
          <router-view />
          <v-card
            v-if="selectedDescription"
            class="my-4"
          >
            <GirderMarkdown
              :text="selectedDescription"
              class="pa-3"
            />
          </v-card>
        </v-col>
      </v-row>
    </v-container>
  </div>
</template>

<style lang='scss'>
.nowraptable table thead tr th .row {
  flex-wrap: nowrap;
}
</style>
