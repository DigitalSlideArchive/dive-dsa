<script lang="ts">
import {
  computed, defineComponent, ref, Ref, watch,
} from 'vue';
import {
  GirderFileManager, getLocationType, GirderModel,
} from '@girder/components';
import { itemsPerPageOptions } from 'dive-common/constants';
import { clientSettings } from 'dive-common/store/settings';
import { getFolder } from 'platform/web-girder/api/girder.service';
import TooltipButton from 'vue-media-annotator/components/TooltipButton.vue';
import { useHandler } from 'vue-media-annotator/provides';
import { useLocation } from '../store/useLocation';
import { useJobs } from '../store/useJobs';
import { useLaunchConfigs } from '../use/useLaunchConfigs';
import LaunchButtons from './LaunchButtons.vue';

export default defineComponent({
  components: {
    GirderFileManager,
    TooltipButton,
    LaunchButtons,
  },
  props: {
    datasetId: {
      type: String,
      required: true,
    },
  },

  setup(props) {
    const fileManager = ref();
    const { getDiveMetadataRootId } = useHandler();
    const localDiveMetadataRootId = ref(getDiveMetadataRootId());
    const { location: browseLocation, selected, locationIsViameFolder } = useLocation();
    const { datasetRunningState } = useJobs();
    const showDialog = ref(false);
    const location: Ref<null | {_modelType: GirderModel['_modelType']; _id: string}> = ref(null);
    const loadLocation = async () => {
      const req = await getFolder(props.datasetId);
      if (req.data.parentId) {
        const parentReq = await getFolder(props.datasetId);
        location.value = { _modelType: parentReq.data._modelType, _id: req.data.parentId };
      } else {
        location.value = { _modelType: 'folder', _id: props.datasetId };
      }
    };
    loadLocation();
    watch(() => props.datasetId, () => loadLocation());
    function setLocation(newlocation: {_modelType: GirderModel['_modelType']; _id: string}) {
      location.value = newlocation;
    }

    function isAnnotationFolder(item: GirderModel) {
      return item._modelType === 'folder' && item.meta.annotate;
    }

    const shouldShowUpload = computed(() => (
      browseLocation.value
      && !locationIsViameFolder.value
      && getLocationType(browseLocation.value) === 'folder'
      && !selected.value.length
    ));

    watch(showDialog, () => {
      localDiveMetadataRootId.value = getDiveMetadataRootId();
    });

    const { launchConfigs, load } = useLaunchConfigs();
    watch(location, (loc) => {
      load(loc && loc._modelType === 'folder' ? loc._id : null);
    }, { immediate: true });

    const queryParams = computed(() => {
      const params: Record<string, string> = {};
      if (localDiveMetadataRootId.value !== null && (location.value?._id === (browseLocation.value as GirderModel)?._id)) {
        params.diveMetadataRootId = localDiveMetadataRootId.value;
      }
      return params;
    });

    return {
      fileManager,
      browseLocation,
      selected,
      locationIsViameFolder,
      datasetRunningState,
      shouldShowUpload,
      clientSettings,
      itemsPerPageOptions,
      showDialog,
      location,
      launchConfigs,
      /* methods */
      isAnnotationFolder,
      setLocation,
      queryParams,
    };
  },
});
</script>

<template>
  <span>
    <tooltip-button
      icon="mdi-view-list"
      tooltip-text="Open Data Browser"
      outlined
      tile
      @click="showDialog = true"
    />
    <v-dialog
      v-model="showDialog"
      max-width="800px"
      scrollable
    >
      <v-card
        style="min-height: 70vh; max-height: 70vh;"
        data-testid="dialog-annotation-data-browser"
      >
        <v-card-title>
          Data Browser
          <v-spacer />
          <v-btn
            icon
            size="small"
            color="white"
            variant="text"
            @click="showDialog = false"
          >
            <v-icon
              size="small"
            >
              mdi-close
            </v-icon>
          </v-btn>
        </v-card-title>
        <v-card-text>
          <GirderFileManager
            v-if="location !== null"
            ref="fileManager"
            v-model:items-per-page="clientSettings.rowsPerPage"
            :location="location"
            :items-per-page-options="itemsPerPageOptions"
            @update:location="setLocation($event)"
          >
            <template #headerwidget />
            <template #row="{ item }">
              <span>{{ item.name }}</span>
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
                :extra-query="queryParams"
              />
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
        </v-card-text>
      </v-card>
    </v-dialog>
  </span>
</template>
