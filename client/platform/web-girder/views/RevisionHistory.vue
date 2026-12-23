<script lang="ts">
import { defineComponent, toRef, watch } from 'vue';
import {
  useDatasetId, useHandler, useLatestRevisionId, usePendingSaveCount, useProgress, useRevisionId,
} from 'vue-media-annotator/provides';
import { loadRevisions, Revision } from 'platform/web-girder/api';
import { usePaginatedRequest } from 'dive-common/use/useRequest';

export default defineComponent({
  name: 'RevisionHistory',
  description: 'Revision History',

  emits: ['update:revision'],
  setup(_, ctx) {
    const saveCount = usePendingSaveCount();
    const datasetId = useDatasetId();
    const revisionId = useRevisionId();
    const latestRevisionId = useLatestRevisionId();
    const progress = useProgress();
    const { reloadAnnotations } = useHandler();
    const {
      loading, count, allPages: revisions, totalCount, loadNextPage, reset,
    } = usePaginatedRequest<Revision>();

    async function loadNext() {
      await loadNextPage((l, o) => loadRevisions(datasetId.value, l, o));
    }

    function checkout(id: number) {
      ctx.emit('update:revision', id);
      reloadAnnotations();
    }

    watch(saveCount, (newval) => {
      // Reload revision list when save happens
      if (newval === 0) {
        reset();
        loadNext();
      }
    });

    watch(toRef(progress, 'loaded'), (newval) => {
      // Reload revision list when refresh happens.
      if (!newval) {
        reset();
        loadNext();
      }
    });

    loadNext();

    return {
      loading,
      progress,
      count,
      revisions,
      revisionId,
      latestRevisionId,
      datasetId,
      saveCount,
      totalCount,
      checkout,
      loadNext,
    };
  },
});
</script>

<template>
  <div data-testid="girder-revision-history">
    <v-alert
      v-if="revisionId"
      type="info"
      rounded="0"
    >
      <h4>Inspecting revision {{ revisionId }}.</h4>
      Past revisions are not editable.
      Return to latest or <b>clone</b> this revision to edit.
      <v-btn
        size="x-small"
        variant="flat"
        :to="{
          name: 'viewer',
          params: { id: datasetId },
        }
        "
      >
        Return to newest revision
      </v-btn>
    </v-alert>
    <v-alert
      v-else
      color="grey-darken-3"
      rounded="0"
    >
      <p>Current Revision: {{ latestRevisionId }}</p>
      <p>
        Choose a previous revision to inspect in read-only mode.
      </p>
    </v-alert>
    <v-list
      v-if="revisions.length"
      lines="two"
    >
      <v-list-item
        v-for="revision in revisions"
        :key="revision.revision"
        :active="revision.revision === revisionId"
        @click="checkout(revision.revision)"
      >
        <v-list-item-title>
          <v-tooltip
            location="bottom"
            open-delay="500"
          >
            <template #activator="{ props }">
              <span

                v-bind="props"
                v-text="`${revision.revision}: ${revision.description}`"
              />
            </template>
            <span>{{ revision.description }}</span>
          </v-tooltip>
        </v-list-item-title>
        <v-list-item-subtitle>
          by
          <router-link
            :to="`/user/${revision.author_id}`"
          >
            {{ revision.author_name }}
          </router-link>
        </v-list-item-subtitle>
        <v-list-item-subtitle v-text="(new Date(revision.created)).toLocaleString()" />

        <template #append>
          <span class="text-body-small">+{{ revision.additions }} -{{ revision.deletions }}</span>
        </template>
      </v-list-item>
      <span
        v-intersect.quiet="loadNext"
      />
      <a
        v-if="revisions.length < totalCount"
        class="px-4"
        @click="loadNext"
      >
        Load More
      </a>
    </v-list>
    <v-alert
      v-else-if="!loading && count > 0"
      type="info"
      rounded="0"
    >
      No revision history yet.  A revision is created each time you press save
      <v-icon>mdi-content-save</v-icon>.
    </v-alert>
  </div>
</template>
