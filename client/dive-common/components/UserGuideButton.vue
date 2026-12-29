<script>
import UserGuideDialog from 'dive-common/components/UserGuideDialog.vue';

export default {
  components: {
    UserGuideDialog,
  },
  props: {
    annotating: {
      type: Boolean,
      default: false,
    },
  },
  data() {
    return {
      dialog: false,
      userGuideLink: 'https://kitware.github.io/dive/',
    };
  },
};
</script>
<template>
  <div>
    <v-btn
      v-if="!annotating"
      data-testid="topbar-user-guide-btn"
      variant="flat"
      :href="userGuideLink"
      target="_blank"
      color="secondary-darken-2"
      class="mx-3"
    >
      <v-icon start>
        mdi-help-circle
      </v-icon>
      User Guide
    </v-btn>
    <v-dialog
      v-else
      v-model="dialog"
      width="800"
      scrollable
    >
      <template #activator="{ props }">
        <v-btn
          data-testid="topbar-help-btn"
          variant="flat"
          target="_blank"
          color="secondary-darken-2"
          class="mx-1"
          v-bind="props"
        >
          <v-icon>
            mdi-help-circle
          </v-icon>
          <span
            class="pl-1"
          >
            Help
          </span>
        </v-btn>
      </template>
      <v-card data-testid="dialog-help">
        <v-card-text class="pa-0">
          <user-guide-dialog />
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn
            data-testid="dialog-help-dismiss"
            variant="text"
            class="ma-2"
            @click="dialog = false"
          >
            Dismiss
          </v-btn>
          <v-btn
            variant="flat"
            :href="userGuideLink"
            target="_blank"
            color="secondary-darken-2"
            class="ma-2"
          >
            User Guide
            <v-icon class="pl-2">
              mdi-open-in-new
            </v-icon>
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
    <div />
  </div>
</template>
