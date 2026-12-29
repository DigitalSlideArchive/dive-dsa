<script lang="ts">
import {
  defineComponent, onMounted, ref, Ref, PropType, watch,
} from 'vue';
import {
  DIVEMetadataResults, DIVEMetadataFilter, filterDiveMetadata, MetadataResultItem, FilterDisplayConfig,
  DIVEMetadataFilterValueResults,
  MetadataKeyGroup,
  MetadataFilterKeysItem,
  partitionMetadataKeys,
  setDiveDatasetMetadataKey,
} from 'platform/web-girder/api/divemetadata.service';
import { AccessType, getFolder, getFolderAccess } from 'platform/web-girder/api/girder.service';
import { useGirderRest } from 'platform/web-girder/plugins/girder';
import { usePrompt } from 'dive-common/vue-utilities/prompt-service';
import { useRouter } from 'vue-router';
import { useLaunchConfigs } from 'platform/web-girder/use/useLaunchConfigs';
import LaunchButtons from 'platform/web-girder/views/LaunchButtons.vue';
import DIVEMetadataFilterVue from './DIVEMetadataFilter.vue';
import DIVEMetadataCloneVue from './DIVEMetadataClone.vue';
import DIVEMetadataEditKey from './DIVEMetadataEditKey.vue';
import MetadataKeyLabel from './MetadataKeyLabel.vue';

export default defineComponent({
  name: 'DIVEMetadataSearch',
  components: {
    LaunchButtons,
    DIVEMetadataFilterVue,
    DIVEMetadataCloneVue,
    DIVEMetadataEditKey,
    MetadataKeyLabel,
  },
  props: {
    id: {
      type: String,
      required: true,
    },
    filter: {
      type: Object as PropType<DIVEMetadataFilter>,
      default: () => { },
    },
  },
  setup(props) {
    interface GroupedKeySection {
      id: string;
      name: string;
      description?: string;
      keys: string[];
    }

    const router = useRouter();
    const folderList: Ref<MetadataResultItem[]> = ref([]);
    const timeString = ref(Date.now());
    const unlockedMap: Ref<Record<string, MetadataFilterKeysItem>> = ref({});
    const metadataKeysByName: Ref<Record<string, MetadataFilterKeysItem>> = ref({});
    const loading = ref(true);
    const displayConfig: Ref<FilterDisplayConfig> = ref({
      display: [], hide: [], groups: [], categoricalLimit: 50, slicerCLI: 'Disabled',
    });
    const totalPages = ref(0);
    const currentPage = ref(0);
    const count = ref(0);
    const filtered = ref(0);
    const girderRest = useGirderRest();
    const filters: Ref<DIVEMetadataFilter> = ref(props.filter || {});
    const locationStore = {
      _id: props.id,
      _modelType: 'folder',
    };

    const currentFilter: Ref<DIVEMetadataFilter> = ref(props.filter || {});
    const isOwnerAdmin = ref(false);
    const prompt = usePrompt();
    const processFilteredMetadataResults = (data: DIVEMetadataResults) => {
      folderList.value = data.pageResults;
      totalPages.value = data.totalPages;
      filtered.value = data.filtered;
      count.value = data.count;
      timeString.value = Date.now();
    };
    const getData = async () => {
      const { data } = await filterDiveMetadata(props.id, { ...filters.value });
      processFilteredMetadataResults(data);
    };

    const getFolderInfo = async (id: string) => {
      const folder = (await getFolder(id)).data;
      try {
        const access = (await getFolderAccess(id)).data;
        const accessMap: Record<string, AccessType> = {};
        access.users.forEach((item) => {
          accessMap[item.id] = item;
        });
        if (accessMap[girderRest.user._id] && accessMap[girderRest.user._id].level === 2) {
          isOwnerAdmin.value = true;
        }
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      } catch (err: any) {
        console.warn('Cannot Access Folder assuming not an owner');
      }
      if (folder.meta.DIVEMetadataFilter) {
        displayConfig.value = folder.meta.DIVEMetadataFilter;
      }
      if (folder.creatorId === girderRest.user._id || girderRest.user.admin) {
        isOwnerAdmin.value = true;
      }
    };

    const updateURLParams = () => {
      if ((filters.value.metadataFilters && Object.keys(filters.value.metadataFilters).length) || filters.value.search) {
        window.location.href = window.location.href.replace(/metadata\/.*/, `metadata/${props.id}?filter=${(JSON.stringify(filters.value))}`);
      } else {
        window.location.href = window.location.href.replace(/filter=.*/, '');
      }
    };

    onMounted(async () => {
      loading.value = true;
      await getFolderInfo(props.id);
      loading.value = false;
      await getData();
    });

    const storedSortVal = ref('filename');
    const storedSortDir = ref(1);

    const updateFilter = async ({
      filter, sortVal, sortDir, resetPage,
    }: { filter?: DIVEMetadataFilter, sortVal?: string, sortDir?: number, resetPage? : boolean }) => {
      if (resetPage) {
        currentPage.value = 0;
      }
      if (filter) {
        filters.value = filter;
        currentFilter.value = filter;
      }
      if (sortVal) {
        storedSortVal.value = sortVal;
      }
      if (sortDir) {
        storedSortDir.value = sortDir;
      }
      updateURLParams();
      let updatedSortVal = sortVal;
      if (updatedSortVal !== 'filename') {
        updatedSortVal = `metadata.${updatedSortVal}`;
      }
      const { data } = await filterDiveMetadata(props.id, { ...filters.value }, currentPage.value * 50, 50, updatedSortVal, sortDir);
      processFilteredMetadataResults(data);
    };

    const changePage = async (page: number) => {
      currentPage.value = page;
      await updateFilter({ filter: currentFilter.value, sortVal: storedSortVal.value, sortDir: storedSortDir.value });
    };

    const toGroupedSections = (groups: MetadataKeyGroup[]): GroupedKeySection[] => groups.map((group) => ({
      id: group.id,
      name: group.name,
      description: group.description,
      keys: group.keys,
    }));
    const getDisplayedSections = (item: MetadataResultItem) => {
      const keys = displayConfig.value.display.filter((key) => item.metadata[key] !== undefined);
      const partitioned = partitionMetadataKeys(keys, displayConfig.value);
      return {
        ungrouped: partitioned.ungrouped,
        groups: toGroupedSections(partitioned.groups),
      };
    };
    const getAdvancedSections = (item: MetadataResultItem) => {
      const keys = Object.keys(item.metadata)
        .filter((key) => !displayConfig.value.hide.includes(key) && !displayConfig.value.display.includes(key));
      const partitioned = partitionMetadataKeys(keys, displayConfig.value);
      return {
        ungrouped: partitioned.ungrouped.map((key) => ({ key, value: item.metadata[key] })),
        groups: toGroupedSections(partitioned.groups).map((group) => ({
          ...group,
          keys: group.keys,
        })),
      };
    };
    const openClone = ref(false);

    const setFilterData = (data: DIVEMetadataFilterValueResults) => {
      metadataKeysByName.value = data.metadataKeys || {};
      const { unlocked } = data;
      unlockedMap.value = {};
      if (!unlocked) {
        return;
      }
      unlocked.forEach((item) => {
        if (data.metadataKeys[item]) {
          unlockedMap.value[item] = data.metadataKeys[item];
        }
      });
    };

    const updateDiveMetadataKeyVal = async (id: string, key: string, val: boolean | number | string) => {
      try {
        await setDiveDatasetMetadataKey(id, props.id, key, val);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      } catch (err: any) {
        prompt.prompt({
          title: 'Error Setting Data',
          text: err.response.data.message,
        });
      }
    };
    // All rows use this metadata folder's own launch configs (not parent write-base)
    const { launchConfigs, load } = useLaunchConfigs();
    const loadLaunchConfigs = (rootId?: string) => load(rootId ?? props.id, { ownFolderOnly: true });
    watch(() => props.id, (rootId) => loadLaunchConfigs(rootId), { immediate: true });
    const openInNewTab = (id: string) => {
      const route = router.resolve({ name: 'viewer', params: { id }, query: { diveMetadataRootId: props.id } });
      window.open(route.href, '_blank');
    };
    const getEditableValue = (item: MetadataResultItem, key: string): string | number | boolean | null => {
      const value = item.metadata[key];
      if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
        return value;
      }
      return null;
    };
    const getEditableSetValues = (key: string): string[] => {
      const values = unlockedMap.value[key]?.set || [];
      return values.filter((value): value is string => typeof value === 'string');
    };

    return {
      launchConfigs,
      loadLaunchConfigs,
      totalPages,
      count,
      filtered,
      currentPage,
      changePage,
      locationStore,
      updateFilter,
      folderList,
      timeString,
      displayConfig,
      getDisplayedSections,
      getAdvancedSections,
      filters,
      isOwnerAdmin,
      //Cloning
      openClone,
      currentFilter,
      setFilterData,
      unlockedMap,
      metadataKeysByName,
      updateDiveMetadataKeyVal,
      loading,
      openInNewTab,
      getEditableValue,
      getEditableSetValues,
    };
  },
});
</script>

<template>
  <v-container
    v-if="!loading"
    data-testid="metadata-search"
  >
    <DIVEMetadataFilterVue
      :id="id"
      :current-page="currentPage"
      :root-filter="filters"
      :total-pages="totalPages"
      :count="count"
      :filtered="filtered"
      :display-config="displayConfig"
      :owner-admin="isOwnerAdmin"
      style="position: sticky; top: 0px; z-index: 10"
      @update:current-page="changePage($event)"
      @update-filters="updateFilter($event)"
      @filter-data="setFilterData($event)"
      @launch-configs-updated="loadLaunchConfigs()"
    >
      <template #leftOptions>
        <v-tooltip location="bottom" open-delay="400">
          <template #activator="{ props }">
            <v-btn :disabled="id === null" class="ml-2" v-bind="props" @click="openClone = true">
              <v-icon>
                mdi-content-copy
              </v-icon>
              <span class="pl-1 ,l-1">
                Clone
              </span>
              <v-spacer />
            </v-btn>
            <v-dialog
              v-model="openClone"
              width="800"
            >
              <DIVEMetadataCloneVue
                :base-id="id"
                :filter="currentFilter"
              />
            </v-dialog>
          </template>
          <span>Create a clone of this data</span>
        </v-tooltip>
      </template>
    </DIVEMetadataFilterVue>
    <span
      v-if="!openClone"
      data-testid="metadata-search-results"
    >
      <v-card
        v-for="(item, key) in folderList"
        :key="`${key}_${timeString}`"
        class="my-2 pa-2"
        :data-testid="'metadata-search-row-' + key"
      >
        <v-row class="ma-4">
          <div>{{ item.filename }}</div>
          <div>
            <launch-buttons
              v-if="launchConfigs.length"
              :dataset-id="item.DIVEDataset"
              :launch-configs="launchConfigs"
              :extra-query="{ diveMetadataRootId: id }"
              show-open-in-new
            />
            <v-btn
              v-else
              class="ml-2"
              size="x-small"
              color="primary"
              variant="flat"
              :to="{ name: 'viewer', params: { id: item.DIVEDataset }, query: { diveMetadataRootId: id } }"
            >
              Launch Annotator
              <span class="ml-1">|</span>
              <v-icon
                size="small"
                class="ml-1"
                style="cursor:pointer;"
                @click.stop.prevent="openInNewTab(item.DIVEDataset)"
              >
                mdi-open-in-new
              </v-icon>
            </v-btn>
          </div>
        </v-row>
        <v-row v-for="display in getDisplayedSections(item).ungrouped" :key="`${display}_${timeString}`" class="ma-4 align-center">
          <span class="font-weight-bold">
            <MetadataKeyLabel
              :key-name="display"
              :description="metadataKeysByName[display] ? metadataKeysByName[display].description : undefined"
            />:
          </span>
          <div v-if="unlockedMap[display] !== undefined">
            <DIVEMetadataEditKey
              :category="unlockedMap[display].category"
              :value="getEditableValue(item, display)"
              :set-values="getEditableSetValues(display)"
              class="pl-2"
              @update="updateDiveMetadataKeyVal(item.DIVEDataset, display, $event)"
            />
          </div>
          <div v-else class="mx-2">
            {{ item.metadata[display] }}
          </div>
        </v-row>
        <v-expansion-panels>
          <v-expansion-panel v-for="group in getDisplayedSections(item).groups" :key="`${group.id}_${item.DIVEDataset}`" class="metadata-border">
            <v-expansion-panel-title>
              <span class="font-weight-bold d-inline-flex align-center">
                {{ group.name }}
                <v-tooltip v-if="group.description" location="bottom" max-width="360" open-delay="200">
                  <template #activator="{ props }">
                    <v-icon size="small" class="ml-1" color="grey-lighten-1" v-bind="props">
                      mdi-information
                    </v-icon>
                  </template>
                  <span>{{ group.description }}</span>
                </v-tooltip>
              </span>
            </v-expansion-panel-title>
            <v-expansion-panel-text>
              <v-row v-for="display in group.keys" :key="`${group.id}_${display}_${timeString}`" class="ma-2 align-center">
                <span class="font-weight-bold">
                  <MetadataKeyLabel
                    :key-name="display"
                    :description="metadataKeysByName[display] ? metadataKeysByName[display].description : undefined"
                  />:
                </span>
                <div v-if="unlockedMap[display] !== undefined">
                  <DIVEMetadataEditKey
                    :category="unlockedMap[display].category"
                    :value="getEditableValue(item, display)"
                    :set-values="getEditableSetValues(display)"
                    class="pl-2"
                    @update="updateDiveMetadataKeyVal(item.DIVEDataset, display, $event)"
                  />
                </div>
                <div v-else class="mx-2">
                  {{ item.metadata[display] }}
                </div>
              </v-row>
            </v-expansion-panel-text>
          </v-expansion-panel>
        </v-expansion-panels>
        <v-expansion-panels>
          <v-expansion-panel class="metadata-border">
            <v-expansion-panel-title>Advanced</v-expansion-panel-title>
            <v-expansion-panel-text>
              <v-row v-for="advanced in getAdvancedSections(item).ungrouped" :key="`${advanced.key}_${timeString}`" class="metadata-border" density="compact">
                <v-col cols="2" class="metadata-border">
                  <span class="font-weight-bold">
                    <MetadataKeyLabel
                      :key-name="advanced.key"
                      :description="metadataKeysByName[advanced.key] ? metadataKeysByName[advanced.key].description : undefined"
                    />:
                  </span>
                </v-col>
                <v-col cols="10">
                  <div v-if="unlockedMap[advanced.key] !== undefined">
                    <DIVEMetadataEditKey
                      :category="unlockedMap[advanced.key].category"
                      :value="getEditableValue(item, advanced.key)"
                      :set-values="getEditableSetValues(advanced.key)"
                      @update="updateDiveMetadataKeyVal(item.DIVEDataset, advanced.key, $event)"
                    />
                  </div>
                  <div v-else class="mx-2">
                    {{ advanced.value }}
                  </div>
                </v-col>
                <v-spacer />
              </v-row>
              <v-expansion-panels>
                <v-expansion-panel v-for="group in getAdvancedSections(item).groups" :key="`advanced_${group.id}_${item.DIVEDataset}`" class="metadata-border mt-2">
                  <v-expansion-panel-title>
                    <span class="font-weight-bold d-inline-flex align-center">
                      {{ group.name }}
                      <v-tooltip v-if="group.description" location="bottom" max-width="360" open-delay="200">
                        <template #activator="{ props }">
                          <v-icon size="small" class="ml-1" color="grey-lighten-1" v-bind="props">
                            mdi-information
                          </v-icon>
                        </template>
                        <span>{{ group.description }}</span>
                      </v-tooltip>
                    </span>
                  </v-expansion-panel-title>
                  <v-expansion-panel-text>
                    <v-row v-for="groupKey in group.keys" :key="`${group.id}_${groupKey}_${timeString}`" class="metadata-border" density="compact">
                      <v-col cols="2" class="metadata-border">
                        <span class="font-weight-bold">
                          <MetadataKeyLabel
                            :key-name="groupKey"
                            :description="metadataKeysByName[groupKey] ? metadataKeysByName[groupKey].description : undefined"
                          />:
                        </span>
                      </v-col>
                      <v-col cols="10">
                        <div v-if="unlockedMap[groupKey] !== undefined">
                          <DIVEMetadataEditKey
                            :category="unlockedMap[groupKey].category"
                            :value="getEditableValue(item, groupKey)"
                            :set-values="getEditableSetValues(groupKey)"
                            @update="updateDiveMetadataKeyVal(item.DIVEDataset, groupKey, $event)"
                          />
                        </div>
                        <div v-else class="mx-2">
                          {{ item.metadata[groupKey] }}
                        </div>
                      </v-col>
                    </v-row>
                  </v-expansion-panel-text>
                </v-expansion-panel>
              </v-expansion-panels>
            </v-expansion-panel-text>
          </v-expansion-panel>
        </v-expansion-panels>
      </v-card>
    </span>
  </v-container>
</template>

<style scoped>
.metadata-border {
  border: 1px solid white
}

.list {
  overflow-y: scroll;
}
</style>
