<script lang="ts">
import {
  ref,
  defineComponent,
  Ref,
} from 'vue';
import AttributeKeyFilterVue from 'vue-media-annotator/components/AttributeFilter/AttributeKeyFilter.vue';
import {
  SwimlaneGraph,
} from 'vue-media-annotator/use/AttributeTypes';
import AttributeSwimlaneGraph from './AttributeSwimlaneGraph.vue';
import { useAttributesFilters } from '../provides';
import TooltipBtn from './TooltipButton.vue';

/* Magic numbers involved in height calculation */
export default defineComponent({
  name: 'AttributeTimelineString',

  components: {
    TooltipBtn,
    AttributeKeyFilter: AttributeKeyFilterVue,
    AttributeSwimlaneGraph,
  },

  props: {
    height: {
      type: Number,
      default: 200,
    },
    width: {
      type: Number,
      default: 300,
    },
  },

  setup() {
    const {
      setSwimlaneEnabled, setSwimlaneGraph, removeSwimlaneFilter,
      swimlaneGraphs,
    } = useAttributesFilters();
    const addEditSwimlaneDialog = ref(false);
    const isNewSwimlane = ref(false);

    const currentlyEditingSwimlane: Ref<undefined | SwimlaneGraph> = ref();
    const addEditSwimlane = (item?: SwimlaneGraph) => {
      if (item) {
        currentlyEditingSwimlane.value = item;
        isNewSwimlane.value = false;
      } else {
        isNewSwimlane.value = true;
        currentlyEditingSwimlane.value = {
          name: 'swimlane',
          filter: {
            appliedTo: ['all'],
            active: true, // if this filter is active
            value: true,
            type: 'key' as const,
          },
          enabled: false,
        };
      }
      addEditSwimlaneDialog.value = true;
    };

    const deleteFilter = (item: SwimlaneGraph) => {
      removeSwimlaneFilter(item.name);
    };

    const closeSwimlaneDialog = () => {
      addEditSwimlaneDialog.value = false;
      currentlyEditingSwimlane.value = undefined;
    };

    return {
      setSwimlaneEnabled,
      setSwimlaneGraph,
      addEditSwimlane,
      deleteFilter,
      swimlaneGraphs,
      addEditSwimlaneDialog,
      currentlyEditingSwimlane,
      closeSwimlaneDialog,
      isNewSwimlane,
    };
  },
});
</script>

<template>
  <div>
    <v-card data-testid="context-panel-attribute-timeline-string">
      <ul>
        <li>
          Display the selected attributes string values in the timeline
          for the currently selected track.
        </li>
        <li>Click on the Cog wheel to change which attributes to graph.</li>
        <li>
          The attributes graph button will be displayed near the "Detections" and
          "Events" button on the timeline.
        </li>
      </ul>
      <v-card-text>
        <v-row
          v-for="item in swimlaneGraphs"
          :key="item.name"
          density="compact"
        >
          <v-checkbox
            class="my-0 ml-1 pt-0 mr-2"
            density="compact"
            hide-details
            :model-value="item.enabled"
            @click="setSwimlaneEnabled(item.name, !item.enabled)"
          />
          <span>{{ item.name }}</span>
          <v-spacer />
          <tooltip-btn
            icon="mdi-cog"
            size="x-small"
            tooltip-text="Edit Settings of Filter"
            @click="addEditSwimlane(item)"
          />
          <tooltip-btn
            icon="mdi-delete"
            color="error"
            size="x-small"
            tooltip-text="Delete Filter"
            @click="deleteFilter(item)"
          />
        </v-row>
      </v-card-text>
      <v-card-actions>
        <v-btn
          color="success"
          tooltip-text="Add Filter"
          @click="addEditSwimlane()"
        >
          Add Swimlane
        </v-btn>
      </v-card-actions>
    </v-card>
    <v-dialog
      v-model="addEditSwimlaneDialog"
      width="800"
    >
      <attribute-swimlane-graph
        v-if="currentlyEditingSwimlane !== undefined"
        :swimlane-graph="currentlyEditingSwimlane"
        :is-new="isNewSwimlane"
        @close="closeSwimlaneDialog()"
      />
    </v-dialog>
  </div>
</template>

<style scoped lang='scss'>

.border-highlight {
   border-bottom: 1px solid gray;
 }

.type-checkbox {
  max-width: 80%;
  overflow-wrap: anywhere;
}

.hover-show-parent {
  .hover-show-child {
    display: none;
  }

  &:hover {
    .hover-show-child {
      display: inherit;
    }
  }
}
.outlined {
  background-color: gray;
  color: #222;
  font-weight: 600;
  border-radius: 6px;
  padding: 0 5px;
  font-size: 12px;
}

.graph-settings-area {
  padding: 5px;
}

.graph-settings-list{
 border: 1px solid gray;

 .selected-setting {
  background-color: darkgray;
 }
}
.graphsetting {
  font-size:0.75em;
}

.type-color-box {
    margin: 7px;
    margin-top: 4px;
    min-width: 15px;
    max-width: 15px;
    min-height: 15px;
    max-height: 15px;
}

.editGraphCard {
  border: 2px solid gray;
}
</style>
