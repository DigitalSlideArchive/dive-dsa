<script lang="ts">
import {
  computed, defineComponent, ref, mergeProps,
} from 'vue';
import { useGirderRest } from 'platform/web-girder/plugins/girder';
import { UISettingsKey } from 'vue-media-annotator/ConfigurationManager';
import { useConfiguration } from 'vue-media-annotator/provides';
import ActionEditorSettings from './ActionEditors/ActionEditorSettings.vue';
import ActionShortcuts from './ActionEditors/ActionShortcuts.vue';
import TrackFilter from './ActionEditors/TrackFilter.vue';
import ConfigurationSettings from './configurationEditors/configurationSettings.vue';
import GeneralConfiguration from './configurationEditors/generalConfiguration.vue';
import LaunchConfigs from './configurationEditors/LaunchConfigs.vue';
import TimelineSettings from './configurationEditors/TimelineSettings.vue';
import UiSettings from './configurationEditors/uiSettings.vue';

export default defineComponent({
  name: 'ConfigurationEditor',
  components: {
    GeneralConfiguration,
    ConfigurationSettings,
    UiSettings,
    TrackFilter,
    ActionEditorSettings,
    ActionShortcuts,
    TimelineSettings,
    LaunchConfigs,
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
  },
  setup() {
    const configMan = useConfiguration();
    const getUISetting = (key: UISettingsKey) => (configMan.getUISetting(key));
    const girderRest = useGirderRest();
    const isAdminOwner = computed(() => configMan.isConfigOwnerAdmin(girderRest.user as ({
        admin?: boolean;
        _id?: string;
        groups?: string[];
      } | null)));
    const hasConfig = computed(() => !!configMan.configuration.value);
    const menuOpen = ref(false);
    const additive = ref(false);
    const additivePrepend = ref('');
    return {
      menuOpen,
      additive,
      additivePrepend,
      isAdminOwner,
      getUISetting,
      hasConfig,
      mergeProps,
    };
  },
});
</script>

<template>
  <v-menu
    v-if="isAdminOwner"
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
            data-testid="topbar-configuration-btn"
            class="ma-0"
            v-bind="mergeProps(buttonOptions, tooltipProps, menuProps)"
          >
            <div>
              <v-icon>
                mdi-cog
              </v-icon>
              <span
                v-show="buttonOptions.block"
                class="pl-1"
              >
                Configuration
              </span>
            </div>
          </v-btn>
        </template>
        <span> Tools for Generating/Modifying Tracks</span>
      </v-tooltip>
    </template>
    <template #default>
      <v-card data-testid="topbar-configuration-menu">
        <v-card-title>Tools</v-card-title>
        <v-card-text>
          <v-row>
            <general-configuration />
          </v-row>
          <v-row v-if="false">
            <configuration-settings :disabled="!hasConfig" />
          </v-row>
          <v-row>
            <ui-settings :disabled="!hasConfig" />
          </v-row>
          <v-row>
            <action-editor-settings :disabled="!hasConfig" />
          </v-row>
          <v-row>
            <action-shortcuts :disabled="!hasConfig" />
          </v-row>
          <v-row>
            <timeline-settings :disabled="!hasConfig" />
          </v-row>
          <v-row>
            <launch-configs :disabled="!hasConfig" />
          </v-row>
        </v-card-text>
      </v-card>
    </template>
  </v-menu>
</template>
