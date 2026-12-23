/* eslint-disable import/prefer-default-export -- singleton composable store */
import type { GirderMetadata } from 'platform/web-girder/constants';
import {
  getDataset, getDatasetMedia, getFolder, getDiveConfiguration,
} from 'platform/web-girder/api';
import { MultiType } from 'dive-common/constants';
import { DatasetMetaMutable } from 'dive-common/apispec';
import { DiveConfiguration } from 'vue-media-annotator/ConfigurationManager';
import { ref } from 'vue';
import type { GirderModelType } from '@girder/components';

import { useLocation } from './useLocation';

const meta = ref<GirderMetadata | null>(null);
const prevNext = ref<DiveConfiguration['prevNext']>();
const hierarchy = ref<DiveConfiguration['hierarchy']>();

export function useDataset() {
  function getMeta(): GirderMetadata | null {
    return meta.value;
  }

  function setMeta(dataset: GirderMetadata | null): void {
    meta.value = dataset;
  }

  async function load(datasetId: string): Promise<{
    metadata: GirderMetadata & DatasetMetaMutable;
    diveConfig: DiveConfiguration;
  }> {
    const [folder, metaStatic, diveConfig, media] = await Promise.all([
      getFolder(datasetId),
      getDataset(datasetId),
      getDiveConfiguration(datasetId),
      getDatasetMedia(datasetId),
    ]);
    const dsMeta = {
      ...metaStatic.data,
      ...media.data,
      videoUrl: media.data.video?.url,
    };
    // TODO remove when multi is supported in web
    if (dsMeta.type === MultiType) {
      throw new Error('multi is not supported on web yet');
    }
    meta.value = dsMeta;
    if (diveConfig.data.prevNext) {
      prevNext.value = diveConfig.data.prevNext;
    }
    if (diveConfig.data.hierarchy) {
      hierarchy.value = diveConfig.data.hierarchy;
    }
    const { parentId, parentCollection } = folder.data;
    if (parentId && parentCollection) {
      await useLocation().hydrate({
        _id: parentId,
        _modelType: parentCollection as GirderModelType,
      });
    } else {
      throw new Error(`dataset ${datasetId} was not a valid girder folder`);
    }
    return { metadata: dsMeta, diveConfig: diveConfig.data };
  }

  return {
    meta,
    prevNext,
    hierarchy,
    getMeta,
    setMeta,
    load,
  };
}
