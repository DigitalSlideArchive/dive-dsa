<script lang="ts">
import {
  computed,
  defineComponent,
  ref,
  shallowRef,
  toRef,
  watch,
  PropType,
  Ref,
  mergeProps,
} from 'vue';
import {
  usePendingSaveCount, useHandler, useTrackFilters, useRevisionId, useMasks,
} from 'vue-media-annotator/provides';
import AutosavePrompt from 'dive-common/components/AutosavePrompt.vue';
import { useRequest } from 'dive-common/use';
import {
  DatasetSourceMedia, getDataset, getDatasetMedia, getUri,
} from 'platform/web-girder/api';
import { GirderMetadataStatic } from 'platform/web-girder/constants';
import {
  ImageSequenceType, MultiType, VideoType,
} from 'dive-common/constants';
import { useGirderConfig } from 'platform/web-girder/store/useGirderConfig';

export default defineComponent({
  components: { AutosavePrompt },
  props: {
    datasetIds: {
      type: Array as PropType<string[]>,
      default: () => [],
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
  },
  setup(props) {
    const { girderState } = useGirderConfig();
    const savePrompt = ref(false);
    let currentSaveUrl = '';
    /** State populated from provides if the dialog exists inside a viewer context */
    let save = () => Promise.resolve();
    // Keep the provided refs rather than copies, so edits made after the dialog
    // is set up reach the save prompt and the export options.
    const inViewer = props.blockOnUnsaved;
    const pendingSaveCount: Readonly<Ref<number>> = inViewer ? usePendingSaveCount() : ref(0);
    const checkedTypes: Readonly<Ref<readonly string[]>> = inViewer
      ? useTrackFilters().checkedTypes : ref([]);
    const revisionId: Readonly<Ref<number | undefined>> = inViewer
      ? useRevisionId() : ref(undefined);
    const hasMasks = ref(false);
    if (inViewer) {
      save = useHandler().save;
      const { editorOptions } = useMasks();
      hasMasks.value = editorOptions.hasMasks.value;
      watch(editorOptions.hasMasks, (val) => {
        hasMasks.value = val;
      });
    }

    /** Resolve admin download restrictions; media prevented by default when unset */
    const downloadRestrictions = computed(() => {
      const settings = girderState.value.DownloadRestrictionSettings;
      const preventAll = settings?.preventAllDownloads ?? false;
      return {
        preventAll,
        preventMedia: preventAll || (settings?.preventMediaDownloads ?? true),
        preventTrack: preventAll || (settings?.preventTrackDownloads ?? false),
        preventConfig: preventAll || (settings?.preventConfigDownloads ?? false),
      };
    });

    const downloadsAllowed = computed(() => {
      const r = downloadRestrictions.value;
      return !r.preventAll && !(r.preventMedia && r.preventTrack && r.preventConfig);
    });

    const canExportMedia = computed(() => !downloadRestrictions.value.preventMedia);
    const canExportTracks = computed(() => !downloadRestrictions.value.preventTrack);
    const canExportConfig = computed(() => !downloadRestrictions.value.preventConfig);
    const canExportEverything = computed(() => (
      !downloadRestrictions.value.preventAll
      && (canExportMedia.value || canExportTracks.value || canExportConfig.value)
    ));

    async function doExport({ forceSave = false, url }: { url?: string; forceSave?: boolean }) {
      if (pendingSaveCount.value > 0 && forceSave) {
        try {
          await save();
        } finally {
          savePrompt.value = false;
        }
      } else if (pendingSaveCount.value > 0 && url) {
        savePrompt.value = true;
        currentSaveUrl = url;
        return;
      }
      if (url) {
        window.location.assign(url);
      } else if (forceSave && currentSaveUrl) {
        window.location.assign(currentSaveUrl);
      } else {
        throw new Error('Expected either url OR forceSave and currentSaveUrl');
      }
    }
    const menuOpen = ref(false);
    const excludeBelowThreshold = ref(true);
    const excludeUncheckedTypes = ref(false);
    const singleDataSetId: Ref<string|null> = ref(null);
    const dataset = shallowRef(null as GirderMetadataStatic | null);
    const datasetMedia = shallowRef(null as DatasetSourceMedia | null);
    const { request, error } = useRequest();
    const loadDatasetMeta = () => request(async () => {
      if (props.datasetIds.length > 1) {
        singleDataSetId.value = null;
        dataset.value = null;
      } else {
        [singleDataSetId.value] = props.datasetIds;
      }
      if (menuOpen.value && singleDataSetId.value) {
        dataset.value = (await getDataset(singleDataSetId.value)).data;
        if (dataset.value.type === 'video') {
          datasetMedia.value = (await getDatasetMedia(singleDataSetId.value)).data;
        }
      }
    });
    watch([toRef(props, 'datasetIds'), menuOpen], loadDatasetMeta);
    const exportUrls = computed(() => {
      const params = {
        excludeBelowThreshold: excludeBelowThreshold.value,
        typeFilter: excludeUncheckedTypes.value ? JSON.stringify(checkedTypes.value) : undefined,
      };
      const includeMedia = canExportMedia.value;
      const includeDetections = canExportTracks.value;
      if (singleDataSetId.value) {
        let exportMediaUrl: string | undefined;
        if (canExportMedia.value) {
          if (dataset.value?.type === 'video') {
            exportMediaUrl = datasetMedia.value?.video?.url;
          } else {
            exportMediaUrl = getUri({
              url: 'dive_dataset/export',
              params: {
                ...params,
                includeDetections: false,
                includeMedia: true,
                folderIds: JSON.stringify([singleDataSetId.value]),
              },
            });
          }
        }
        return {
          exportAllUrl: getUri({
            url: 'dive_dataset/export',
            params: {
              ...params,
              includeMedia,
              includeDetections,
              folderIds: JSON.stringify([singleDataSetId.value]),
            },
          }),
          exportMediaUrl,
          exportDetectionsUrl: canExportTracks.value
            ? getUri({
              url: 'dive_annotation/export',
              params: {
                ...params,
                folderId: singleDataSetId.value,
                revisionId: revisionId.value,
              },
            })
            : undefined,
          exportDetectionsUrlTrackJSON: canExportTracks.value
            ? getUri({
              url: 'dive_annotation/export',
              params: {
                ...params,
                folderId: singleDataSetId.value,
                revisionId: revisionId.value,
                format: 'dive_json',
              },
            })
            : undefined,
          exportMasksUrl: canExportTracks.value
            ? getUri({
              url: 'dive_annotation/export',
              params: {
                ...params,
                folderId: singleDataSetId.value,
                revisionId: revisionId.value,
                format: 'masks',
              },
            })
            : undefined,
          exportConfigurationUrl: canExportConfig.value
            ? getUri({
              url: `dive_dataset/${singleDataSetId.value}/export_configuration`,
            })
            : undefined,
        };
      }
      return {
        exportAllUrl: canExportEverything.value
          ? getUri({
            url: 'dive_dataset/export',
            params: {
              folderIds: JSON.stringify(props.datasetIds),
              includeMedia,
              includeDetections,
            },
          })
          : undefined,
      };
    });
    const mediaType = computed(() => {
      if (dataset.value === null) return null;
      const { type } = dataset.value;
      if (type === MultiType) throw new Error('Cannot export multicamera dataset');
      return {
        [ImageSequenceType]: 'Image Sequence',
        [VideoType]: 'Video',
      }[type];
    });
    return {
      error,
      dataset,
      mediaType,
      excludeBelowThreshold,
      excludeUncheckedTypes,
      menuOpen,
      exportUrls,
      checkedTypes,
      revisionId,
      savePrompt,
      singleDataSetId,
      doExport,
      hasMasks,
      downloadsAllowed,
      mergeProps,
      canExportMedia,
      canExportTracks,
      canExportConfig,
      canExportEverything,
    };
  },
});
</script>

<template>
  <v-menu
    v-if="downloadsAllowed"
    v-model="menuOpen"
    :close-on-content-click="false"
    v-bind="menuOptions"
    max-width="280"
  >
    <template #activator="{ props: menuProps }">
      <v-tooltip location="bottom">
        <template #activator="{ props: tooltipProps }">
          <v-btn
            class="ma-0"
            v-bind="mergeProps(buttonOptions, tooltipProps, menuProps)"
            :disabled="!datasetIds.length"
            data-testid="girder-download-btn"
          >
            <v-icon>
              mdi-download
            </v-icon>
            <span
              v-show="buttonOptions.block"
              class="pl-1"
            >
              Download
            </span>
            <v-spacer />
            <v-icon v-if="menuOptions.right">
              mdi-chevron-right
            </v-icon>
          </v-btn>
        </template>
        <span>Download media and annotations</span>
      </v-tooltip>
    </template>
    <template #default>
      <AutosavePrompt
        v-model="savePrompt"
        @save="doExport({ forceSave: true })"
      />
      <v-card
        border
        data-testid="girder-download-menu"
      >
        <v-card-title>
          Download options
        </v-card-title>
        <v-alert
          v-if="revisionId"
          type="info"
          rounded="0"
        >
          Revision {{ revisionId }} selected
        </v-alert>
        <v-alert
          v-if="error"
          color="error"
          class="mx-2"
        >
          <p class="text-headline-small">
            Error
          </p>
          {{ error }}
        </v-alert>

        <template v-if="dataset !== null && mediaType !== null">
          <template v-if="canExportMedia">
            <v-card-text class="pb-0">
              Zip all {{ mediaType }} files only
            </v-card-text>
            <v-card-actions>
              <v-btn
                variant="flat"
                block
                target="_blank"
                rel="noopener"
                :disabled="!exportUrls.exportMediaUrl"
                :href="exportUrls.exportMediaUrl"
              >
                {{ mediaType }}
              </v-btn>
            </v-card-actions>
          </template>

          <template v-if="canExportTracks">
            <v-card-text class="pb-2">
              <div>Get latest annotation csv only</div>
              <template v-if="dataset.confidenceFilters">
                <div data-testid="girder-download-exclude-threshold">
                  <v-checkbox
                    v-model="excludeBelowThreshold"
                    label="exclude tracks below confidence threshold"
                    density="compact"
                    hide-details
                  />
                </div>
                <div class="pt-2">
                  <span>Current thresholds:</span>
                  <span
                    v-for="(val, key) in dataset.confidenceFilters"
                    :key="key"
                    class="pt-2"
                  >
                    ({{ key }}, {{ val }})
                  </span>
                </div>
              </template>

              <template v-if="checkedTypes.length">
                <div data-testid="girder-download-checked-types">
                  <v-checkbox
                    v-model="excludeUncheckedTypes"
                    label="export checked types only"
                    density="compact"
                    hint="Export only the track types currently enabled in the type filter"
                    persistent-hint
                    class="pt-0"
                  />
                </div>
              </template>
            </v-card-text>

            <v-card-actions>
              <v-menu
                location="bottom end"
                max-width="180"
              >
                <template #activator="{ props }">
                  <v-btn
                    variant="flat"
                    block
                    class="export-split"
                    :disabled="!exportUrls.exportDetectionsUrl"
                    @click="doExport({ url: exportUrls && exportUrls.exportDetectionsUrlTrackJSON })"
                  >
                    <span
                      v-if="exportUrls.exportDetectionsUrl"
                      class="export-split-label"
                    >annotations</span>
                    <span
                      v-else
                      class="export-split-label"
                    >detections unavailable</span>
                    <v-icon
                      v-if="exportUrls.exportDetectionsUrl"
                      class="button-dropdown"
                      v-bind="props"
                    >
                      mdi-chevron-down
                    </v-icon>
                  </v-btn>
                </template>
                <v-card border>
                  <v-list density="compact">
                    <v-list-item
                      style="align-items:center"
                      @click="doExport({
                        url: exportUrls
                          && exportUrls.exportDetectionsUrl,
                      })"
                    >
                      <v-list-item-title>ViameCSV</v-list-item-title>
                    </v-list-item>
                    <v-list-item
                      v-if="hasMasks"
                      style="align-items:center"
                      @click="doExport({
                        url: exportUrls
                          && exportUrls.exportMasksUrl,
                      })"
                    >
                      <v-list-item-title>Masks</v-list-item-title>
                    </v-list-item>
                  </v-list>
                </v-card>
              </v-menu>
            </v-card-actions>
          </template>

          <template v-if="canExportConfig">
            <v-card-text class="pb-0">
              Export the dataset configuration, including
              attribute definitions, types, styles, and thresholds.
            </v-card-text>
            <v-card-actions>
              <v-spacer />
              <v-btn
                variant="flat"
                block
                @click="doExport({ url: exportUrls && exportUrls.exportConfigurationUrl })"
              >
                Configuration
              </v-btn>
            </v-card-actions>
          </template>

          <template v-if="canExportEverything">
            <v-card-text class="pb-0">
              Zip allowed content recursively from all sub-folders
              <span v-if="!canExportMedia">(media excluded)</span>
            </v-card-text>
            <v-card-actions>
              <v-spacer />
              <v-btn
                variant="flat"
                block
                @click="doExport({ url: exportUrls && exportUrls.exportAllUrl })"
              >
                Everything
              </v-btn>
            </v-card-actions>
          </template>
        </template>
        <template v-else-if="exportUrls.exportAllUrl !== undefined">
          <v-card-text class="pb-0">
            Zip allowed content from all selected dataset folders
            <span v-if="!canExportMedia">(media excluded)</span>
          </v-card-text>
          <v-card-actions>
            <v-spacer />
            <v-btn
              variant="flat"
              block
              @click="doExport({ url: exportUrls && exportUrls.exportAllUrl })"
            >
              Everything
            </v-btn>
          </v-card-actions>
        </template>
      </v-card>
    </template>
  </v-menu>
</template>

<style scoped>
.export-split :deep(.v-btn__content) {
  width: 100%;
}
.export-split-label {
  flex: 1 1 auto;
}
.button-dropdown {
  flex: 0 0 auto;
  border-left: 1px solid currentColor;
  padding-left: 8px;
  margin-left: 8px;
}
</style>
