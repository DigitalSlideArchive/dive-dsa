<script>

import AdminRecents from './Admin/AdminRecents.vue';
import UserRecents from './Admin/UserRecents.vue';
import AdminJobs from './Admin/AdminJobs.vue';
import AdminBranding from './Admin/AdminBranding.vue';
import AdminConfigurationVue from './Admin/AdminConfiguration.vue';
import AdminModels from './Admin/AdminModels.vue';

export default {
  name: 'AdminPage',
  components: {
    AdminRecents,
    UserRecents,
    AdminJobs,
    AdminBranding,
    AdminConfigurationVue,
    AdminModels,
  },
  props: {
  },

  data() {
    return {
      currentTab: null,
    };
  },
};
</script>

<template>
  <v-container data-testid="girder-admin">
    <v-card
      class="mt-4"
      data-testid="girder-admin-card"
    >
      <v-card-title class="text-title-large">
        <v-tabs
          v-model="currentTab"
          data-testid="girder-admin-tabs"
        >
          <v-tab data-testid="girder-admin-tab-recents">
            Recents
          </v-tab>
          <v-tab data-testid="girder-admin-tab-users">
            Users
          </v-tab>
          <v-tab data-testid="girder-admin-tab-jobs">
            Jobs
          </v-tab>
          <v-tab data-testid="girder-admin-tab-config">
            Config
          </v-tab>
          <v-tab data-testid="girder-admin-tab-models">
            Models
          </v-tab>
          <v-tab data-testid="girder-admin-tab-branding">
            Branding
          </v-tab>
        </v-tabs>
      </v-card-title>
      <v-tabs-items v-model="currentTab">
        <v-tab-item>
          <AdminRecents />
        </v-tab-item>
        <v-tab-item>
          <UserRecents />
        </v-tab-item>
        <v-tab-item>
          <AdminJobs />
        </v-tab-item>
        <v-tab-item>
          <AdminConfigurationVue />
        </v-tab-item>
        <v-tab-item>
          <AdminModels />
        </v-tab-item>
        <v-tab-item>
          <AdminBranding />
        </v-tab-item>
      </v-tabs-items>

      <v-card-text />
    </v-card>
  </v-container>
</template>
