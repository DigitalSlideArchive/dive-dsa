<script lang="ts">
import {
  defineComponent, ref, watch, Ref, computed, PropType,
} from 'vue';
import draggable from 'vuedraggable';
import { useAttributes, useConfiguration, useTrackFilters } from 'vue-media-annotator/provides';
import { CustomUITrackListSettings } from 'vue-media-annotator/ConfigurationManager';
import { shouldShowAttributeInCustomUI } from 'vue-media-annotator/use/attributeCustomUI';

interface AttributeButtonOrderItem {
  key: string;
  label: string;
}

function normalizeReturnToTrackId(value: unknown): number | undefined {
  if (value === null || value === undefined || value === '') {
    return undefined;
  }
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) {
    return undefined;
  }
  return Math.trunc(num);
}

export default defineComponent({
  name: 'UICustomUI',
  components: {
    draggable,
  },
  props: {
    enabled: {
      type: Boolean as PropType<boolean>,
      required: true,
    },
  },
  setup(props) {
    const configMan = useConfiguration();
    const attributes = useAttributes();
    const allTypesRef = useTrackFilters().allTypes;

    const CustomUIEnabled = ref(!!configMan.configuration.value?.customUI);
    const customUITitle = ref(configMan.configuration.value?.customUI?.title || 'Custom UI');
    const customUIInformation = ref(configMan.configuration.value?.customUI?.information || ['Custom UI Information']);
    const customUIWidth = ref(configMan.configuration.value?.customUI?.width || 300);
    const DEFAULT_ATTRIBUTE_GROUP_SPACING = 4;
    const customUIAttributeGroupSpacing = ref(
      typeof configMan.configuration.value?.customUI?.attributeGroupSpacing === 'number'
        ? configMan.configuration.value.customUI.attributeGroupSpacing
        : DEFAULT_ATTRIBUTE_GROUP_SPACING,
    );
    const customUIAttributeButtonOrder = ref<string[]>(
      [...(configMan.configuration.value?.customUI?.attributeButtonOrder || [])],
    );
    const trackListEnabled = ref(!!configMan.configuration.value?.customUI?.trackList);
    const trackListTitle = ref(configMan.configuration.value?.customUI?.trackList?.title || 'Tracks');
    const trackListDefaultExpanded = ref(
      configMan.configuration.value?.customUI?.trackList?.defaultExpanded ?? false,
    );
    const trackListPosition = ref<'above' | 'below'>(
      configMan.configuration.value?.customUI?.trackList?.position || 'below',
    );
    const trackListTypeFilter = ref<string[]>(
      [...(configMan.configuration.value?.customUI?.trackList?.typeFilter || [])],
    );
    const trackListFilterCurrentFrame = ref(
      configMan.configuration.value?.customUI?.trackList?.filterCurrentFrame ?? false,
    );
    const trackListMaxHeight = ref(
      configMan.configuration.value?.customUI?.trackList?.maxHeight ?? 240,
    );
    const trackListActionSelect = ref(
      configMan.configuration.value?.customUI?.trackList?.actions?.select !== false,
    );
    const trackListActionEdit = ref(
      configMan.configuration.value?.customUI?.trackList?.actions?.edit !== false,
    );
    const trackListActionDelete = ref(
      configMan.configuration.value?.customUI?.trackList?.actions?.delete !== false,
    );
    const trackListShowType = ref(
      configMan.configuration.value?.customUI?.trackList?.display?.showType !== false,
    );
    const trackListShowFrameRange = ref(
      configMan.configuration.value?.customUI?.trackList?.display?.showFrameRange !== false,
    );
    const trackListShowTrackId = ref(
      configMan.configuration.value?.customUI?.trackList?.display?.showTrackId !== false,
    );
    const trackListShowEditingStatus = ref(
      configMan.configuration.value?.customUI?.trackList?.showEditingStatus !== false,
    );
    const trackListEditingStatusTitle = ref(
      configMan.configuration.value?.customUI?.trackList?.editingStatusTitle || 'Current Mode',
    );
    const trackListReturnToTrackId = ref<number | null>(
      normalizeReturnToTrackId(configMan.configuration.value?.customUI?.trackList?.returnToTrackId)
        ?? null,
    );
    const attributeButtonOrderList: Ref<AttributeButtonOrderItem[]> = ref([]);

    const trackListTypeSuggestions = computed(() => {
      const suggestions = new Set([...allTypesRef.value, ...trackListTypeFilter.value]);
      return Array.from(suggestions).sort();
    });

    const addNewInformation = () => {
      customUIInformation.value.push('');
    };
    const removeInformation = (index: number) => {
      customUIInformation.value.splice(index, 1);
    };

    function syncAttributeButtonOrderList() {
      const withButtons = attributes.value
        .filter((attr) => {
          const buttonCount = attr.shortcuts?.filter((shortcut) => !!shortcut.button).length ?? 0;
          return shouldShowAttributeInCustomUI(attr, buttonCount);
        })
        .map((attr) => ({
          key: attr.key || `${attr.belongs}_${attr.name}`,
          label: attr.displayText || attr.name,
        }));
      const byKey = new Map(withButtons.map((item) => [item.key, item]));
      const ordered: AttributeButtonOrderItem[] = [];
      customUIAttributeButtonOrder.value.forEach((key) => {
        const item = byKey.get(key);
        if (item) {
          ordered.push(item);
          byKey.delete(key);
        }
      });
      byKey.forEach((item) => ordered.push(item));
      attributeButtonOrderList.value = ordered;
      const newOrder = ordered.map((item) => item.key);
      if (JSON.stringify(newOrder) !== JSON.stringify(customUIAttributeButtonOrder.value)) {
        customUIAttributeButtonOrder.value = newOrder;
      }
    }

    const onAttributeButtonOrderEnd = () => {
      customUIAttributeButtonOrder.value = attributeButtonOrderList.value.map((item) => item.key);
    };

    watch(attributes, () => {
      syncAttributeButtonOrderList();
    }, { deep: true, immediate: true });

    watch([
      () => props.enabled,
      CustomUIEnabled,
      customUITitle,
      customUIInformation,
      customUIWidth,
      customUIAttributeGroupSpacing,
      customUIAttributeButtonOrder,
      trackListEnabled,
      trackListTitle,
      trackListDefaultExpanded,
      trackListPosition,
      trackListTypeFilter,
      trackListFilterCurrentFrame,
      trackListMaxHeight,
      trackListActionSelect,
      trackListActionEdit,
      trackListActionDelete,
      trackListShowType,
      trackListShowFrameRange,
      trackListShowTrackId,
      trackListShowEditingStatus,
      trackListEditingStatusTitle,
      trackListReturnToTrackId,
    ], () => {
      if (!props.enabled) {
        return;
      }
      if (!CustomUIEnabled.value) {
        configMan.setCustomUI(undefined);
        return;
      }
      const normalizedReturnToTrackId = normalizeReturnToTrackId(trackListReturnToTrackId.value);
      let trackList: CustomUITrackListSettings | undefined;
      if (trackListEnabled.value) {
        trackList = {
          enabled: true,
          title: trackListTitle.value,
          defaultExpanded: trackListDefaultExpanded.value || undefined,
          position: trackListPosition.value !== 'below' ? trackListPosition.value : undefined,
          typeFilter: trackListTypeFilter.value.length ? trackListTypeFilter.value : undefined,
          filterCurrentFrame: trackListFilterCurrentFrame.value || undefined,
          maxHeight: trackListMaxHeight.value !== 240 ? trackListMaxHeight.value : undefined,
          actions: {
            select: trackListActionSelect.value ? undefined : false,
            edit: trackListActionEdit.value ? undefined : false,
            delete: trackListActionDelete.value ? undefined : false,
          },
          display: {
            showType: trackListShowType.value ? undefined : false,
            showFrameRange: trackListShowFrameRange.value ? undefined : false,
            showTrackId: trackListShowTrackId.value ? undefined : false,
          },
          showEditingStatus: trackListShowEditingStatus.value ? undefined : false,
          editingStatusTitle: trackListEditingStatusTitle.value !== 'Current Mode'
            ? trackListEditingStatusTitle.value
            : undefined,
          returnToTrackId: normalizedReturnToTrackId,
        };
      }
      const spacing = Number(customUIAttributeGroupSpacing.value);
      const attributeGroupSpacing = Number.isFinite(spacing) && spacing >= 0
        ? Math.trunc(spacing)
        : DEFAULT_ATTRIBUTE_GROUP_SPACING;
      const data = {
        title: customUITitle.value,
        information: customUIInformation.value,
        width: customUIWidth.value,
        // Always persist so 0 and the default (4) are distinguishable from "unset"
        attributeGroupSpacing,
        attributeButtonOrder: customUIAttributeButtonOrder.value.length
          ? customUIAttributeButtonOrder.value
          : undefined,
        trackList,
      };
      configMan.setCustomUI(data);
    }, { deep: true, immediate: true });

    return {
      CustomUIEnabled,
      customUITitle,
      customUIInformation,
      customUIWidth,
      customUIAttributeGroupSpacing,
      attributeButtonOrderList,
      onAttributeButtonOrderEnd,
      addNewInformation,
      removeInformation,
      trackListEnabled,
      trackListTitle,
      trackListDefaultExpanded,
      trackListPosition,
      trackListTypeFilter,
      trackListFilterCurrentFrame,
      trackListMaxHeight,
      trackListActionSelect,
      trackListActionEdit,
      trackListActionDelete,
      trackListShowType,
      trackListShowFrameRange,
      trackListShowTrackId,
      trackListShowEditingStatus,
      trackListEditingStatusTitle,
      trackListReturnToTrackId,
      trackListTypeSuggestions,
    };
  },

});
</script>

<template>
  <v-card data-testid="uisettings-custom-ui">
    <v-card-title>Custom UI Settings</v-card-title>
    <v-card-text>
      <v-row density="compact">
        <v-switch
          v-model="CustomUIEnabled"
          label="Custom UI Enabled"
        />
      </v-row>
      <template v-if="CustomUIEnabled">
        <v-row density="compact">
          <v-text-field v-model="customUITitle" label="Title" />
          <v-text-field v-model.number="customUIWidth" label="Width" />
        </v-row>
        <v-row density="compact">
          <v-text-field
            v-model.number="customUIAttributeGroupSpacing"
            label="Attribute group spacing (px)"
            type="number"
            min="0"
            hint="Vertical space between attribute button groups (default: 4)"
            persistent-hint
          />
        </v-row>
        <v-row>
          <v-btn @click="addNewInformation()">
            Add New
          </v-btn>
        </v-row>
        <v-row
          v-for="(info, index) in customUIInformation"
          :key="index"
          :data-testid="'uisettings-custom-ui-info-row-' + index"
          class="my-2"
        >
          <v-col>
            <v-text-field v-model="customUIInformation[index]" label="Information" />
          </v-col>
          <v-col cols="auto">
            <v-btn icon @click="removeInformation(index)">
              <v-icon color="error">
                mdi-delete
              </v-icon>
            </v-btn>
          </v-col>
        </v-row>
        <v-expansion-panels class="mt-3" flat>
          <v-expansion-panel>
            <v-expansion-panel-title>
              Attribute button order
            </v-expansion-panel-title>
            <v-expansion-panel-text>
              <p
                v-if="!attributeButtonOrderList.length"
                class="text-body-small text-grey"
              >
                No attribute buttons configured. Enable a button on an attribute shortcut to order it here.
              </p>
              <draggable
                v-else
                :list="attributeButtonOrderList"
                item-key="key"
                handle=".drag-handle"
                @end="onAttributeButtonOrderEnd"
              >
                <template #item="{ element: item }">
                  <v-row
                    density="compact"
                    class="mb-1 align-center"
                  >
                    <v-col cols="auto">
                      <v-icon class="drag-handle">
                        mdi-drag
                      </v-icon>
                    </v-col>
                    <v-col>
                      {{ item.label }}
                      <span class="text-body-small text-grey ml-1">({{ item.key }})</span>
                    </v-col>
                  </v-row>
                </template>
              </draggable>
            </v-expansion-panel-text>
          </v-expansion-panel>
        </v-expansion-panels>
        <v-expansion-panels class="mt-3" flat>
          <v-expansion-panel>
            <v-expansion-panel-title>
              Track list
            </v-expansion-panel-title>
            <v-expansion-panel-text>
              <v-switch
                v-model="trackListEnabled"
                label="Enable track list"
                class="mt-0"
              />
              <template v-if="trackListEnabled">
                <v-text-field
                  v-model="trackListTitle"
                  label="Panel title"
                  density="compact"
                  variant="outlined"
                />
                <v-switch
                  v-model="trackListDefaultExpanded"
                  label="Expanded by default"
                />
                <v-select
                  v-model="trackListPosition"
                  :items="[
                    { text: 'Above action buttons', value: 'above' },
                    { text: 'Below action buttons', value: 'below' },
                  ]"
                  item-title="text"
                  item-value="value"
                  label="Position relative to action buttons"
                  density="compact"
                  variant="outlined"
                />
                <v-combobox
                  v-model="trackListTypeFilter"
                  :items="trackListTypeSuggestions"
                  label="Track types"
                  multiple
                  chips
                  closable-chips
                  small-chips
                  density="compact"
                  variant="outlined"
                  hint="Select existing types or type a new name and press Enter"
                  persistent-hint
                />
                <v-switch
                  v-model="trackListFilterCurrentFrame"
                  label="Filter to current frame by default"
                  density="compact"
                  hide-details
                />
                <v-text-field
                  v-model.number="trackListMaxHeight"
                  label="Max list height (px)"
                  type="number"
                  density="compact"
                  variant="outlined"
                  class="mt-2"
                />
                <p class="text-body-small mb-1">
                  Row actions
                </p>
                <v-row density="compact">
                  <v-col cols="4">
                    <v-switch
                      v-model="trackListActionSelect"
                      label="Select"
                      density="compact"
                      hide-details
                    />
                  </v-col>
                  <v-col cols="4">
                    <v-switch
                      v-model="trackListActionEdit"
                      label="Edit"
                      density="compact"
                      hide-details
                    />
                  </v-col>
                  <v-col cols="4">
                    <v-switch
                      v-model="trackListActionDelete"
                      label="Delete"
                      density="compact"
                      hide-details
                    />
                  </v-col>
                </v-row>
                <p class="text-body-small mb-1">
                  Row display
                </p>
                <v-row density="compact">
                  <v-col cols="4">
                    <v-switch
                      v-model="trackListShowTrackId"
                      label="Track ID"
                      density="compact"
                      hide-details
                    />
                  </v-col>
                  <v-col cols="4">
                    <v-switch
                      v-model="trackListShowType"
                      label="Type"
                      density="compact"
                      hide-details
                    />
                  </v-col>
                  <v-col cols="4">
                    <v-switch
                      v-model="trackListShowFrameRange"
                      label="Frame range"
                      density="compact"
                      hide-details
                    />
                  </v-col>
                </v-row>
                <p class="text-body-small mb-1 mt-2">
                  Editing behavior
                </p>
                <v-row density="compact">
                  <v-col cols="12">
                    <v-switch
                      v-model="trackListShowEditingStatus"
                      label="Show editing status / instructions"
                      density="compact"
                      hide-details
                      class="mt-0"
                    />
                  </v-col>
                  <v-col
                    v-if="trackListShowEditingStatus"
                    cols="12"
                    class="pt-0"
                  >
                    <v-text-field
                      v-model="trackListEditingStatusTitle"
                      label="Editing status title"
                      density="compact"
                      variant="outlined"
                      hide-details
                      class="mt-0"
                    />
                  </v-col>
                </v-row>
                <v-text-field
                  v-model.number="trackListReturnToTrackId"
                  label="Return to track ID after edit/create/delete"
                  type="number"
                  density="compact"
                  variant="outlined"
                  clearable
                  hide-details
                  class="mt-2"
                  hint="When set, deselecting or finishing edit/create returns to this track"
                  persistent-hint
                />
              </template>
            </v-expansion-panel-text>
          </v-expansion-panel>
        </v-expansion-panels>
      </template>
    </v-card-text>
  </v-card>
</template>

<style lang="scss">
.drag-handle {
  cursor: grab;
}
</style>
