<script lang="ts">
import { computed, defineComponent, PropType } from 'vue';
import { useRouter } from 'vue-router';
import { LaunchConfig } from 'vue-media-annotator/ConfigurationManager';
import { splitLaunchConfigs } from 'vue-media-annotator/launchConfigs';

export default defineComponent({
  name: 'LaunchButtons',
  props: {
    datasetId: { type: String, required: true },
    launchConfigs: { type: Array as PropType<LaunchConfig[]>, default: () => [] },
    /** Extra query params (e.g. diveMetadataRootId) added to every link */
    extraQuery: { type: Object as PropType<Record<string, string>>, default: () => ({}) },
    xSmall: { type: Boolean, default: true },
    /** Show open-in-new icon alongside each launch button (metadata viewer) */
    showOpenInNew: { type: Boolean, default: false },
  },
  setup(props) {
    const router = useRouter();
    const parts = computed(() => splitLaunchConfigs(props.launchConfigs));
    const linkFor = (config?: LaunchConfig) => ({
      name: 'viewer',
      params: { id: props.datasetId },
      query: config
        ? { ...props.extraQuery, configFolderId: config.configurationFolderId }
        : { ...props.extraQuery },
    });
    const openInNewTab = (config?: LaunchConfig) => {
      const route = router.resolve(linkFor(config));
      window.open(route.href, '_blank');
    };
    return { parts, linkFor, openInNewTab };
  },
});
</script>

<template>
  <span data-testid="girder-launch-buttons">
    <v-btn
      v-if="launchConfigs.length === 0"
      class="ml-2"
      :size="xSmall ? 'x-small' : undefined"
      color="primary"
      variant="flat"
      :to="linkFor()"
      @click.stop
    >
      Launch Annotator
      <template v-if="showOpenInNew">
        <span class="ml-1">|</span>
        <v-icon
          size="small"
          class="ml-1"
          style="cursor:pointer;"
          @click.stop.prevent="openInNewTab()"
        >
          mdi-open-in-new
        </v-icon>
      </template>
    </v-btn>
    <template v-else>
      <v-tooltip
        v-for="config in parts.inline"
        :key="config.id"
        location="bottom"
        :disabled="!config.tooltip"
      >
        <template #activator="{ props }">
          <v-btn
            class="ml-2"
            :size="xSmall ? 'x-small' : undefined"
            :color="config.color || 'primary'"
            variant="flat"
            :to="linkFor(config)"
            v-bind="props"
            @click.stop
          >
            {{ config.label }}
            <template v-if="showOpenInNew">
              <span class="ml-1">|</span>
              <v-icon
                size="small"
                class="ml-1"
                style="cursor:pointer;"
                @click.stop.prevent="openInNewTab(config)"
              >
                mdi-open-in-new
              </v-icon>
            </template>
          </v-btn>
        </template>
        <span>{{ config.tooltip }}</span>
      </v-tooltip>
      <v-menu
        v-if="parts.overflow.length"
        location="bottom"
      >
        <template #activator="{ props }">
          <v-btn
            class="ml-2"
            :size="xSmall ? 'x-small' : undefined"
            variant="flat"
            v-bind="props"
            @click.stop
          >
            <v-icon size="small">
              mdi-dots-horizontal
            </v-icon>
          </v-btn>
        </template>
        <v-list density="compact">
          <v-list-item
            v-for="config in parts.overflow"
            :key="config.id"
            :to="linkFor(config)"
            :title="config.tooltip"
            @click.stop
          >
            <v-list-item-title>
              <v-icon
                size="small"
                :color="config.color || 'primary'"
                class="mr-1"
              >
                mdi-circle
              </v-icon>
              {{ config.label }}
            </v-list-item-title>
            <template
              v-if="showOpenInNew"
              #append
            >
              <v-btn
                icon
                size="x-small"
                variant="text"
                @click.stop.prevent="openInNewTab(config)"
              >
                <v-icon size="small">
                  mdi-open-in-new
                </v-icon>
              </v-btn>
            </template>
          </v-list-item>
        </v-list>
      </v-menu>
    </template>
  </span>
</template>
