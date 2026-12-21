<script lang="ts">
import {
  DIVEMetadataFilter, MetadataFilterItem, DIVEMetadataFilterValueResults, getMetadataFilterValues, FilterDisplayConfig,
  effectiveFilterLists,
  orderMetadataKeys,
} from 'platform/web-girder/api/divemetadata.service';
import {
  computed, defineComponent, onMounted, PropType, Ref, ref, watch,
} from 'vue';
import { intersection } from 'lodash';
import { usePrompt } from 'dive-common/vue-utilities/prompt-service';
import DIVEMetadataFilterItemVue from './DIVEMetadataFilterItem.vue';
import DIVEMetadataCloneVue from './DIVEMetadataClone.vue';
import DIVEMetadataSlicerVue from './DIVEMetadataSlicer.vue';
import DIVEMetadataExportVue from './DIVEMetadataExport.vue';
import DIVEMetadataImportVue from './DIVEMetadataImport.vue';
import DIVEMetadataIndexFolderVue from './DIVEMetadataIndexFolder.vue';
import MetadataLaunchConfigs from './MetadataLaunchConfigs.vue';

export default defineComponent({
  name: 'DIVEMetadataFilter',
  components: {
    DIVEMetadataFilterItemVue,
    DIVEMetadataCloneVue,
    DIVEMetadataSlicerVue,
    DIVEMetadataExportVue,
    DIVEMetadataImportVue,
    DIVEMetadataIndexFolderVue,
    MetadataLaunchConfigs,
  },
  props: {
    currentPage: {
      type: Number,
      default: 0,
    },
    totalPages: {
      type: Number,
      default: 0,
    },
    count: {
      type: Number,
      default: 0,
    },
    filtered: {
      type: Number,
      default: 0,
    },
    id: {
      type: String,
      default: '',
    },
    displayConfig: {
      type: Object as PropType<FilterDisplayConfig>,
      required: true,
    },
    rootFilter: {
      type: Object as PropType<DIVEMetadataFilter>,
      default: () => {},

    },
    ownerAdmin: {
      type: Boolean,
      default: false,
    },
  },
  setup(props, { emit }) {
    const { prompt } = usePrompt();
    const checkConfig = async () => {
      if (typeof (props.displayConfig) === 'string') {
        await prompt({
          title: 'Filter Error',
          text: 'The default filter for this folder is not a JSON Object it appears to be a string',
        });
      }
    };
    watch(() => props.displayConfig, () => checkConfig());
    const search: Ref<string> = ref(props.rootFilter.search || '');
    const regEx: Ref<undefined | boolean> = ref(props.rootFilter.searchRegEx);
    const filters: Ref<DIVEMetadataFilterValueResults['metadataKeys']> = ref({});
    const splitFilters = computed(() => {
      const advanced: { key: string; item: DIVEMetadataFilterValueResults['metadataKeys'][string] }[] = [];
      const displayed: { key: string; item: DIVEMetadataFilterValueResults['metadataKeys'][string] }[] = [];
      const { filterDisplay, filterHide } = effectiveFilterLists(props.displayConfig);
      const orderedKeys = orderMetadataKeys(Object.keys(filters.value), props.displayConfig);
      orderedKeys.forEach((key) => {
        const item = filters.value[key];
        if (!item) {
          return;
        }
        if (filterDisplay && filterDisplay.includes(key)) {
          displayed.push({ key, item });
        } else if (filterHide && !filterHide.includes(key)) {
          advanced.push({ key, item });
        }
      });
      return { advanced, displayed };
    });
    const filtersOn = ref(false);
    const defaultEnabledKeys: Ref<string[]> = ref([]); // If items should default to on because they are in the URL parameters
    const currentFilter: Ref<DIVEMetadataFilter> = ref({});
    const sortParams = computed(() => {
      if (splitFilters.value) {
        return [
          'filename',
          ...splitFilters.value.displayed.map((entry) => entry.key),
          ...splitFilters.value.advanced.map((entry) => entry.key),
        ];
      }
      return ['filename'];
    });
    const sortValue = ref('filename');
    const sortDir = ref(1);

    const pageList = computed(() => {
      const list = [];
      for (let i = 0; i < props.totalPages; i += 1) {
        list.push(i + 1);
      }
      return list;
    });

    const getFilters = async () => {
      const filterData = await getMetadataFilterValues(props.id);
      filters.value = filterData.data.metadataKeys;
      emit('filter-data', filterData.data);
    };
    onMounted(async () => {
      if (props.rootFilter.metadataFilters) {
        const enabledFilters = loadCurrentFilter();
        const metadataKeys: string[] = [];
        const advancedKeys: string[] = [];
        await getFilters();
        const { filterDisplay, filterHide } = effectiveFilterLists(props.displayConfig);
        const orderedKeys = orderMetadataKeys(Object.keys(filters.value), props.displayConfig);
        orderedKeys.forEach((key) => {
          if (filterDisplay && filterDisplay.includes(key)) {
            metadataKeys.push(key);
          } else if (filterHide && !filterHide.includes(key)) {
            advancedKeys.push(key);
          }
        });
        defaultEnabledKeys.value = enabledFilters;
        if (currentFilter.value?.metadataFilters) {
          if (intersection(Object.keys(currentFilter.value.metadataFilters), advancedKeys).length) {
            filtersOn.value = true;
          }
        }
      } else {
        await getFilters();
      }
    });

    const loadCurrentFilter = () => {
      let enabledFilters: string[] = [];
      if (props.rootFilter.metadataFilters && Object.keys(props.rootFilter.metadataFilters).length) {
        currentFilter.value.metadataFilters = props.rootFilter.metadataFilters;
        enabledFilters = Object.keys(props.rootFilter.metadataFilters);
      }
      if (props.rootFilter.search) {
        search.value = props.rootFilter.search;
      }
      if (props.rootFilter.searchRegEx) {
        regEx.value = true;
      }
      return enabledFilters;
    };

    watch(() => props.rootFilter, () => {
      loadCurrentFilter();
    });

    watch(filtersOn, (newVal, oldVal) => {
      if (!newVal && oldVal) {
        // We remove all of the old filters then
        splitFilters.value.advanced.forEach(({ key }) => {
          if (currentFilter.value && currentFilter.value.metadataFilters && currentFilter.value.metadataFilters[key]) {
            delete currentFilter.value.metadataFilters[key];
          }
        });
        emit('updateFilters', {
          filter: currentFilter.value, sortVal: sortValue.value, sortDir: sortDir.value, resetPage: true,
        });
      }
    });

    watch([search, regEx], () => {
      currentFilter.value.search = search.value;
      currentFilter.value.searchRegEx = regEx.value;
      emit('updateFilters', {
        filter: currentFilter.value, sortVal: sortValue.value, sortDir: sortDir.value, resetPage: true,
      });
    });

    const clearFilter = (key: string) => {
      if (!currentFilter.value.metadataFilters) {
        currentFilter.value.metadataFilters = {};
      }
      if (currentFilter.value.metadataFilters[key]) {
        delete currentFilter.value.metadataFilters[key];
      }
      emit('updateFilters', {
        filter: currentFilter.value, sortVal: sortValue.value, sortDir: sortDir.value, resetPage: true,
      });
    };
    const updateFilter = (key: string, { value, category, regEx } : {value: string | string[] | number | boolean | number[], category: MetadataFilterItem['category'], regEx?: boolean}) => {
      if (!currentFilter.value.metadataFilters) {
        currentFilter.value.metadataFilters = {};
      }
      if (value === '' || ((Array.isArray(value) && value.length === 0))) {
        if (currentFilter.value.metadataFilters && currentFilter.value.metadataFilters[key]) {
          delete currentFilter.value.metadataFilters[key];
        }
      } else if (category === 'numerical') {
        currentFilter.value.metadataFilters[key] = {
          category,
          range: value as [number, number],
        };
      } else if (value === undefined) {
        if (currentFilter.value.metadataFilters && currentFilter.value.metadataFilters[key]) {
          delete currentFilter.value.metadataFilters[key];
        }
      } else {
        currentFilter.value.metadataFilters[key] = {
          category,
          value,
          regEx,
        };
      }
      emit('updateFilters', {
        filter: currentFilter.value, sortVal: sortValue.value, sortDir: sortDir.value, resetPage: true,
      });
    };

    const changePage = async (page: number) => {
      emit('update:currentPage', page - 1);
    };

    watch([sortValue, sortDir], () => {
      emit('updateFilters', {
        filter: currentFilter.value, sortVal: sortValue.value, sortDir: sortDir.value, resetPage: true,
      });
    });

    const getDefaultValue = (key: string) => {
      if (currentFilter.value.metadataFilters) {
        if (currentFilter.value.metadataFilters[key] && currentFilter.value.metadataFilters[key].category === 'numerical') {
          return currentFilter.value.metadataFilters[key].range;
        }
        if (currentFilter.value.metadataFilters[key]) {
          return currentFilter.value.metadataFilters[key].value;
        }
      }
      return undefined;
    };

    const getRegExVal = (key: string) => {
      if (currentFilter.value.metadataFilters) {
        if (currentFilter.value.metadataFilters[key] && currentFilter.value.metadataFilters[key].category === 'numerical') {
          return undefined;
        }
        if (currentFilter.value.metadataFilters[key]) {
          return currentFilter.value.metadataFilters[key].regEx;
        }
      }
      return undefined;
    };

    const categoricalLimit = ref(props.displayConfig.categoricalLimit);
    watch(() => props.displayConfig, () => {
      categoricalLimit.value = props.displayConfig.categoricalLimit;
    });

    const toggleRegex = () => {
      if (regEx.value) {
        regEx.value = undefined;
      } else {
        regEx.value = true;
      }
    };

    const jobCompleted = () => {
      emit('updateFilters', {
        filter: currentFilter.value, sortVal: sortValue.value, sortDir: sortDir.value, resetPage: true,
      });
    };

    const showSlicerCLI = computed(() => {
      if (props.displayConfig.slicerCLI === 'Disabled') {
        return false;
      }
      if (props.displayConfig.slicerCLI === 'Owner' && props.ownerAdmin) {
        return true;
      }
      if (props.displayConfig.slicerCLI === 'All Users') {
        return true;
      }
      return false;
    });

    const metadataImported = () => {
      emit('update:currentPage', 0);
    };

    return {

      pageList,
      filters,
      splitFilters,
      filtersOn,
      search,
      currentFilter,
      defaultEnabledKeys,
      categoricalLimit,
      changePage,
      updateFilter,
      jobCompleted,
      clearFilter,
      getDefaultValue,
      getRegExVal,
      sortValue,
      sortParams,
      sortDir,
      toggleRegex,
      regEx,
      showSlicerCLI,
      metadataImported,
    };
  },
});
</script>

<template>
  <v-card
    class="pb-2"
    data-testid="metadata-search-toolbar"
  >
    <v-container>
      <v-row class="pt-2">
        <v-btn
          class="ma-1 pa-0"
          :variant="filtersOn ? 'flat' : 'outlined'"
          :color="filtersOn ? 'success' : ''"
          size="x-small"
          @click.stop.prevent="filtersOn = !filtersOn"
        >
          <v-icon
            start
            class="mx-1"
          >
            mdi-filter
          </v-icon>
          Advanced Filters
        </v-btn>
        <v-btn
          v-if="ownerAdmin"
          class="ma-1 pa-0"
          variant="outlined"
          color="warning"
          size="x-small"
          :to="`/metadata-edit/${id}`"
        >
          <v-icon
            start
            class="mx-1"
          >
            mdi-pencil
          </v-icon>
          Edit Filters
        </v-btn>
        <MetadataLaunchConfigs
          v-if="ownerAdmin"
          :folder-id="id"
          @updated="$emit('launch-configs-updated')"
        />

        <v-spacer />
        <DIVEMetadataSlicerVue v-if="showSlicerCLI" :filters="currentFilter" :metadata-root="id" class="mr-2" @job-complete="jobCompleted()" />
        <DIVEMetadataIndexFolderVue
          v-if="ownerAdmin"
          :metadata-root="id"
          class="mr-2"
          @updated="metadataImported()"
        />
        <DIVEMetadataImportVue v-if="ownerAdmin" :metadata-root="id" class="mr-2" @updated="metadataImported()" />
        <DIVEMetadataExportVue :metadata-root="id" :filters="currentFilter" class="pr-4" />
        <v-chip><span class="pr-1">Filtered:</span>{{ filtered }} / {{ count }}</v-chip>
        <div
          class="mx-2"
          data-testid="metadata-search-sort"
        >
          <v-select
            v-model="sortValue"
            class="pa-0 fit"
            style="max-width: 150px"
            x-small
            :items="sortParams"
            density="compact"
            label="Sort"
            hide-details
          />
        </div>
        <v-icon v-if="sortDir === 1" @click="sortDir = -1">
          mdi-sort-ascending
        </v-icon>
        <v-icon v-else-if="sortDir === -1" @click="sortDir = 1">
          mdi-sort-descending
        </v-icon>
      </v-row>
      <v-row
        no-wrap
        class="mt-3 mx-2"
      >
        <div
          class="grow"
          data-testid="metadata-search-query"
        >
          <v-text-field
            v-model="search"
            label="search"
            clearable
            @change="updateFilter"
          />
        </div>
        <v-tooltip
          open-delay="100"
          location="bottom"
        >
          <template #activator="{ props }">
            <v-btn variant="plain" :ripple="false" icon :color="regEx ? 'blue' : ''" v-bind="props" @click="toggleRegex()">
              <v-icon>
                mdi-regex
              </v-icon>
            </v-btn>
          </template>
          <span>Enable/Disable Regular Expressions</span>
        </v-tooltip>
      </v-row>
      <v-row
        no-wrap
        class="mt-3 mx-2"
        :class="{ 'mb-4': !filtersOn }"
      >
        <v-spacer />
        <div v-for="filterEntry in splitFilters.displayed" :key="`filterItem_${filterEntry.key}`">
          <DIVEMetadataFilterItemVue
            :label="filterEntry.key"
            :default-value="getDefaultValue(filterEntry.key)"
            :reg-ex-value="getRegExVal(filterEntry.key)"
            :filter-item="filterEntry.item"
            :default-enabled="defaultEnabledKeys.includes(filterEntry.key)"
            :categorical-limit="categoricalLimit"
            @update-value="updateFilter(filterEntry.key, $event)"
            @clear-filter="clearFilter(filterEntry.key)"
          />
        </div>
        <v-spacer />
      </v-row>
      <v-row
        v-if="filtersOn"
        no-wrap
        class="mt-3 mb-4"
      >
        <v-spacer />
        <div v-for="filterEntry in splitFilters.advanced" :key="`filterItem_${filterEntry.key}`">
          <DIVEMetadataFilterItemVue
            :label="filterEntry.key"
            :default-value="getDefaultValue(filterEntry.key)"
            :reg-ex-value="getRegExVal(filterEntry.key)"
            :filter-item="filterEntry.item"
            :default-enabled="defaultEnabledKeys.includes(filterEntry.key)"
            :categorical-limit="categoricalLimit"
            @update-value="updateFilter(filterEntry.key, $event)"
            @clear-filter="clearFilter(filterEntry.key)"
          />
        </div>
        <v-spacer />
      </v-row>
      <v-row class="mt-3">
        <slot name="leftOptions" />
        <v-spacer />
        <v-select
          class="mx-2 pa-0 fit"
          style="max-width: 50px"
          x-small
          :items="pageList"
          :model-value="currentPage + 1"
          density="compact"
          label="Page"
          hide-details
          @update:model-value="changePage"
        />
      </v-row>
      <slot name="additionalOptions" />
    </v-container>
  </v-card>
</template>

<style scoped lang="scss">

</style>
