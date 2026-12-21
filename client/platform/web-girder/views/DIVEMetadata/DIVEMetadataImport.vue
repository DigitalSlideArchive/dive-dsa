<script lang="ts">
import { defineComponent, ref, mergeProps } from 'vue';
import { useApi } from 'dive-common/apispec';
import { usePrompt } from 'dive-common/vue-utilities/prompt-service';
import { getResponseError } from 'vue-media-annotator/utils';
import { importMetadataFile } from 'platform/web-girder/api/divemetadata.service';
import { notifyAndWatchMetadataIngestJob } from 'platform/web-girder/utils/metadataIngestJobUi';
import { useRouter } from 'vue-router';

export default defineComponent({
  name: 'DIVEMetadataImport',
  props: {
    metadataRoot: {
      type: String,
      default: null,
    },
    blockOnUnsaved: {
      type: Boolean,
      default: false,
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
    const { openFromDisk } = useApi();
    const { prompt } = usePrompt();
    const router = useRouter();
    const processing = ref(false);
    const menuOpen = ref(false);
    const replace = ref(false);
    const openUpload = async () => {
      try {
        const ret = await openFromDisk('annotation');
        if (!ret.canceled) {
          menuOpen.value = false;
          const path = ret.filePaths[0];
          processing.value = true;
          const job = ret.fileList?.length
            ? await importMetadataFile(
              props.metadataRoot,
              path,
              ret.fileList[0],
              replace.value,
            )
            : await importMetadataFile(
              props.metadataRoot,
              path,
              undefined,
              replace.value,
            );
          if (job) {
            await notifyAndWatchMetadataIngestJob({
              job,
              prompt,
              router,
              fallbackFolderId: props.metadataRoot,
              onSuccess: () => {
                emit('updated');
              },
            });
          }
          processing.value = false;
        }
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      } catch (error: any) {
        const text = [getResponseError(error)];
        prompt({
          title: 'Import Failed',
          text,
          positiveButton: 'OK',
        });
        processing.value = false;
      }
    };
    return {
      openUpload,
      processing,
      menuOpen,
      replace,
      mergeProps,
    };
  },
});
</script>

<template>
  <v-menu
    v-model="menuOpen"
    :close-on-content-click="false"
    :nudge-width="120"
    v-bind="menuOptions"
    max-width="280"
  >
    <template #activator="{ props: menuProps }">
      <v-tooltip location="bottom">
        <template #activator="{ props: tooltipProps }">
          <v-btn
            class="ma-0 mx-2"
            v-bind="mergeProps(buttonOptions, tooltipProps, menuProps)"
            :disabled="processing"
            data-testid="metadata-import-btn"
          >
            <div>
              <v-icon>
                {{ processing ? 'mdi-spin mdi-sync' : 'mdi-application-import' }}
              </v-icon>
              <span
                v-show=" buttonOptions.block"
                class="pl-1"
              >
                Import
              </span>
            </div>
          </v-btn>
        </template>
        <span>Import Metadata</span>
      </v-tooltip>
    </template>
    <template #default>
      <v-card
        border
        data-testid="metadata-import-menu"
      >
        <v-card-title>
          Import Formats
        </v-card-title>
        <v-card-text>
          Multiple Data types can be imported:
          <ul>
            <li> Metadata JSON </li>
            <li> Metadata NDJSON </li>
            <li> Metadata CSV </li>
          </ul>
          <p>Import matching uses 'DIVEDataset', then 'DIVE_DatasetId', then 'Filename'. If there are multiple 'Filename' matches in the DIVEMetadata it will then rely on the field 'DIVE_Path' to match the path.</p>
          <v-card-actions>
            <v-checkbox
              v-model="replace"
              label="Replace existing metadata"
              :disabled="processing || readOnlyMode"
            />
          </v-card-actions>
        </v-card-text>
        <v-container>
          <v-col>
            <v-row>
              <v-btn
                variant="flat"
                block
                :disabled="processing"
                @click="openUpload"
              >
                Import
              </v-btn>
            </v-row>
          </v-col>
        </v-container>
      </v-card>
    </template>
  </v-menu>
</template>
