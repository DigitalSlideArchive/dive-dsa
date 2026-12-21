<script lang="ts">
import {
  defineComponent, Ref, ref, mergeProps,
} from 'vue';
import { useApi } from 'dive-common/apispec';
import { usePrompt } from 'dive-common/vue-utilities/prompt-service';
import { useHandler } from 'vue-media-annotator/provides';
import { getResponseError } from 'vue-media-annotator/utils';

export default defineComponent({
  name: 'ImportAnnotations',
  props: {
    datasetId: {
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
  setup(props) {
    const { openFromDisk, importAnnotationFile } = useApi();
    const { reloadAnnotations } = useHandler();
    const { prompt } = usePrompt();
    const processing = ref(false);
    const menuOpen = ref(false);
    const additive = ref(false);
    const additivePrepend = ref('');
    const maskActions = ref(['replace', 'merge']);
    const maskActionSelection: Ref<'replace' | 'merge'> = ref('merge');
    const openUpload = async () => {
      try {
        const ret = await openFromDisk('annotation');
        if (!ret.canceled) {
          menuOpen.value = false;
          const path = ret.filePaths[0];
          let importFile = false;
          processing.value = true;
          if (ret.fileList?.length) {
            importFile = await importAnnotationFile(
              props.datasetId,
              path,
              ret.fileList[0],
              additive.value,
              additivePrepend.value,
              maskActionSelection.value,
            );
          } else {
            importFile = await importAnnotationFile(
              props.datasetId,
              path,
              undefined,
              additive.value,
              additivePrepend.value,
              maskActionSelection.value,
            );
          }

          let reloadAfter = true;
          if (path.endsWith('.zip')) {
            reloadAfter = false;
          }
          if (importFile && reloadAfter) {
            await reloadAnnotations();
          }
          if (importFile) {
            processing.value = false;
          }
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
      additive,
      additivePrepend,
      maskActionSelection,
      maskActions,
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
            data-testid="topbar-import-btn"
            class="ma-0"
            v-bind="mergeProps(buttonOptions, tooltipProps, menuProps)"
            :disabled="!datasetId || processing"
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
        <span> Import Annotation Data </span>
      </v-tooltip>
    </template>
    <template #default>
      <v-card
        v-if="readOnlyMode"
        data-testid="topbar-import-menu-readonly"
      >
        <v-card-title> Read only Mode</v-card-title>
        <v-card-text>
          This Dataset is in ReadOnly Mode.  You cannot import annotations for this dataset.
        </v-card-text>
      </v-card>
      <v-card
        v-else
        data-testid="topbar-import-menu"
        border
      >
        <v-card-title>
          Import Formats
        </v-card-title>
        <v-card-text>
          Multiple Data types can be imported:
          <ul>
            <li> Viame CSV Files </li>
            <li> DIVE Annotation JSON </li>
            <li> DIVE Configuation JSON</li>
            <li> KWCOCO JSON files </li>
            <li> Masks Zip File </li>
          </ul>
          <a
            href="https://kitware.github.io/dive/DataFormats/"
            target="_blank"
          >Data Format Documentation</a>
        </v-card-text>
        <v-container>
          <v-col>
            <v-row>
              <v-btn
                data-testid="topbar-import-menu-upload-btn"
                variant="flat"
                block
                :disabled="!datasetId || processing"
                @click="openUpload"
              >
                Import
              </v-btn>
            </v-row>
            <v-row data-testid="topbar-import-menu-additive">
              <v-switch
                v-model="additive"
                label="Additive"
              />
            </v-row>
            <div
              v-if="additive"
              data-testid="topbar-import-menu-prepend"
            >
              <v-text-field
                v-model="additivePrepend"
                label="Prepend to types"
                clearable
              />
            </div>
            <v-row data-testid="topbar-import-menu-mask-action">
              <v-select
                v-model="maskActionSelection"
                :items="maskActions"
                label="Mask Import Action"
                hide-details
              />
            </v-row>
          </v-col>
        </v-container>
      </v-card>
    </template>
  </v-menu>
</template>
