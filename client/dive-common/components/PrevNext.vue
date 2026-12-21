<script lang="ts">
import {
  defineComponent, ref, watch,
} from 'vue';
import TooltipButton from 'vue-media-annotator/components/TooltipButton.vue';
import { useConfiguration, useHandler } from 'vue-media-annotator/provides';
import { useRouter } from 'vue-router';
import { readConfigFolderIdFromUrl } from 'vue-media-annotator/use/configFolderParam';

export default defineComponent({
  name: 'PrevNext',
  components: {
    'tooltip-btn': TooltipButton,
  },
  props: {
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
    title: {
      type: String,
      default: 'Title',
    },
  },
  setup() {
    const configMap = useConfiguration();
    const router = useRouter();
    const { getDiveMetadataRootId } = useHandler();
    const diveMetadataRootId = ref(getDiveMetadataRootId());
    const previous = ref(configMap.prevNext.value?.previous);
    const next = ref(configMap.prevNext.value?.next);
    watch(configMap.prevNext, () => {
      previous.value = configMap.prevNext.value?.previous;
      next.value = configMap.prevNext.value?.next;
    });

    const queryStringParams = ref('');
    watch(getDiveMetadataRootId, (newval) => {
      diveMetadataRootId.value = newval;
      const params: string[] = [];
      if (diveMetadataRootId.value) {
        params.push(`diveMetadataRootId=${diveMetadataRootId.value}`);
      }
      const configFolderId = readConfigFolderIdFromUrl();
      if (configFolderId) {
        params.push(`configFolderId=${encodeURIComponent(configFolderId)}`);
      }
      queryStringParams.value = params.length ? `?${params.join('&')}` : '';
    }, { immediate: true });

    const gotoId = (id: string) => {
      // Keep session overrides (configFolderId, diveMetadataRootId) on keyboard
      // Prev/Next the same way click navigation does via :to + queryStringParams.
      router.push(`/viewer/${id}${queryStringParams.value}`);
    };

    return {
      previous,
      next,
      gotoId,
      queryStringParams,
    };
  },
});
</script>

<template>
  <v-row
    density="compact"
    class="flex-nowrap"
  >
    <span
      v-if="previous"
      v-mousetrap="{ bind: '[', handler: () => previous && gotoId(previous.id) }"
      class="mr-4"
    >
      <tooltip-btn
        class="mr-4"
        icon="mdi-chevron-left"
        :tooltip-text="`Go to Previous Dataset: ${previous.name}`"
        outlined
        tile
        :to="`/viewer/${previous.id}${queryStringParams}`"
      />
    </span>
    <slot name="middle" />
    <span
      v-if="next"
      v-mousetrap="{ bind: ']', handler: () => next && gotoId(next.id) }"
      class="ml-4"
    >
      <tooltip-btn
        class="pl-4"
        icon="mdi-chevron-right"
        :tooltip-text="`Go to Next Dataset: ${next.name}`"
        outlined
        tile
        :to="`/viewer/${next.id}${queryStringParams}`"
      />
    </span>
  </v-row>
</template>
