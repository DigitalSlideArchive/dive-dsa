<script lang="ts">
import {
  computed, defineComponent, onBeforeUnmount, onMounted, ref, watch, Ref, mergeProps,
} from 'vue';

import Viewer from 'dive-common/components/Viewer.vue';
import NavigationTitle from 'dive-common/components/NavigationTitle.vue';
import ImportAnnotations from 'dive-common/components/ImportAnnotations.vue';
import DIVETools from 'dive-common/components/DIVETools.vue';
import SidebarContext from 'dive-common/components/SidebarContext.vue';
import context from 'dive-common/store/context';
import { useBrand } from 'platform/web-girder/store/useBrand';
import { useDataset } from 'platform/web-girder/store/useDataset';
import { useJobs } from 'platform/web-girder/store/useJobs';
import { useLocation } from 'platform/web-girder/store/useLocation';
import { usePrompt } from 'dive-common/vue-utilities/prompt-service';
import ConfigurationEditor from 'dive-common/components/ConfigurationEditor.vue';
import VisualMaskSidebar from 'dive-common/components/VisualMaskSidebar.vue';
import { UISettingsKey } from 'vue-media-annotator/ConfigurationManager';

import { useRouter } from 'vue-router';
import { getFolder } from 'platform/web-girder/api';
import JobsTab from './JobsTab.vue';
import Export from './Export.vue';
import Clone from './Clone.vue';
import ViewerAlert from './ViewerAlert.vue';
import RevisionHistory from './RevisionHistory.vue';
import AnnotationDataBrowser from './AnnotationDataBrowser.vue';
import SlicerTaskRunnerVue from './SlicerTaskRunner.vue';

// v2 `outlined` + `text` + `depressed` was a transparent button with a border.
const buttonOptions = {
  variant: 'outlined',
  color: 'grey-lighten-1',
  class: ['mx-1'],
};

const menuOptions = {
  location: 'bottom',
};

context.register({
  component: RevisionHistory,
  description: 'Revision History',
  width: 300,
});

context.register({
  component: SlicerTaskRunnerVue,
  description: 'Slicer Tasks',
  width: 500,
});

/**
 * ViewerLoader is responsible for loading
 * data from girder.
 */
export default defineComponent({
  components: {
    Clone,
    Export,
    JobsTab,
    NavigationTitle,
    Viewer,
    ImportAnnotations,
    RevisionHistory,
    SidebarContext,
    ViewerAlert,
    DIVETools,
    ConfigurationEditor,
    VisualMaskSidebar,
    AnnotationDataBrowser,
    ...context.getComponents(),
  },

  // TODO: This will require an import from vue-router for Vue3 compatibility
  async beforeRouteLeave(to, from, next) {
    if (await this.viewerRef.navigateAwayGuard()) {
      next();
    }
  },

  props: {
    id: {
      type: String,
      required: true,
    },
    revision: {
      type: String,
      default: undefined,
    },
  },

  setup(props) {
    const router = useRouter();
    const { prompt } = usePrompt();
    const viewerRef = ref();
    const { brandData } = useBrand();
    const { meta: datasetMeta } = useDataset();
    const jobs = useJobs();
    const { locationRoute } = useLocation();
    const revisionNum = computed(() => {
      const parsed = Number.parseInt(props.revision, 10);
      if (Number.isNaN(parsed)) return undefined;
      return parsed;
    });
    const currentJob = computed(() => jobs.datasetCompleteJobs(props.id));
    const runningPipelines = computed(() => {
      const results: string[] = [];
      if (jobs.datasetRunningState(props.id)) {
        results.push(props.id);
      }
      return results;
    });
    const datasetRunning = computed(() => jobs.datasetRunningState(props.id));

    // Girder AccessType.WRITE. Users below it can't save, so open the dataset
    // read-only. Defaults to writable if the lookup fails. null while the
    // lookup is in flight: read-only until the answer arrives.
    const GIRDER_ACCESS_WRITE = 1;
    const canWrite = ref<boolean | null>(null);
    let accessRequest = 0;
    async function loadAccessLevel(datasetId: string) {
      // Ignore a late answer for a dataset the user has since left.
      accessRequest += 1;
      const request = accessRequest;
      canWrite.value = null;
      let writable = true;
      try {
        const { data } = await getFolder(datasetId);
        writable = ((data as { _accessLevel?: number })?._accessLevel ?? GIRDER_ACCESS_WRITE)
          >= GIRDER_ACCESS_WRITE;
      } catch {
        writable = true;
      }
      if (request === accessRequest) {
        canWrite.value = writable;
      }
    }
    const readOnlyReason = computed(() => {
      if (canWrite.value === false) return 'view-only access';
      if (canWrite.value === null) return 'checking access';
      if (datasetRunning.value) return 'a pipeline is running';
      return '';
    });
    watch(() => props.id, (datasetId) => {
      loadAccessLevel(datasetId);
    }, { immediate: true });

    if (props.revision) {
      /* When a revision is loaded, toggle the revision history on */
      context.state.active = 'RevisionHistory';
    }

    watch(currentJob, async () => {
      if (currentJob.value !== false && currentJob.value !== undefined) {
        if (currentJob.value.success) {
          const result = await prompt({
            title: 'Pipeline Finished',
            text: [`Pipeline: ${currentJob.value.title}`,
              'finished running on the current dataset.  Click reload to load the annotations.  The current annotations will be replaced with the pipeline output.',
            ],
            confirm: true,
            positiveButton: 'Reload',
            negativeButton: '',
          });
          jobs.removeCompleteJob({ datasetId: props.id });
          if (result) {
            viewerRef.value.reloadAnnotations();
          }
        } else {
          await prompt({
            title: 'Pipeline Incomplete',
            text: [`Pipeline: ${currentJob.value.title}`,
              'either failed or was cancelled by the user',
            ],
          });
          jobs.removeCompleteJob({ datasetId: props.id });
        }
      }
    });

    onMounted(() => {
      window.addEventListener('beforeunload', viewerRef.value.warnBrowserExit);
    });

    onBeforeUnmount(() => {
      window.removeEventListener('beforeunload', viewerRef.value.warnBrowserExit);
    });

    function routeRevision(revisionId: number) {
      router.replace({
        name: 'revision viewer',
        params: { id: props.id, revision: revisionId.toString() },
      });
    }
    const configMan: Ref<Record<UISettingsKey | string,
    boolean | boolean[] | undefined> | null> = ref(null);
    const enabledUISettings = (map: Record<UISettingsKey | string,
    boolean | boolean[] | undefined>) => {
      configMan.value = map;
    };

    const getSetting = (key: UISettingsKey) => {
      if (configMan.value) {
        if (configMan.value[key] === undefined) {
          return true;
        }
        return configMan.value[key];
      }
      return true;
    };
    const enabledFeatures = computed(() => {
      if (configMan.value !== null) {
        const retData = {
          data: getSetting('UIData'),
          jobs: getSetting('UIJobs'),
          toolbox: getSetting('UIToolBox'),
          slicerCLI: getSetting('UISlicerCLI'),
          import: getSetting('UIImport'),
          export: getSetting('UIExport'),
          clone: getSetting('UIClone'),
        };
        return retData;
      }
      return {
        data: false,
        jobs: false,
        toolbox: false,
        slicerCLI: false,
        import: false,
        export: false,
        clone: false,

      };
    });

    return {
      mergeProps,
      buttonOptions,
      brandData,
      context,
      menuOptions,
      revisionNum,
      viewerRef,
      currentJob,
      runningPipelines,
      datasetRunning,
      canWrite,
      readOnlyReason,
      locationRoute,
      datasetMeta,
      routeRevision,
      enabledFeatures,
      enabledUISettings,
    };
  },
});
</script>

<template>
  <Viewer
    :id="id"
    :key="id"
    ref="viewerRef"
    :revision="revisionNum"
    :read-only-mode="!!datasetRunning || !canWrite"
    :read-only-reason="readOnlyReason"
    @get-ui-settings="enabledUISettings($event)"
  >
    <template #title>
      <ViewerAlert />
      <div class="dive-nav-brand">
        <NavigationTitle :name="brandData.name" />
        <v-tabs
          stacked
          hide-slider
          class="viewer-nav-tabs"
          data-testid="topbar-nav-tabs"
        >
          <v-tab
            v-if="enabledFeatures.data"
            :to="locationRoute"
            data-testid="topbar-data-tab"
          >
            Data
            <v-icon>mdi-database</v-icon>
          </v-tab>
          <JobsTab v-if="enabledFeatures.jobs" />
        </v-tabs>
      </div>
    </template>
    <template #prevnextmiddle>
      <annotation-data-browser
        :dataset-id="id"
      />
    </template>
    <template #title-right>
      <v-tooltip
        v-if="enabledFeatures['slicerCLI']"
        location="bottom"
      >
        <template #activator="{ props }">
          <v-btn
            class="ma-0"
            v-bind="mergeProps(buttonOptions, props)"
            data-testid="slicer-task-runner-btn"
            @click="context.toggle('SlicerTaskRunner')"
          >
            <div>
              <v-icon>
                mdi-docker
              </v-icon>
              <span
                v-show="buttonOptions.block"
                class="pl-1"
              >
                Tools
              </span>
            </div>
          </v-btn>
        </template>
        <span> Tools for Running Slicer-CLI Docker tasks</span>
      </v-tooltip>
      <DIVETools
        v-if="enabledFeatures['toolbox']"
        :button-options="buttonOptions"
        :menu-options="menuOptions"
      />
      <ImportAnnotations
        v-if="enabledFeatures['import']"
        :button-options="buttonOptions"
        :menu-options="menuOptions"
        :read-only-mode="!!datasetRunning || revisionNum !== undefined || !canWrite"
        :dataset-id="id"
        block-on-unsaved
      />
      <Export
        v-if="enabledFeatures['export']"
        v-bind="{ buttonOptions, menuOptions }"
        :dataset-ids="[id]"
        block-on-unsaved
      />
      <Clone
        v-if="datasetMeta && enabledFeatures['clone']"
        v-bind="{ buttonOptions, menuOptions }"
        :dataset-id="id"
        :revision="revisionNum"
      />
      <ConfigurationEditor
        :button-options="buttonOptions"
        :menu-options="menuOptions"
      />
    </template>
    <template #right-sidebar>
      <SidebarContext>
        <template #default="{ name, subCategory }">
          <component
            :is="name"
            :sub-category="subCategory"
            @update:revision="routeRevision"
          />
        </template>
      </SidebarContext>
    </template>
  </Viewer>
</template>
