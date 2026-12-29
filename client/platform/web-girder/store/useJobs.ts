import { computed, ref } from 'vue';
import type { GirderJob } from 'platform/web-girder/components/job/status';
import { all } from 'platform/web-girder/components/job/status';

import eventBus from 'platform/web-girder/eventBus';
import girderRest from 'platform/web-girder/plugins/girder';
import type { JobState } from './types';

const JobStatus = all();
const NonRunningStates = [
  JobStatus.CANCELED.value,
  JobStatus.ERROR.value,
  JobStatus.SUCCESS.value,
];

type DiveGirderJob = GirderJob & { type?: string; title?: string; dataset_id?: string };

function datasetIdOf(job: DiveGirderJob): string | null {
  if (job.dataset_id == null || job.dataset_id === '') {
    return null;
  }
  return String(job.dataset_id);
}

const jobIds = ref<JobState['jobIds']>({});
const datasetStatus = ref<JobState['datasetStatus']>({});
const completeJobsInfo = ref<JobState['completeJobsInfo']>({});

const runningJobIds = computed(() => (
  Object.values(jobIds.value).filter((v) => !NonRunningStates.includes(v)).length >= 1
));

export function useJobs() {
  function getJobIds(): JobState['jobIds'] {
    return jobIds.value;
  }

  function setJobState({ jobId, value }: { jobId: string; value: number }) {
    jobIds.value = { ...jobIds.value, [jobId]: value };
  }

  function setDatasetStatus({ datasetId, status, jobId }:
    { datasetId: string; status: number; jobId: string }) {
    datasetStatus.value = { ...datasetStatus.value, [datasetId]: { status, jobId } };
  }

  function setCompleteJobsInfo({
    datasetId, type, title, success,
  }:
    { datasetId: string; type: string; title: string; success: boolean }) {
    completeJobsInfo.value = {
      ...completeJobsInfo.value,
      [datasetId]: { type, title, success },
    };
  }

  function removeCompleteJobsInfo({ datasetId }: { datasetId: string }) {
    if (datasetId in completeJobsInfo.value) {
      const next = { ...completeJobsInfo.value };
      delete next[datasetId];
      completeJobsInfo.value = next;
    }
  }

  function datasetRunningState(datasetId: string): string | false {
    if (datasetId in datasetStatus.value
      && !NonRunningStates.includes(datasetStatus.value[datasetId].status)) {
      return `/girder/#job/${datasetStatus.value[datasetId].jobId}`;
    }
    return false;
  }

  function datasetCompleteJobs(datasetId: string):
    | false
    | { type: string; title: string; success: boolean } {
    if (datasetId in completeJobsInfo.value) {
      return completeJobsInfo.value[datasetId];
    }
    return false;
  }

  function removeCompleteJob({ datasetId }: { datasetId: string }) {
    removeCompleteJobsInfo({ datasetId });
  }

  /**
   * Optimistically mark jobs as running so Jobs tab / folder spinners update
   * immediately after postprocess. Live status still comes from websockets
   * (same as ../dive useJobs), not from polling.
   */
  function trackJobs({
    jobIds: ids, datasetId, status = JobStatus.QUEUED.value,
  }: { jobIds: string[]; datasetId?: string; status?: number }) {
    ids.forEach((jobId) => {
      const id = String(jobId);
      setJobState({ jobId: id, value: status });
      if (datasetId) {
        setDatasetStatus({ datasetId: String(datasetId), status, jobId: id });
      }
    });
  }

  function applyJobUpdate(job: DiveGirderJob) {
    setJobState({ jobId: job._id, value: job.status });
    const datasetId = datasetIdOf(job);
    if (datasetId) {
      setDatasetStatus({ datasetId, status: job.status, jobId: job._id });
      if (NonRunningStates.includes(job.status)) {
        setCompleteJobsInfo({
          datasetId,
          type: job.type as string,
          title: job.title as string,
          success: job.status === JobStatus.SUCCESS.value,
        });
      }
    }
  }

  function updateJobs() {
    const getJobs = async () => {
      const { data: runningJobs } = await girderRest.get<DiveGirderJob[]>('/job', {
        params: {
          statuses: `[${JobStatus.RUNNING.value}, ${JobStatus.QUEUED.value}, ${JobStatus.INACTIVE.value}]`,
        },
      });
      runningJobs.forEach((job) => applyJobUpdate(job));
    };
    return getJobs();
  }

  return {
    jobIds,
    datasetStatus,
    completeJobsInfo,
    runningJobIds,
    getJobIds,
    setJobState,
    setDatasetStatus,
    setCompleteJobsInfo,
    removeCompleteJobsInfo,
    datasetRunningState,
    datasetCompleteJobs,
    removeCompleteJob,
    trackJobs,
    updateJobs,
  };
}

/**
 * Match ../dive useJobs.initJobs: seed from GET /job, then rely on
 * girderRest `message:job_status` websocket events (no polling).
 * Every status event refreshes the data browser so Launch Annotator appears
 * when convert sets meta.annotate.
 */
export async function init() {
  const jobs = useJobs();

  function updateJob(job: DiveGirderJob) {
    jobs.setJobState({ jobId: job._id, value: job.status });
    const datasetId = datasetIdOf(job);
    if (datasetId) {
      jobs.setDatasetStatus({ datasetId, status: job.status, jobId: job._id });
      if (job.type !== undefined && NonRunningStates.includes(job.status)) {
        jobs.setCompleteJobsInfo({
          datasetId,
          type: job.type,
          title: job.title as string,
          success: job.status === JobStatus.SUCCESS.value,
        });
      }
    }
  }

  girderRest.$on('message:job_status', ({ data: job }: { data: DiveGirderJob }) => {
    updateJob(job);
    eventBus.$emit('refresh-data-browser');
  });

  try {
    const { data: runningJobs } = await girderRest.get<DiveGirderJob[]>('/job', {
      params: {
        statuses: `[${JobStatus.RUNNING.value}, ${JobStatus.QUEUED.value}, ${JobStatus.INACTIVE.value}]`,
      },
    });
    runningJobs.forEach(updateJob);
  } catch {
    // Token may not be ready yet; login / main bootstrap will refetch.
  }
}
