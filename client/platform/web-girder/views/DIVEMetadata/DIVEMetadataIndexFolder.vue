<script lang="ts">
import {
  computed, defineComponent, Ref, ref, mergeProps,
} from 'vue';
import { GirderFileManager, GirderModelType } from '@girder/components';
import useRequest from 'dive-common/use/useRequest';
import { RootlessLocationType } from 'platform/web-girder/store/types';
import { useGirderRest } from 'platform/web-girder/plugins/girder';
import { indexDiveMetadataFromFolder } from 'platform/web-girder/api/divemetadata.service';
import { usePrompt } from 'dive-common/vue-utilities/prompt-service';
import { notifyAndWatchMetadataIngestJob } from 'platform/web-girder/utils/metadataIngestJobUi';
import { useRouter } from 'vue-router';

export default defineComponent({
  name: 'DIVEMetadataIndexFolder',
  components: { GirderFileManager },

  props: {
    metadataRoot: {
      type: String,
      required: true,
    },
    buttonOptions: {
      type: Object,
      default: () => ({}),
    },
    menuOptions: {
      type: Object,
      default: () => ({}),
    },
    readOnlyMode: {
      type: Boolean,
      default: false,
    },
  },

  emits: ['updated'],

  setup(props, { emit }) {
    const girderRest = useGirderRest();
    const { prompt } = usePrompt();
    const router = useRouter();
    const open = ref(false);
    const replaceMetadata = ref(false);
    const combineMetadataFolders = ref(false);
    const location: Ref<RootlessLocationType> = ref({
      _modelType: ('user' as GirderModelType),
      _id: girderRest.user._id,
    });
    const locationIsFolder = computed(() => location.value._modelType === 'folder');

    function setLocation(newLoc: RootlessLocationType) {
      if (!('meta' in newLoc && newLoc.meta.annotate)) {
        location.value = newLoc;
      }
    }

    const { request: runIndex, error: indexError, loading: indexLoading } = useRequest();
    const doIndex = () => runIndex(async () => {
      if (!locationIsFolder.value) {
        throw new Error('Choose a folder to index');
      }
      const { data: job } = await indexDiveMetadataFromFolder(
        props.metadataRoot,
        location.value._id,
        replaceMetadata.value,
        combineMetadataFolders.value,
      );
      open.value = false;
      await notifyAndWatchMetadataIngestJob({
        job,
        prompt,
        router,
        fallbackFolderId: props.metadataRoot,
        onSuccess: () => {
          emit('updated');
        },
      });
    });

    return {
      open,
      replaceMetadata,
      combineMetadataFolders,
      location,
      locationIsFolder,
      indexLoading,
      indexError,
      setLocation,
      doIndex,
      mergeProps,
    };
  },
});
</script>

<template>
  <v-dialog
    v-model="open"
    :max-width="720"
    :opacity="0.95"
  >
    <template #activator="{ props: dialogProps }">
      <v-tooltip location="bottom">
        <template #activator="{ props: tooltipProps }">
          <v-btn
            v-bind="mergeProps(dialogProps, buttonOptions, tooltipProps)"
            :disabled="readOnlyMode"
          >
            <v-icon>mdi-folder-sync</v-icon>
            <span
              v-show="buttonOptions.block"
              class="pl-1"
            >
              Add folder
            </span>
          </v-btn>
        </template>
        <span>Add or refresh datasets from another folder</span>
      </v-tooltip>
    </template>

    <v-card data-testid="dialog-metadata-index-folder">
      <v-card-title>
        Index datasets from folder
      </v-card-title>
      <v-card-text>
        <v-alert
          v-if="indexError"
          type="error"
          closable
        >
          {{ indexError }}
        </v-alert>
        <p v-if="!combineMetadataFolders">
          Scan a Girder folder (and its subfolders) for DIVE datasets and add them to this
          metadata collection. Datasets already in the collection are skipped unless you enable
          replace below.
        </p>
        <p v-else>
          Recursively find DIVE Metadata folders under the selected folder and merge all of their
          datasets and columns into this collection. Datasets already present are skipped unless
          you enable replace below.
        </p>
        <v-checkbox
          v-model="combineMetadataFolders"
          label="Only combine nested DIVE Metadata folders"
          :disabled="indexLoading || readOnlyMode"
          hide-details
          class="mb-2"
        />
        <v-checkbox
          v-model="replaceMetadata"
          :label="combineMetadataFolders
            ? 'Replace existing rows with metadata from source folders'
            : 'Replace default metadata for datasets found in this folder'"
          :disabled="indexLoading || readOnlyMode"
          hide-details
          class="mb-2"
        />
        <v-card
          border
          flat
          class="mt-2 girder-data-browser-snippet"
        >
          <GirderFileManager
            new-folder-enabled
            no-access-control-w
            :location="location"
            @update:location="setLocation"
          >
            <template #row="{ item }">
              <span>{{ item.name }}</span>
              <v-chip
                v-if="(item.meta && item.meta.annotate)"
                color="white"
                size="x-small"
                variant="outlined"
                class="mx-3"
              >
                dataset
              </v-chip>
              <v-chip
                v-if="(item.meta && item.meta.DIVEMetadata)"
                color="primary"
                size="x-small"
                variant="outlined"
                class="mx-3"
              >
                metadata
              </v-chip>
            </template>
          </GirderFileManager>
        </v-card>
        <v-btn
          variant="flat"
          block
          color="primary"
          class="mt-4"
          :loading="indexLoading"
          :disabled="!locationIsFolder || indexLoading || readOnlyMode"
          @click="doIndex"
        >
          <span v-if="!locationIsFolder">
            Choose a folder...
          </span>
          <span v-else-if="'name' in location && combineMetadataFolders">
            Combine DIVE Metadata under {{ location.name }}
          </span>
          <span v-else-if="'name' in location">
            Index datasets under {{ location.name }}
          </span>
          <span v-else>
            Index folder
          </span>
        </v-btn>
      </v-card-text>
    </v-card>
  </v-dialog>
</template>
