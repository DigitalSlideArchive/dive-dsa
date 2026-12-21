<script lang="ts">
import { defineComponent, ref, mergeProps } from 'vue';
import GenerateTracks from './GenerateTracks.vue';

export default defineComponent({
  name: 'DIVETools',
  components: {
    GenerateTracks,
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
    const menuOpen = ref(false);
    const additive = ref(false);
    const additivePrepend = ref('');
    return {
      menuOpen,
      additive,
      additivePrepend,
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
            data-testid="topbar-tools-btn"
            class="ma-0"
            v-bind="mergeProps(buttonOptions, tooltipProps, menuProps)"
          >
            <div>
              <v-icon>
                mdi-toolbox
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
        <span> Tools for Generating/Modifying Tracks</span>
      </v-tooltip>
    </template>
    <template #default>
      <v-card data-testid="topbar-tools-menu">
        <v-card-title>Tools</v-card-title>
        <v-card-text>
          <generate-tracks />
        </v-card-text>
      </v-card>
    </template>
  </v-menu>
</template>
