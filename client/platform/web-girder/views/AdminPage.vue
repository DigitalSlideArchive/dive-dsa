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
      currentTab: 0,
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
      <v-card-title class="text-title-large pa-4">
        <v-tabs
          v-model="currentTab"
          color="primary"
          data-testid="girder-admin-tabs"
        >
          <v-tab
            :value="0"
            data-testid="girder-admin-tab-recents"
          >
            Recents
          </v-tab>
          <v-tab
            :value="1"
            data-testid="girder-admin-tab-users"
          >
            Users
          </v-tab>
          <v-tab
            :value="2"
            data-testid="girder-admin-tab-jobs"
          >
            Jobs
          </v-tab>
          <v-tab
            :value="3"
            data-testid="girder-admin-tab-config"
          >
            Config
          </v-tab>
          <v-tab
            :value="4"
            data-testid="girder-admin-tab-models"
          >
            Models
          </v-tab>
          <v-tab
            :value="5"
            data-testid="girder-admin-tab-branding"
          >
            Branding
          </v-tab>
        </v-tabs>
      </v-card-title>
      <v-tabs-window v-model="currentTab">
        <v-tabs-window-item :value="0">
          <AdminRecents />
        </v-tabs-window-item>
        <v-tabs-window-item :value="1">
          <UserRecents />
        </v-tabs-window-item>
        <v-tabs-window-item :value="2">
          <AdminJobs />
        </v-tabs-window-item>
        <v-tabs-window-item :value="3">
          <AdminConfigurationVue />
        </v-tabs-window-item>
        <v-tabs-window-item :value="4">
          <AdminModels />
        </v-tabs-window-item>
        <v-tabs-window-item :value="5">
          <AdminBranding />
        </v-tabs-window-item>
      </v-tabs-window>

      <v-card-text />
    </v-card>
  </v-container>
</template>
