<!-- eslint-disable max-len -->
<script lang="ts">
import {
  defineComponent,
  ref,
  PropType,
  Ref,
  computed,
  watch,
  shallowRef,
} from 'vue';
import {
  useSelectedTrackId,
  useCameraStore,
  useTime,
  useReadOnlyMode,
  useAttributesFilters,
  useConfiguration,
  useHandler,
} from 'vue-media-annotator/provides';
import type { Attribute, AttributeFilter } from 'vue-media-annotator/use/AttributeTypes';
import AttributeInput from 'dive-common/components/Attributes/AttributeInput.vue';
import PanelSubsection from 'dive-common/components/PanelSubsection.vue';
import TooltipBtn from 'vue-media-annotator/components/TooltipButton.vue';
import context from 'dive-common/store/context';
import { UISettingsKey } from 'vue-media-annotator/ConfigurationManager';
import { useUser } from 'platform/web-girder/store/useUser';
import { StringKeyObject } from 'vue-media-annotator/BaseAnnotation';
import { usePrompt } from 'dive-common/vue-utilities/prompt-service';
import useMetadataLinkUpdater from 'dive-common/use/useMetadataLinkUpdater';
import type { MetadataLinkUpdateContext } from 'dive-common/use/useMetadataLinkUpdater';
import type { Feature } from 'vue-media-annotator/track';
import CurrentFrameLabel from 'dive-common/components/Attributes/CurrentFrameLabel.vue';

const EMPTY_VALUES: StringKeyObject = Object.freeze({}) as StringKeyObject;

type AttributeValue = string | number | boolean | null | undefined;

export default defineComponent({
  components: {
    AttributeInput,
    PanelSubsection,
    TooltipBtn,
    CurrentFrameLabel,
  },
  props: {
    attributes: {
      type: Array as PropType<Attribute[]>,
      required: true,
    },
    editIndividual: {
      type: Object as PropType<Attribute | null>,
      default: null,
    },
    mode: {
      type: String as PropType<'Track' | 'Detection'>,
      required: true,
    },
    user: {
      type: String as PropType<string>,
      default: '',
    },
  },
  setup(props, { emit }) {
    const readOnlyMode = useReadOnlyMode();
    const { prompt } = usePrompt();

    const { frame: frameRef } = useTime();
    const selectedTrackIdRef = useSelectedTrackId();
    const { user: currentUser } = useUser();
    const configMan = useConfiguration();
    const getUISetting = (key: UISettingsKey) => (configMan.getUISetting(key));
    const {
      attributeFilters, sortAndFilterAttributes,
      timelineEnabled, swimlaneEnabled,
    } = useAttributesFilters();
    const handler = useHandler();
    const { updateAttributeMetadataLink } = useMetadataLinkUpdater();
    const timelineActive = computed(
      () => (Object.values(timelineEnabled.value).filter((item) => item).length),
    );
    const swimlaneActive = computed(
      () => (Object.values(swimlaneEnabled.value).filter((item) => item).length),
    );
    const cameraStore = useCameraStore();
    const activeSettings = ref(true);
    const sortingMethods = ['a-z', '1-0'];
    const sortingMethodIcons = ['mdi-sort-alphabetical-ascending', 'mdi-sort-numeric-ascending'];
    const sortingMode = ref(0);

    const selectedTrack = computed(() => {
      if (selectedTrackIdRef.value !== null) {
        return cameraStore.getAnyTrack(selectedTrackIdRef.value);
      }
      return null;
    });

    const highlightedAttribute: Ref<Attribute | null> = ref(null);

    // Using Revision to nudge the attributes after updating them
    const selectedAttributes = computed(() => {
      if (selectedTrack.value && selectedTrack.value.revision.value) {
        const t = selectedTrack.value;
        if (t !== undefined && t !== null) {
          if (props.mode === 'Track') {
            return t;
          }
          if (props.mode === 'Detection') {
            const [real] = t.getFeature(frameRef.value);
            return real;
          }
        }
      }
      return null;
    });

    /*
     * Per-frame state the template and sorting need, kept in refs that are only assigned when
     * something actually changes. Vue 2 computeds pass their dependencies on to whatever reads
     * them, so reading selectedAttributes (which depends on the frame and returns a new
     * interpolated object every frame) would re-sort and re-render every attribute row on every
     * frame of playback, even though frames between keyframes never carry attribute values.
     */
    const hasFeature = ref(false);
    const isInterpolated = ref(false);
    // Wrapped so a track edit that mutates the attributes object in place still updates
    const frameValues = shallowRef<{ values: StringKeyObject }>({ values: EMPTY_VALUES });
    let lastValues: StringKeyObject | undefined;
    let lastRevision: number | undefined;
    watch(
      [selectedAttributes, () => selectedTrack.value?.revision.value],
      ([selected, revision]) => {
        hasFeature.value = !!selected;
        isInterpolated.value = !!selected && (selected as Feature).keyframe === false;
        const values = (selected?.attributes as StringKeyObject | undefined) ?? EMPTY_VALUES;
        if (values !== lastValues || revision !== lastRevision) {
          lastValues = values;
          lastRevision = revision as number | undefined;
          frameValues.value = { values };
        }
      },
      { immediate: true },
    );

    const filteredFullAttributes = computed(() => {
      let additionFilters: AttributeFilter[] = [];
      let mode: 'track' | 'detection' = 'track';
      if (props.mode === 'Track') {
        additionFilters = attributeFilters.value.filter((item) => item.belongsTo === 'track');
      } else {
        additionFilters = attributeFilters.value.filter((item) => item.belongsTo === 'detection');
        mode = 'detection';
      }
      const attributeVals = frameValues.value.values;
      return sortAndFilterAttributes(props.attributes, mode, attributeVals, sortingMode.value, additionFilters, highlightedAttribute.value);
    });

    const activeAttributesCount = computed(() => {
      const { values } = frameValues.value;
      return props.attributes.filter((a) => values[a.name] !== undefined).length;
    });

    function toggleActiveSettings() {
      activeSettings.value = !activeSettings.value;
    }

    async function updateAttribute(
      { name, value }: { name: string; value: unknown },
      attribute: Attribute,
    ) {
      if (selectedTrackIdRef.value !== null) {
        // Tracks across all cameras get the same attributes set if they are linked
        const tracks = cameraStore.getTrackAll(selectedTrackIdRef.value);
        let user: null | string = null;
        if (attribute.user) {
          user = props.user || currentUser.value?.login || null;
        }
        if (tracks.length) {
          if (props.mode === 'Track') {
            tracks.forEach((track) => track.setAttribute(name, value, user));
          } else if (props.mode === 'Detection' && frameRef.value !== undefined) {
            tracks.forEach((track) => track.setFeatureAttribute(frameRef.value, name, value, user));
          }
        }
        let metaCtx: MetadataLinkUpdateContext | undefined;
        if (
          props.mode === 'Detection'
          && frameRef.value !== undefined
          && selectedTrackIdRef.value !== null
        ) {
          const track = cameraStore.getAnyTrack(selectedTrackIdRef.value);
          const [feat] = track?.getFeature(frameRef.value) ?? [null];
          metaCtx = {
            featureAttributes: feat?.attributes,
            userLogin: props.user || currentUser.value?.login || null,
            frame: frameRef.value,
            track: track ?? undefined,
          };
        }
        await updateAttributeMetadataLink(attribute, value, metaCtx);
      }
    }

    function editAttribute(attribute: Attribute) {
      emit('edit-attribute', attribute);
    }

    function setEditIndividual(attribute: Attribute) {
      emit('set-edit-individual', attribute);
    }
    function addAttribute() {
      emit('add-attribute', props.mode);
    }
    function clickSortToggle() {
      sortingMode.value = (sortingMode.value + 1) % sortingMethods.length;
    }

    const filtersActive = computed(() => {
      let additionFilters: AttributeFilter[] = [];
      if (props.mode === 'Track') {
        additionFilters = attributeFilters.value.filter((item) => item.belongsTo === 'track');
      } else {
        additionFilters = attributeFilters.value.filter((item) => item.belongsTo === 'detection');
      }
      return !!additionFilters.find((filter) => filter.filterData.active === true);
    });

    function openFilter() {
      context.openClose('AttributesSideBar', true, 'Filtering');
    }
    function openTimeline(value: 'Timeline' | 'Swimlane') {
      context.openClose('AttributesSideBar', true, value);
    }

    function getAttributeValue(attribute: Attribute): AttributeValue {
      const { values } = frameValues.value;
      if (!attribute.user) {
        return values[attribute.name] as AttributeValue;
      }
      const user = props.user || currentUser.value?.login || null;
      const userAttributes = values.userAttributes as StringKeyObject | undefined;
      if (user && userAttributes !== undefined && userAttributes[user]) {
        if ((userAttributes[user] as StringKeyObject)[attribute.name]) {
          return (userAttributes[user] as StringKeyObject)[attribute.name] as AttributeValue;
        }
      }
      return undefined;
    }

    const selectAttributeRow = (attribute: Attribute) => {
      highlightedAttribute.value = attribute;
    };

    watch(() => props.attributes, () => {
      if (highlightedAttribute.value) {
        const found = filteredFullAttributes.value.find((item) => item.key === highlightedAttribute.value?.key);
        if (found) {
          highlightedAttribute.value = found;
        }
      }
    });

    const seekToAttribute = (attribute: Attribute, action: 'first' | 'last' | 'next' | 'prev') => {
      if (selectedTrackIdRef.value !== null) {
        // Tracks across all cameras get the same attributes set if they are linked
        const track = cameraStore.getTrack(selectedTrackIdRef.value);
        let user: null | string = null;
        if (attribute.user) {
          user = props.user || currentUser.value?.login || null;
        }
        if (track) {
          const newFrame = track.getFeatureAttributeFrame(attribute.name, action, frameRef.value, user);
          if (newFrame !== null) {
            handler.seekFrame(newFrame);
          }
        }
      }
    };

    const truncatedAttributeNames = ref<Record<string, boolean>>({});

    const checkAttributeNameTruncation = (event: MouseEvent, key: string) => {
      const el = event.currentTarget as HTMLElement;
      truncatedAttributeNames.value = {
        ...truncatedAttributeNames.value,
        [key]: el.scrollWidth > el.clientWidth,
      };
    };

    const isAttributeNameTruncated = (key: string) => !!truncatedAttributeNames.value[key];

    const clearFeatureAttributes = async (attribute: Attribute) => {
      const result = await prompt({
        title: 'Confirm',
        text: `Do you want to delete all of ${attribute.name} values?`,
        confirm: true,
      });
      if (!result) {
        return;
      }

      if (selectedTrackIdRef.value !== null) {
        // Tracks across all cameras get the same attributes set if they are linked
        const track = cameraStore.getTrack(selectedTrackIdRef.value);
        let user: null | string = null;
        if (attribute.user) {
          user = props.user || currentUser.value?.login || null;
        }
        if (track) {
          track.clearFeatureAttributeValues(attribute.name, user);
        }
      }
    };

    return {
      activeAttributesCount,
      hasFeature,
      isInterpolated,
      frameValues,
      filteredFullAttributes,
      activeSettings,
      readOnlyMode,
      //functions
      toggleActiveSettings,
      updateAttribute,
      editAttribute,
      addAttribute,
      setEditIndividual,
      getAttributeValue,
      //Sorting & Filters
      sortingMethodIcons,
      sortingMode,
      clickSortToggle,
      openFilter,
      openTimeline,
      timelineActive,
      swimlaneActive,
      filtersActive,
      getUISetting,
      highlightedAttribute,
      selectAttributeRow,
      seekToAttribute,
      clearFeatureAttributes,
      checkAttributeNameTruncation,
      isAttributeNameTruncated,
    };
  },
});
</script>

<template>
  <panel-subsection
    v-if="hasFeature"
    :data-testid="'trackdetails-attributes-' + mode.toLowerCase()"
  >
    <template
      #header
    >
      <v-row
        class="align-center"
        no-gutters
      >
        <v-col>
          <b class="attribute-header">{{ mode }} Attributes</b>
          <div
            v-if="mode === 'Detection'"
            no-gutters
            class="text-body-small"
          >
            <current-frame-label />
            <tooltip-btn
              v-if="isInterpolated"
              size="x-small"
              color="warning"
              icon="mdi-alert"
              tooltip-text="Not a Keyframe can't edit attributes.  Check if interpolation is on."
            />
          </div>
        </v-col>
        <v-tooltip
          v-if="getUISetting('UIAttributeAdding') && user === ''"
          open-delay="200"
          location="bottom"
          max-width="200"
        >
          <template #activator="{ props }">
            <v-btn
              size="small"
              icon
              :disabled="readOnlyMode"
              v-bind="props"
              @click="addAttribute"
            >
              <v-icon size="small">
                mdi-plus
              </v-icon>
            </v-btn>
          </template>
          <span>Add a new {{ mode }} Attribute</span>
        </v-tooltip>
        <v-tooltip
          v-if="user === ''"
          open-delay="200"
          location="bottom"
          max-width="200"
        >
          <template #activator="{ props }">
            <v-btn
              size="small"
              icon
              class="ml-2"
              :color="activeSettings ? 'accent' : ''"
              v-bind="props"
              variant="text"
              @click="toggleActiveSettings()"
            >
              <v-icon size="small">
                mdi-eye
              </v-icon>
            </v-btn>
          </template>
          <span>Show/Hide un-used</span>
        </v-tooltip>
        <tooltip-btn
          :icon="sortingMethodIcons[sortingMode]"
          tooltip-text="Sort types by value or alphabetically"
          @click="clickSortToggle"
        />
        <tooltip-btn
          v-if="getUISetting('UIAttributeDetails') && user === ''"
          icon="mdi-filter"
          :color="filtersActive ? 'primary' : 'default'"
          :tooltip-text="filtersActive
            ? 'Filters are active, click to view' : 'No filters are active, click to edit'"
          @click="openFilter"
        />
        <tooltip-btn
          v-if="mode === 'Detection' && getUISetting('UIAttributeDetails') && user === ''"
          icon="mdi-chart-line-variant"
          :color="timelineActive ? 'primary' : 'default'"
          tooltip-text="Timeline Settings for Detection Attributes"
          @click="openTimeline('Timeline')"
        />
        <tooltip-btn
          v-if="mode === 'Detection' && getUISetting('UIAttributeDetails') && user === ''"
          icon="mdi-chart-timeline"
          :color="swimlaneActive ? 'primary' : 'default'"
          tooltip-text="Swimlane Settings for Detection Attributes"
          @click="openTimeline('Swimlane')"
        />
        <div
          v-else
          class="blank-spacer"
        />
      </v-row>
      <v-row
        v-if="highlightedAttribute !== null"
        class="selected-section"
        no-gutters
        density="compact"
      >
        <v-col
          cols="12"
          class="text-center py-1"
        >
          <b class="attribute-header">Selected Attribute:</b>
          <div class="text-body-small selected-attribute-name">
            <div
              class="type-color-box"
              :style="{
                backgroundColor: highlightedAttribute.color,
              }"
            />
            <span class="selected-attribute-label">{{ highlightedAttribute.name }}</span>
          </div>
        </v-col>
        <v-col
          cols="12"
          class="selected-attribute-actions py-1"
        >
          <tooltip-btn
            icon="mdi-close-octagon-outline"
            color="error"
            tooltip-text="Deselect Attribute"
            @click="highlightedAttribute = null"
          />
          <tooltip-btn
            icon="mdi-chevron-double-left"
            tooltip-text="Seek to First Value"
            @click="seekToAttribute(highlightedAttribute, 'first')"
          />
          <tooltip-btn
            icon="mdi-chevron-left"
            tooltip-text="Seek to previous Value"
            @click="seekToAttribute(highlightedAttribute, 'prev')"
          />
          <tooltip-btn
            icon="mdi-chevron-right"
            tooltip-text="Seek to next Value"
            @click="seekToAttribute(highlightedAttribute, 'next')"
          />
          <tooltip-btn
            icon="mdi-chevron-double-right"
            tooltip-text="Seek to end Value"
            @click="seekToAttribute(highlightedAttribute, 'last')"
          />
          <tooltip-btn
            icon="mdi-delete-alert"
            color="yellow"
            tooltip-text="Clear all attribute values"
            @click="clearFeatureAttributes(highlightedAttribute)"
          />
        </v-col>
      </v-row>
    </template>

    <template
      v-if="hasFeature"
      #scroll-section
    >
      <v-col
        v-if="
          activeSettings || activeAttributesCount
        "
        class="pa-0"
      >
        <span
          v-for="(attribute) of filteredFullAttributes"
          :key="`${attribute.name}_${attribute.user}`"
          :class="{
            'detection-row': mode === 'Detection' && !(highlightedAttribute !== null && highlightedAttribute.key === attribute.key),
            'highlighted-row': highlightedAttribute !== null && highlightedAttribute.key === attribute.key,
          }"
        >
          <v-row
            v-if="
              activeSettings
                || frameValues.values[attribute.name] !== undefined
            "
            class="ma-0 align-center"
            :class="{
              'highlighted-row': highlightedAttribute !== null && highlightedAttribute.key === attribute.key,
            }"
            density="compact"
            @click="selectAttributeRow(attribute)"
          >
            <v-col class="attribute-name">
              <div class="attribute-name-inner">
                <div
                  class="type-color-box"
                  :style="{
                    backgroundColor: attribute.color,
                  }"
                />
                <v-tooltip
                  location="bottom"
                  open-delay="200"
                  max-width="300"
                  :disabled="!isAttributeNameTruncated(attribute.key)"
                >
                  <template #activator="{ props }">
                    <span
                      class="attribute-name-text"
                      v-bind="props"
                      @mouseenter="checkAttributeNameTruncation($event, attribute.key)"
                    >{{ attribute.name }}:</span>
                  </template>
                  <span>{{ attribute.name }}</span>
                </v-tooltip>
              </div>
            </v-col>
            <v-col class="px-1">
              <AttributeInput
                v-if="activeSettings"
                :datatype="attribute.datatype"
                :name="attribute.name"
                :disabled="readOnlyMode
                  || (mode === 'Detection' && isInterpolated)"
                :values="attribute.values || undefined"
                :value="getAttributeValue(attribute)"
                :locked-value="!!attribute.lockedValues"
                :type-settings="attribute.editor || null"
                @change="
                  updateAttribute($event, attribute)"
              />
              <div v-else>
                <div
                  v-if="editIndividual != attribute"
                  class="attribute-item-value"
                  @click.stop="setEditIndividual(attribute)"
                >
                  {{ getAttributeValue(attribute) }}
                </div>
                <div v-else>
                  <AttributeInput
                    :datatype="attribute.datatype"
                    :name="attribute.name"
                    :disabled="readOnlyMode"
                    :values="attribute.values || undefined"
                    :value="getAttributeValue(attribute)"
                    :locked-value="!!attribute.lockedValues"
                    :type-settings="attribute.editor || null"
                    focus
                    @change="updateAttribute($event, attribute)"
                  />
                </div>
              </div>
            </v-col>
            <v-col
              v-if="activeSettings"
              cols="1"
            >
              <v-btn
                v-if="getUISetting('UIAttributeSettings') && user === ''"
                icon
                size="x-small"
                @click="editAttribute(attribute)"
              >
                <v-icon size="small"> mdi-cog </v-icon>
              </v-btn>
            </v-col>
          </v-row>
        </span>
      </v-col>
      <v-col v-else>
        <div style="font-size: 0.75em">
          No {{ mode }} attributes set
        </div>
      </v-col>
    </template>
  </panel-subsection>
</template>

<style scoped lang="scss">
.attribute-header {
  font-size: 10px;
}
.attribute-item-value {
  max-width: 80%;
  margin: 0px;
  &:hover {
    cursor: pointer;
    font-weight: bold;
  }
}
.attribute-name {
  font-size: 0.8em;
  flex: 0 0 50%;
  max-width: 50%;
  min-width: 0;
  overflow: hidden;
}

.attribute-name-inner {
  display: flex;
  align-items: center;
  min-width: 0;
  gap: 5px;
}

.attribute-name-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  min-width: 0;
}

.type-color-box {
  flex-shrink: 0;
  display: inline-block;
  margin-right: 0;
  min-width: 8px;
  max-width: 8px;
  min-height: 8px;
  max-height: 8px;
}
.blank-spacer {
  min-width: 28px;
  min-height: 28px;
  max-width: 28px;
  max-height: 28px;
}

.highlighted-row {
  background-color: #005fa288;
}

.detection-row {
  :hover {
    background-color: #005fa2;
  }
}

.selected-section {
  border-top: 1px solid gray;
}

.selected-attribute-name {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 5px;
  padding: 0 8px;
}

.selected-attribute-label {
  word-break: break-word;
}

.selected-attribute-actions {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
}

</style>
