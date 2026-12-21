<script>
import { GirderSearch } from '@girder/components';
import NavigationTitle from 'dive-common/components/NavigationTitle.vue';
import UserGuideButton from 'dive-common/components/UserGuideButton.vue';

import { useBrand } from '../store/useBrand';
import { useLocation } from '../store/useLocation';
import JobsTab from './JobsTab.vue';

export default {
  name: 'GenericNavigationBar',
  components: {
    NavigationTitle,
    UserGuideButton,
    JobsTab,
    GirderSearch,
  },
  inject: ['girderRest'],
  setup() {
    const { brandData } = useBrand();
    const { locationRoute, setRouteFromLocation } = useLocation();
    return {
      brandData,
      locationRoute,
      setRouteFromLocation,
    };
  },
  data: () => ({
    runningJobIds: [],
  }),
  computed: {
    isAdmin() {
      if (this.girderRest) {
        return this.girderRest?.user?.admin || false;
      }
      return false;
    },
  },
  async created() {
    this.girderRest.$on('logout', this.onLogout);
  },
  beforeUnmount() {
    this.girderRest.$off('logout', this.onLogout);
  },
  methods: {
    onLogout() {
      this.$router.push({ name: 'login' });
    },
    logout() {
      this.girderRest.logout();
    },
  },
};
</script>

<template>
  <div>
    <v-app-bar
      class="web-nav-bar"
      data-testid="topbar-app-bar"
    >
      <NavigationTitle :name="brandData.name" />
      <v-tabs
        stacked
        show-arrows="never"
        color="accent"
        class="mx-2 web-nav-tabs"
        data-testid="topbar-nav-tabs"
      >
        <v-tab
          exact
          :to="locationRoute"
          data-testid="topbar-data-tab"
        >
          Data
          <v-icon>mdi-database</v-icon>
        </v-tab>
        <JobsTab />
        <v-tab
          v-if="isAdmin"
          :to="`/admin`"
          data-testid="topbar-admin-tab"
        >
          Admin <v-icon>mdi-badge-account</v-icon>
        </v-tab>
      </v-tabs>
      <v-spacer />
      <GirderSearch
        :search-types="['user', 'folder']"
        placeholder="search"
        hide-options-menu
        hide-search-icon
        class="mx-2"
        data-testid="topbar-search"
        @select="setRouteFromLocation"
      />
      <user-guide-button />
      <v-btn
        variant="text"
        data-testid="topbar-logout-btn"
        @click="logout"
      >
        Logout
      </v-btn>
    </v-app-bar>
    <v-banner
      v-if="brandData.alertMessage"
      color="warning"
      app
      data-testid="girder-alert-banner"
    >
      <v-icon
        class="pr-2"
        size="large"
      >
        mdi-alert-circle
      </v-icon>
      {{ brandData.alertMessage }}
    </v-banner>
  </div>
</template>

<style lang="scss" scoped>
/* Vuetify 2 toolbar: 16px side padding, title sized to its text, tabs fill the rest. */
.web-nav-bar :deep(.v-toolbar__content) {
  padding: 0 16px;
}

.web-nav-bar :deep(.v-toolbar-title) {
  flex: 0 0 auto;
}

.web-nav-tabs {
  flex: 1 1 auto;
  width: 100%;
}

/*
 * Stacked icon/label layout lives in v2-compat.scss (shared with the annotator
 * viewer-nav-tabs). Unselected tab dimming is also a global default there.
 */
.web-nav-tabs :deep(.v-tab) {
  min-width: 90px;
}

/*
 * girder_web_components' GirderSearch: its `.data-search` rule ships in GWC's
 * components.css, and the Vue 3 build ignores `hide-search-icon`
 * and still renders the options button when `hide-options-menu` is set.
 */
.web-nav-bar :deep(.data-search) {
  display: flex;
  align-items: center;
  /* v2's text field took its input's intrinsic width; v4's has none. */
  flex: 0 0 211px;
}

.web-nav-bar :deep(.v-toolbar__content > .v-btn:last-child) {
  margin-inline-end: 0;
}

.web-nav-bar :deep(.data-search > .v-btn),
.web-nav-bar :deep(.data-search .v-field__prepend-inner) {
  display: none;
}
</style>

<style lang="scss">
.rotate {
  animation: rotation 1.5s infinite linear;
}

@keyframes rotation {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(359deg);
  }
}
</style>
