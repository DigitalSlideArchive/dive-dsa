/* eslint-disable import/prefer-default-export -- singleton composable store */
import { merge } from 'lodash';
import { ref } from 'vue';

import { getDIVEGirderConfig, DIVEGirderConfig } from 'platform/web-girder/api';

const girderState = ref<DIVEGirderConfig>({});

export function useGirderConfig() {
  function getGirderState(): DIVEGirderConfig {
    return girderState.value;
  }

  function setDIVEGirderConfig(data: DIVEGirderConfig) {
    girderState.value = merge(girderState.value, data);
  }

  async function loadDIVEGirderConfig(): Promise<void> {
    setDIVEGirderConfig((await getDIVEGirderConfig()).data);
  }

  return {
    girderState,
    getGirderState,
    setDIVEGirderConfig,
    loadDIVEGirderConfig,
  };
}
