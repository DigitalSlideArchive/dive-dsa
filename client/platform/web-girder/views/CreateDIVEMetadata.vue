<script lang="ts">
import {
  computed, defineComponent, Ref, ref, PropType, watch, mergeProps,
} from 'vue';
import { GirderFileManager, GirderModelType } from '@girder/components';
import useRequest from 'dive-common/use/useRequest';
import { RootlessLocationType } from 'platform/web-girder/store/types';
import { useGirderRest } from 'platform/web-girder/plugins/girder';
import { getFolder } from 'platform/web-girder/api';
import { useRouter } from 'vue-router';
import {
  createDiveMetadataFolder,
  createDiveMetadataRecursive,
} from 'platform/web-girder/api/divemetadata.service';
import { usePrompt } from 'dive-common/vue-utilities/prompt-service';
import { notifyAndWatchMetadataIngestJob } from 'platform/web-girder/utils/metadataIngestJobUi';
import type { GirderModel } from 'vue-girder-slicer-cli-ui/dist/girderTypes';
import eventBus from '../eventBus';

export default defineComponent({
  components: { GirderFileManager },

  props: {
    datasetId: {
      type: String as PropType<string | null>,
      default: null,
    },
    resourceType: {
      type: String as PropType<'folder' | 'collection' | null>,
      default: null,
    },
    resourceName: {
      type: String,
      default: '',
    },
    revision: {
      type: Number,
      default: undefined,
    },
    buttonOptions: {
      type: Object,
      default: () => ({}),
    },
    menuOptions: {
      type: Object,
      default: () => ({}),
    },
  },

  setup(props) {
    const router = useRouter();
    const { prompt } = usePrompt();
    const girderRest = useGirderRest();
    const source = ref(null as GirderModel | { _id: string; _modelType: string; name: string } | null);
    const open = ref(false);
    const categoricalLimit = ref(50);
    const perSubfolder = ref(false);
    const combineMetadataFolders = ref(false);
    const scope = ref<'single' | 'subfolders'>('single');
    const location: Ref<RootlessLocationType> = ref({
      _modelType: ('user' as GirderModelType),
      _id: girderRest.user._id,
    });
    const newName = ref('DIVE Metadata');

    const isCollection = computed(() => props.resourceType === 'collection');
    const useRecursiveApi = computed(
      () => isCollection.value || perSubfolder.value,
    );
    const locationIsFolder = computed(() => (location.value._modelType === 'folder'));
    const effectiveScope = computed(() => {
      if (isCollection.value) {
        return scope.value;
      }
      return perSubfolder.value ? 'subfolders' : 'single';
    });

    watch(useRecursiveApi, (recursive) => {
      if (recursive) {
        combineMetadataFolders.value = false;
      }
    });

    watch(combineMetadataFolders, (combine) => {
      if (combine) {
        perSubfolder.value = false;
      }
    });

    async function click() {
      if (!props.datasetId) {
        return;
      }
      if (props.resourceType === 'collection') {
        source.value = {
          _id: props.datasetId,
          _modelType: 'collection',
          name: props.resourceName || 'Collection',
        };
        scope.value = 'subfolders';
        perSubfolder.value = true;
        combineMetadataFolders.value = false;
        newName.value = 'DIVE Metadata';
      } else {
        source.value = (await getFolder(props.datasetId)).data;
        newName.value = `DiveMetadata of ${source.value.name}`;
        scope.value = 'single';
        perSubfolder.value = false;
        combineMetadataFolders.value = false;
      }
      open.value = true;
    }

    function setLocation(newLoc: RootlessLocationType) {
      if (!('meta' in newLoc && newLoc.meta.annotate)) {
        location.value = newLoc;
      }
    }

    const { request: _createRequest, error: createError, loading: createLoading } = useRequest();
    const doCreate = () => _createRequest(async () => {
      if (!props.datasetId) {
        throw new Error('no source resource');
      }
      if (useRecursiveApi.value) {
        const { data: job } = await createDiveMetadataRecursive(
          props.datasetId,
          isCollection.value ? 'collection' : 'folder',
          effectiveScope.value,
          newName.value,
          categoricalLimit.value,
        );
        open.value = false;
        await notifyAndWatchMetadataIngestJob({
          job,
          prompt,
          router,
          onSuccess: () => {
            eventBus.$emit('refresh-data-browser');
          },
        });
        return;
      }
      if (!locationIsFolder.value) {
        throw new Error('Choose a destination folder');
      }
      const { data: job } = await createDiveMetadataFolder(
        location.value._id,
        newName.value,
        props.datasetId,
        categoricalLimit.value,
        combineMetadataFolders.value,
      );
      open.value = false;
      await notifyAndWatchMetadataIngestJob({
        job,
        prompt,
        router,
        onSuccess: () => {
          eventBus.$emit('refresh-data-browser');
        },
      });
    });

    return {
      createError,
      createLoading,
      location,
      locationIsFolder,
      newName,
      open,
      source,
      categoricalLimit,
      perSubfolder,
      combineMetadataFolders,
      scope,
      isCollection,
      useRecursiveApi,
      effectiveScope,
      /* methods */
      click,
      doCreate,
      setLocation,
      mergeProps,
    };
  },
});
</script>

<template>
  <v-dialog
    v-model="open"
    :max-width="800"
    :opacity="0.95"
  >
    <!-- click() loads folder data and then opens the dialog, so the
         dialog's activator props are not bound to the button. -->
    <template #activator>
      <v-tooltip
        location="bottom"
        open-delay="400"
      >
        <template #activator="{ props: tooltipProps }">
          <v-btn
            v-bind="mergeProps(tooltipProps, buttonOptions, { onClick: click })"
            :disabled="datasetId === null"
            data-testid="girder-create-metadata-btn"
          >
            <v-icon>
              mdi-format-list-bulleted
            </v-icon>
            <span
              v-show="buttonOptions.block"
              class="pl-1"
            >
              Create Metadata
            </span>
            <v-spacer />
          </v-btn>
        </template>
        <span>Create DIVE metadata for this folder or collection (skips existing metadata)</span>
      </v-tooltip>
    </template>

    <v-card
      v-if="source"
      data-testid="dialog-create-metadata"
    >
      <v-divider />
      <v-card-title>
        Create DIVE metadata from {{ source.name }}
      </v-card-title>
      <v-card-text>
        <v-card-text>
          <p v-if="isCollection">
            For a <strong>collection</strong>, you can create one metadata folder for the whole
            collection or one per top-level folder (as a sibling folder next to each one). Existing
            metadata folders are reused and only missing datasets are indexed.
          </p>
          <p v-else-if="combineMetadataFolders">
            Recursively find DIVE Metadata folders under the current folder and merge all of their
            datasets and columns into a new metadata collection. Existing metadata rows are not
            replaced.
          </p>
          <p v-else>
            This indexes DIVE datasets under the current folder. Existing metadata rows are not
            replaced. Choose a destination folder, or enable per-subfolder creation below.
          </p>
          <div
            class="mt-4"
            data-testid="girder-create-metadata-name"
          >
            <v-text-field
              v-model="newName"
              label="Metadata folder name"
              variant="outlined"
              density="compact"
              block
            />
          </div>
          <div data-testid="girder-create-metadata-limit">
            <v-text-field
              v-model="categoricalLimit"
              type="number"
              label="Categorical Limit"
              hint="number of unique values before converting to a searchable field"
            />
          </div>
          <div
            v-if="isCollection"
            class="mt-2"
            data-testid="girder-create-metadata-scope"
          >
            <v-radio-group
              v-model="scope"
              label="Collection scope"
            >
              <v-radio
                label="One metadata folder for the entire collection"
                value="single"
              />
              <v-radio
                label="One metadata folder per top-level folder"
                value="subfolders"
              />
            </v-radio-group>
          </div>
          <template v-else>
            <div data-testid="girder-create-metadata-combine">
              <v-checkbox
                v-model="combineMetadataFolders"
                label="Only combine nested DIVE Metadata folders"
                :disabled="createLoading"
                hide-details
                class="mt-2"
              />
              <v-checkbox
                v-model="perSubfolder"
                label="Create a sibling metadata folder for each immediate subfolder"
                :disabled="createLoading || combineMetadataFolders"
                class="mt-2"
              />
            </div>
          </template>

          <v-card
            v-if="!useRecursiveApi"
            border
            flat
            class="mt-2 girder-data-browser-snippet"
          >
            <p>Choose where the new metadata folder should be placed</p>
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
            :loading="createLoading"
            :disabled="(!useRecursiveApi && !locationIsFolder) || createLoading"
            @click="doCreate"
          >
            <span v-if="!useRecursiveApi && !locationIsFolder">
              Choose a destination folder...
            </span>
            <span v-else-if="useRecursiveApi && effectiveScope === 'subfolders'">
              Create metadata for subfolders of {{ source.name }}
            </span>
            <span v-else-if="useRecursiveApi">
              Create metadata for {{ source.name }}
            </span>
            <span v-else-if="'name' in location && combineMetadataFolders">
              Combine DIVE Metadata into folder in {{ location.name }}
            </span>
            <span v-else-if="'name' in location">
              Create metadata folder in {{ location.name }}
            </span>
            <span v-else>
              Create metadata
            </span>
          </v-btn>
        </v-card-text>
      </v-card-text>
    </v-card>
  </v-dialog>
</template>
