<script lang="ts">
import {
  defineComponent, ref, reactive, watch, toRefs,
} from 'vue';
import type { DataTableHeader } from 'vuetify';
import { type GirderModel, formatSize } from '@girder/components';
import { clientSettings } from 'dive-common/store/settings';
import { itemsPerPageOptions } from 'dive-common/constants';
import { getDatasetList } from '../api';
import { useLocation } from '../store/useLocation';

export default defineComponent({
  name: 'DataShared',
  setup() {
    const total = ref(0);
    const dataList = ref([] as GirderModel[]);
    const tableOptions = reactive({
      page: 1,
      sortBy: [{ key: 'created', order: 'desc' as 'asc' | 'desc' }],
    });
    const { selected } = useLocation();

    const headers: DataTableHeader[] = [
      { title: 'File Name', key: 'name' },
      { title: '', key: 'annotator', sortable: false },
      { title: 'File Size', key: 'formattedSize' },
      { title: 'Shared By', key: 'ownerLogin' },
    ];

    const updateOptions = async () => {
      const { sortBy, page } = tableOptions;
      const limit = clientSettings.rowsPerPage;
      const offset = (page - 1) * clientSettings.rowsPerPage;
      const sort = sortBy[0]?.key || 'created';
      const sortDir = sortBy[0]?.order === 'asc' ? 1 : -1;
      const shared = true;
      const response = await getDatasetList(limit, offset, sort, sortDir, shared);
      dataList.value = response.data;
      total.value = Number.parseInt(response.headers['girder-total-count'], 10);
      dataList.value.forEach((element) => {
        // eslint-disable-next-line no-param-reassign
        element.formattedSize = formatSize(element.size);
      });
    };

    function isAnnotationFolder(item: GirderModel) {
      return item._modelType === 'folder' && item.meta.annotate;
    }

    watch(tableOptions, updateOptions, {
      deep: true,
    });
    watch(() => clientSettings.rowsPerPage, updateOptions);

    updateOptions();
    return {
      isAnnotationFolder,
      dataList,
      selected,
      updateOptions,
      total,
      clientSettings,
      itemsPerPageOptions,
      ...toRefs(tableOptions),
      headers,
    };
  },
});

</script>

<template>
  <v-data-table-server
    v-model="selected"
    v-model:page="page"
    v-model:items-per-page="clientSettings.rowsPerPage"
    v-model:sort-by="sortBy"
    :headers="headers"
    :items-length="total"
    :items="dataList"
    :items-per-page-options="itemsPerPageOptions"
    item-value="_id"
    return-object
    show-select
    data-testid="girder-shared-table"
  >
    <template #[`item.name`]="{ item, index }">
      <span :data-testid="'girder-shared-row-' + index">{{ item.name }}</span>
    </template>
    <template #[`item.annotator`]="{ item }">
      <v-btn
        v-if="isAnnotationFolder(item)"
        class="ml-2"
        size="x-small"
        color="primary"
        variant="flat"
        :to="{ name: 'viewer', params: { id: item._id } }"
        @click.stop
      >
        Launch Annotator
      </v-btn>
    </template>
    <template #no-data>
      <span class="pr-4">No datasets have been shared with you yet.</span>
      <a href="https://kitware.github.io/dive/Web-Version/#sharing-data-with-teams">Learn more about sharing</a>
    </template>
  </v-data-table-server>
</template>
