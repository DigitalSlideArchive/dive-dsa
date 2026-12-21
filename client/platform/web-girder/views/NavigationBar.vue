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
      app
      data-testid="topbar-app-bar"
    >
      <NavigationTitle :name="brandData.name" />
      <v-tabs
        stacked
        color="accent"
        class="mx-2"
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
      <div
        class="mx-2 grow"
        data-testid="topbar-search"
      >
        <GirderSearch
          :search-types="['user', 'folder']"
          placeholder="search"
          hide-options-menu
          hide-search-icon
          @select="setRouteFromLocation"
        />
      </div>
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
