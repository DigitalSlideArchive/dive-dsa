<script lang="ts">
import {
  computed, defineComponent, ref, onBeforeUnmount, watch,
} from 'vue';
import {
  GirderFileManager, getLocationType, GirderModel,
} from '@girder/components';
import { itemsPerPageOptions } from 'dive-common/constants';
import { clientSettings } from 'dive-common/store/settings';
import { LocationType } from '../store/types';
import { useLocation } from '../store/useLocation';
import { useJobs } from '../store/useJobs';
import { useLaunchConfigs } from '../use/useLaunchConfigs';
import Upload from './Upload.vue';
import LaunchButtons from './LaunchButtons.vue';
import eventBus from '../eventBus';

export default defineComponent({
  components: {
    GirderFileManager,
    Upload,
    LaunchButtons,
  },

  setup() {
    const fileManager = ref();
    const uploading = ref(false);
    const uploaderDialog = ref(false);
    const {
      location, selected, locationIsViameFolder, setRouteFromLocation,
    } = useLocation();

    function setLocation(nextLocation: LocationType) {
      setRouteFromLocation(nextLocation);
    }

    function handleNotification() {
      fileManager.value?.refresh();
    }

    function updateUploading(newval: boolean) {
      uploading.value = newval;
      if (!newval) {
        fileManager.value?.refresh();
        uploaderDialog.value = false;
      }
    }

    function isAnnotationFolder(item: GirderModel) {
      return item._modelType === 'folder' && item.meta.annotate;
    }
    function isMetadataFolder(item: GirderModel) {
      return item._modelType === 'folder' && item.meta.DIVEMetadata;
    }

    /** Route to the filtered source metadata of a cloned metadata folder, if this is one. */
    function clonedMetadataRoute(item: GirderModel) {
      if (item._modelType === 'folder' && item.meta.DIVEMetadataClonedFilter && item.meta.DIVEMetadataClonedFilterBase) {
        return {
          name: 'metadata',
          params: { id: item.meta.DIVEMetadataClonedFilterBase },
          query: { filter: item.meta.DIVEMetadataClonedFilter },
        };
      }
      return undefined;
    }

    const shouldShowUpload = computed(() => (
      location.value
      && !locationIsViameFolder.value
      && getLocationType(location.value) === 'folder'
      && !selected.value.length
    ));

    // Resolve launch configs once per browse location, never per row
    const { launchConfigs, load } = useLaunchConfigs();
    watch(location, (loc) => {
      const folder = loc && getLocationType(loc) === 'folder' ? (loc as GirderModel)._id : null;
      load(folder);
    }, { immediate: true });

    eventBus.$on('refresh-data-browser', handleNotification);
    onBeforeUnmount(() => {
      eventBus.$off('refresh-data-browser', handleNotification);
    });

    return {
      fileManager,
      location,
      selected,
      locationIsViameFolder,
      datasetRunningState: useJobs().datasetRunningState,
      launchConfigs,
      shouldShowUpload,
      uploaderDialog,
      uploading,
      clientSettings,
      itemsPerPageOptions,
      /* methods */
      isAnnotationFolder,
      isMetadataFolder,
      clonedMetadataRoute,
      handleNotification,
      setLocation,
      updateUploading,
    };
  },
});
</script>

<template>
  <GirderFileManager
    ref="fileManager"
    :items-per-page="clientSettings.rowsPerPage"
    :selected="selected"
    data-testid="girder-data-browser"
    :selectable="!locationIsViameFolder"
    :new-folder-enabled="
      !selected.length && !locationIsViameFolder
    "
    :location="location"
    :items-per-page-options="itemsPerPageOptions"
    @update:selected="selected = [...$event]"
    @update:location="setLocation($event)"
    @update:options="clientSettings.rowsPerPage = $event.itemsPerPage"
  >
    <template #headerwidget>
      <v-dialog
        v-if="shouldShowUpload"
        v-model="uploaderDialog"
        max-width="800px"
        :persistent="uploading"
        data-testid="dialog-upload-host"
      >
        <template #activator="{ props }">
          <v-btn
            class="ma-0"
            variant="text"
            size="small"
            data-testid="girder-upload-btn"
            v-bind="props"
          >
            <v-icon
              start
              color="accent"
            >
              mdi-file-upload
            </v-icon>
            Upload
          </v-btn>
        </template>
        <Upload
          :location="location!"
          @update:uploading="updateUploading"
          @close="uploaderDialog = false"
        />
      </v-dialog>
    </template>
    <template #row="{ item, index }">
      <span :data-testid="'girder-data-row-' + index">{{ item.name }}</span>
      <v-icon
        v-if="datasetRunningState(item._id)"
        color="warning"
        class="rotate"
      >
        mdi-autorenew
      </v-icon>
      <launch-buttons
        v-if="isAnnotationFolder(item)"
        :dataset-id="item._id"
        :launch-configs="launchConfigs"
      />
      <v-btn
        v-if="isMetadataFolder(item)"
        class="ml-2"
        size="x-small"
        color="purple"
        variant="flat"
        :to="{ name: 'metadata', params: { id: item._id } }"
        @click.stop
      >
        View Metadata
      </v-btn>
      <v-btn
        v-if="clonedMetadataRoute(item)"
        class="ml-2"
        size="x-small"
        color="info"
        variant="flat"
        :to="clonedMetadataRoute(item)"
        @click.stop
      >
        View Metadata Filter
      </v-btn>

      <v-chip
        v-if="(item.foreign_media_id)"
        color="white"
        size="x-small"
        variant="outlined"
        disabled
        class="my-0 mx-3"
      >
        cloned
      </v-chip>
      <v-chip
        v-if="(item.meta && item.meta.published)"
        color="green"
        size="x-small"
        variant="outlined"
        disabled
        class="my-0 mx-3"
      >
        published
      </v-chip>
    </template>
  </GirderFileManager>
</template>
