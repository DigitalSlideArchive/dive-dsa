<script lang="ts">
import {
  computed,
  defineComponent, onMounted, ref, Ref, watch,
} from 'vue';
import {
  cancelJob, deleteJob, getJobTypesStatus, getRecentJobs,
} from 'platform/web-girder/api/admin.service';
import type { GirderJob } from 'platform/web-girder/components/job/status';
import JobProgress from 'platform/web-girder/components/job/JobProgress.vue';
import { all, getByValue, Status } from 'platform/web-girder/components/job/status';
import moment from 'moment';
import { isObject } from 'lodash';
import { usePrompt } from 'dive-common/vue-utilities/prompt-service';
import { useJobs } from 'platform/web-girder/store/useJobs';

const JobStatus = all();
const JobStatusMap = {
  Cancelled: JobStatus.CANCELED,
  Error: JobStatus.ERROR,
  Success: JobStatus.SUCCESS,
  Inactive: JobStatus.INACTIVE,
  Running: JobStatus.RUNNING,
  Cancelling: JobStatus.WORKER_CANCELING,
} as Record<string, Status>;

export default defineComponent({
  name: 'AdminJobs',
  components: {
    JobProgress,
  },
  setup() {
    const limit = ref(50);
    const offset = ref(0);
    const { runningJobIds } = useJobs();
    const { prompt } = usePrompt();
    const table: Ref<(GirderJob & {type: string})[]> = ref([]);
    const jobTypes: Ref<string[]> = ref([]);
    const jobStatusList: Ref<string[]> = ref(['Cancelled', 'Error', 'Inactive', 'Running', 'Cancelling', 'Success']);
    const filterStatus: Ref<string[]> = ref(['Running', 'Error', 'Inactive']);
    const filterTypes: Ref<string[]> = ref([]);
    const trainingInputList: Ref<[string, number][]> = ref([]);
    const trainingListDialog = ref(false);
    const headers: Ref<{text: string; value: string}[]> = ref([
      { text: 'Title', value: 'title' },
      { text: 'Type', value: 'type' },
      { text: 'Login', value: 'login' },
      { text: 'User Dir', value: 'userDir' },
      { text: 'Created', value: 'created' },
      { text: 'Updated', value: 'modified' },
      { text: 'Status', value: 'status' },
      { text: 'Info', value: 'params' },
      { text: 'Actions', value: 'actions' },
    ]);
    const initTypes = async () => {
      const typesAndStatus = (await getJobTypesStatus());
      jobTypes.value = typesAndStatus.data.types;
      filterTypes.value = ['convert', 'Dive Metadata Slicer CLI Batch', 'slicer_cli_web_job', 'Slicer CLI Metadata Run', 'DIVE Batch Postprocess'];
    };
    const getData = async () => {
      const statusNums = filterStatus.value.map(
        (status) => JobStatusMap[status].value,
      ).filter((item) => item !== undefined);
      table.value = (await getRecentJobs(
        limit.value,
        offset.value,
        statusNums,
        filterTypes.value,
      )).data;
    };
    const data = computed(() => table.value.map(
      (item) => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        let params: Record<string, any> = {};
        if (isObject(item.kwargs)) {
          params = item.kwargs;
        } else if (typeof (item.kwargs) === 'string') {
          const temp = JSON.parse(item.kwargs);
          if (temp.params !== undefined) {
            params = temp.params;
          }
        }
        return {
          title: item?.title || 'Unknown',
          type: item.type,
          login: params?.user_login || 'Unknown',
          userDir: params?.user_id || 'Unknown',
          created: moment(item.created).format('MM/DD/YY @ h:mm a'),
          modified: moment(item.updated).format('MM/DD/YY @ h:mm a'),
          status: item.status,
          params,
          actions: item._id,
        };
      },
    ));
    onMounted(async () => {
      await initTypes();
      await getData();
    });

    watch(runningJobIds, async (prev: boolean, current: boolean) => {
      if (prev !== current) {
        await getData();
      }
    });

    const formatStatus = (status: number, updated: string) => {
      const statusDef = getByValue(status);
      return {
        statusText: statusDef.text,
        statusColor: statusDef.color,
        statusTextColor: 'white',
        statusIcon: statusDef.icon,
        updateString: moment(updated).format('dddd, MMMM D, YYYY @ h:mm a'),
        progressNumber: 100,
        indeterminate: statusDef.indeterminate || statusDef.value === 2,
        class: statusDef.indeterminate || statusDef.value === 2 ? ['mdi-spin'] : undefined,
      };
    };
    const getJobStatusColor = (status: string) => JobStatusMap[status]?.color || 'default';
    const removeTypeChip = (item: string) => {
      filterTypes.value.splice(filterTypes.value.indexOf(item), 1);
      filterTypes.value = [...filterTypes.value];
      getData();
    };
    const removeStatusChip = (item: string) => {
      filterStatus.value.splice(filterStatus.value.indexOf(item), 1);
      filterStatus.value = [...filterStatus.value];
      getData();
    };

    const modifyJob = async (state: 'Delete' | 'Cancel', jobId: string, title: string) => {
      const result = await prompt({
        title: `${state} Job`,
        text: [`Do you want to ${state} the following job?`, title],
        confirm: true,
      });
      if (!result) {
        return;
      }
      if (state === 'Delete') {
        await deleteJob(jobId);
      } else if (state === 'Cancel') {
        await cancelJob(jobId);
      }
      await getData();
    };

    const viewTrainingList = (inputList: [string, number][]) => {
      trainingInputList.value = inputList;
      trainingListDialog.value = true;
    };

    return {
      table,
      headers,
      data,
      getData,
      formatStatus,
      jobTypes,
      jobStatusList,
      filterTypes,
      filterStatus,
      removeTypeChip,
      removeStatusChip,
      getJobStatusColor,
      modifyJob,
      // View Training Datasets
      viewTrainingList,
      trainingInputList,
      trainingListDialog,
    };
  },

});
</script>

<template>
  <v-container>
    <v-card data-testid="girder-admin-jobs-card">
      <v-card-title> Recent Jobs </v-card-title>
      <v-card-text>
        <v-row data-testid="girder-admin-jobs-type-filter">
          <v-combobox
            v-model="filterTypes"
            :items="jobTypes"
            chips
            label="Job Types"
            multiple
            variant="outlined"
            @change="getData"
          >
            <template
              #selection="{
                attrs, item, select, selected,
              }"
            >
              <v-chip
                v-bind="attrs"
                :model-value="selected"
                closable
                @click="select"
                @click:close="removeTypeChip(item)"
              >
                <strong>{{ item }}</strong>&nbsp;
              </v-chip>
            </template>
          </v-combobox>
        </v-row>
        <v-row data-testid="girder-admin-jobs-status-filter">
          <v-combobox
            v-model="filterStatus"
            :items="jobStatusList"
            chips
            label="Job Statuses"
            multiple
            variant="outlined"
            @change="getData"
          >
            <template
              #selection="{
                attrs, item, select, selected,
              }"
            >
              <v-chip
                v-bind="attrs"
                :model-value="selected"
                :color="getJobStatusColor(item)"
                closable
                @click="select"
                @click:close="removeStatusChip(item)"
              >
                <strong>{{ item }}</strong>&nbsp;
              </v-chip>
            </template>
          </v-combobox>
        </v-row>
        <v-data-table
          :headers="headers"
          :items="data"
          item-key="Title"
          :items-per-page="-1"
          hide-default-footer
          class="elevation-1"
          data-testid="girder-admin-jobs-table"
        >
          <template #item.userDir="{ item }">
            <div v-if="item.userDir === 'Unknown'">
              Unknown
            </div>
            <v-tooltip
              v-else
              location="bottom"
            >
              <template #activator="{ on, attrs }">
                <v-btn
                  v-bind="attrs"
                  size="small"
                  variant="flat"
                  :to="`/user/${item.userDir}`"
                  color="info"
                  class="ma-1"
                  v-on="on"
                >
                  <v-icon size="small">
                    mdi-account
                  </v-icon>
                </v-btn>
              </template>
              <span>Launch User Directory</span>
            </v-tooltip>
          </template>
          <template #item.type="{ item }">
            {{ item.type }}
          </template>
          <template #item.status="{ item }">
            <JobProgress :formatted-job="formatStatus(item.status)" />
          </template>
          <template #item.params="{ item }">
            <div v-if="item.type === 'pipelines'">
              <div v-if="item.params.input_folder">
                <v-tooltip
                  location="bottom"
                >
                  <template #activator="{ on, attrs }">
                    <v-btn
                      v-bind="attrs"
                      size="x-small"
                      variant="flat"
                      :to="{ name: 'viewer', params: { id: item.params.input_folder } }"
                      color="info"
                      class="ml-0"
                      v-on="on"
                    >
                      <v-icon size="small">
                        mdi-eye
                      </v-icon>
                    </v-btn>
                  </template>
                  <span>Launch dataset viewer</span>
                </v-tooltip>
              </div>
            </div>
            <div v-if="item.type === 'training'">
              <div v-if="item.params.dataset_input_list">
                <v-tooltip
                  location="bottom"
                >
                  <template #activator="{ on, attrs }">
                    <v-btn
                      v-bind="attrs"
                      size="x-small"
                      variant="flat"
                      color="info"
                      class="ml-0"
                      v-on="on"
                      @click="viewTrainingList(item.params.dataset_input_list)"
                    >
                      <v-icon size="small">
                        mdi-eye
                      </v-icon>
                    </v-btn>
                  </template>
                  <span>View Training List</span>
                </v-tooltip>
              </div>
            </div>
          </template>
          <template #item.actions="{ item }">
            <v-tooltip location="bottom">
              <template #activator="{ on, attrs }">
                <v-btn
                  v-bind="attrs"
                  size="x-small"
                  variant="flat"
                  :href="`/#job/${item.actions}`"
                  color="info"
                  class="ma-2"
                  v-on="on"
                >
                  <v-icon size="small">
                    mdi-text-box-outline
                  </v-icon>
                </v-btn>
              </template>
              <span>View job logs and manage job</span>
            </v-tooltip>
            <v-tooltip
              v-if="item.status < 3 "
              location="bottom"
            >
              <template #activator="{ on, attrs }">
                <v-btn
                  v-bind="attrs"
                  size="x-small"
                  variant="flat"
                  color="warning"
                  class="ma-2"
                  v-on="on"
                  @click="modifyJob('Cancel', item.actions, item.title)"
                >
                  <v-icon size="small">
                    mdi-close-circle-outline
                  </v-icon>
                </v-btn>
              </template>
              <span>Cancel Job</span>
            </v-tooltip>
            <v-tooltip
              location="bottom"
            >
              <template #activator="{ on, attrs }">
                <v-btn
                  v-bind="attrs"
                  size="x-small"
                  variant="flat"
                  color="error"
                  class="ma-2"
                  v-on="on"
                  @click="modifyJob('Delete', item.actions, item.title)"
                >
                  <v-icon size="small">
                    mdi-delete
                  </v-icon>
                </v-btn>
              </template>
              <span>Delete Job</span>
            </v-tooltip>
          </template>
        </v-data-table>
      </v-card-text>
    </v-card>
    <v-dialog
      v-model="trainingListDialog"
      width="250"
      color="blue-grey-darken-4"
    >
      <v-card data-testid="dialog-admin-training">
        <v-card-title> Training Datasets </v-card-title>
        <v-card-text>
          <v-row
            v-for="(item, index) in trainingInputList"
            :key="item[0]"
            class="my-2 mx-auto"
          >
            <v-col>
              <span> Training Dataset # {{ index }} </span>
            </v-col>
            <v-col>
              <v-tooltip
                location="bottom"
              >
                <template #activator="{ on, attrs }">
                  <v-btn
                    v-bind="attrs"
                    variant="flat"
                    size="small"
                    :to="{ name: 'viewer', params: { id: item[0] } }"
                    color="info"
                    class="mx-3"
                    v-on="on"
                  >
                    <v-icon size="small">
                      mdi-eye
                    </v-icon>
                  </v-btn>
                </template>
                <span>Launch dataset viewer</span>
              </v-tooltip>
            </v-col>
          </v-row>
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn
            color="default"
            variant="flat"
            @click="trainingListDialog = false"
          >
            Dismiss
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </v-container>
</template>
