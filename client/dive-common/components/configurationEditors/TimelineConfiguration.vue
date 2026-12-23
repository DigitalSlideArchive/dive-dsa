<!-- eslint-disable max-len -->
<script lang="ts">
import {
  defineComponent, ref, PropType, Ref, computed,
} from 'vue';
import { TimelineConfiguration, TimelineDisplay } from 'vue-media-annotator/ConfigurationManager';
import { useTimelineFilters, useAttributesFilters } from 'vue-media-annotator/provides';

export default defineComponent({
  name: 'TimelineConfiguration',
  components: {
  },
  props: {
    timelineConfig: {
      type: Object as PropType<TimelineConfiguration>,
      required: true,
    },
    configName: {
      type: String,
      default: '',
    },
  },
  setup(props, { emit }) {
    const baseHeight = ref(props.timelineConfig.maxHeight || 300);
    const editingTimeline = ref(false);
    const currentEditIndex = ref(-1);
    const currentEditName = ref('');
    const currentEditOrder = ref(0);
    const currentEditMaxHeight = ref(300);
    const currentEditDismissable = ref(false);
    const currentEditType: Ref<TimelineDisplay['type']> = ref('event');
    const timelineFilters = useTimelineFilters();
    const { timelineGraphs, swimlaneGraphs } = useAttributesFilters();

    const availableTimelines = computed(() => {
      const base: {name: string; type: TimelineDisplay['type']}[] = [{ name: 'event', type: 'event' }, { name: 'detections', type: 'detections' }];
      timelineFilters.timelines.value.forEach((timeline) => {
        base.push({ name: timeline.name, type: 'filter' });
      });
      Object.entries(timelineGraphs.value).forEach(([name]) => {
        base.push({ name, type: 'graph' });
      });
      Object.entries(swimlaneGraphs.value).forEach(([name]) => {
        base.push({ name, type: 'swimlane' });
      });
      const filtered = base.filter((item) => (props.timelineConfig.timelines.findIndex((timeline) => (timeline.name === item.name)) === -1));
      return filtered;
    });

    const editTimeline = (index: number) => {
      editingTimeline.value = true;
      if (index !== -1) {
        currentEditIndex.value = index;
        currentEditName.value = props.timelineConfig.timelines[index].name;
        currentEditMaxHeight.value = props.timelineConfig.timelines[index].maxHeight || -1;
        currentEditDismissable.value = props.timelineConfig.timelines[index].dismissable;
        currentEditType.value = props.timelineConfig.timelines[index].type || 'event';
        currentEditOrder.value = props.timelineConfig.timelines[index].order;
      } else {
        currentEditIndex.value = 0;
      }
    };

    const cancel = () => {
      editingTimeline.value = false;
      currentEditIndex.value = -1;
    };

    const save = () => {
      // Emit up the saved value to make sure it is set as a new option.
      const updateData: TimelineDisplay = {
        name: currentEditName.value,
        order: currentEditOrder.value,
        dismissable: currentEditDismissable.value,
        type: currentEditType.value,
        maxHeight: currentEditMaxHeight.value,
      };
      emit('update-timeline', { index: currentEditIndex.value, data: updateData });
      editingTimeline.value = false;
      currentEditIndex.value = -1;
    };

    const deleteTimeline = (index: number) => {
      emit('delete-timeline', index);
    };

    const addTimeline: Ref<string | null> = ref(null);

    const returnTimelineType = (name: string | null) => {
      if (name === null) {
        return '';
      }
      const found = availableTimelines.value.find((item) => (item.name === name));
      return found?.type || '';
    };

    return {
      currentEditIndex,
      currentEditName,
      currentEditType,
      editingTimeline,
      currentEditDismissable,
      currentEditMaxHeight,
      currentEditOrder,
      editTimeline,
      save,
      cancel,
      deleteTimeline,
      availableTimelines,
      addTimeline,
      baseHeight,
      returnTimelineType,
    };
  },
});
</script>

<template>
  <v-card data-testid="config-timeline-configuration">
    <h2>Custom Timeline List</h2>
    <v-card-text>
      <v-row density="compact">
        <v-text-field
          :model-value="configName"
          label="Configuration Name"
          variant="outlined"
          density="compact"
          class="mr-2"
          @update:model-value="$emit('update-config-name', $event)"
        />
      </v-row>
      <v-row density="compact">
        <v-select
          v-model="addTimeline"
          :items="availableTimelines"
          item-title="name"
          item-value="name"
          label="Timeline"
        >
          <template #item="{ props, item }">
            <v-list-item
              v-bind="props"
              :title="`Name: ${item.name} Type: ${item.type}`"
            />
          </template>
        </v-select>
        <v-btn
          :disabled="!addTimeline"
          @click="$emit('add-timeline', { name: addTimeline, type: returnTimelineType(addTimeline) })"
        >
          Add Timeline
        </v-btn>
      </v-row>
      <v-row density="compact">
        <v-text-field
          v-model.number="baseHeight"
          type="number"
          label="Max Timeline Area Height"
          style="max-width: 150px;"
          :rules="[v => (v >= 50) || 'Value needs to be 50 or higher']"
          @update:model-value="$emit('update-height', Number($event))"
        />
      </v-row>
      <v-row
        v-for="(timeline, index) in timelineConfig.timelines"
        :key="timeline.name"
        density="compact"
      >
        <v-col cols="3">
          {{ timeline.name }}
        </v-col>
        <v-col>
          <span>Height:</span>
          {{ timeline.maxHeight }}
        </v-col>
        <v-col>
          <span>Order:</span>
          {{ timeline.order }}
        </v-col>
        <v-col>
          <span>Dismissable:</span>
          {{ timeline.dismissable }}
        </v-col>
        <v-col>
          <span>Type:</span>
          {{ timeline.type }}
        </v-col>
        <v-spacer />
        <v-col>
          <v-icon @click="editTimeline(index)">
            mdi-pencil
          </v-icon>
          <v-icon
            color="error"
            @click="deleteTimeline(index)"
          >
            mdi-delete
          </v-icon>
        </v-col>
      </v-row>
    </v-card-text>
    <div v-if="editingTimeline">
      <v-card
        class="pa-3"
        style="border: 2px solid white;"
      >
        <v-card-title> Editing </v-card-title>
        <v-row density="compact">
          <v-col><h2> Name: {{ currentEditName }}</h2></v-col>
          <v-col>
            <h2> Type: {{ currentEditType }}</h2>
          </v-col>
        </v-row>
        <v-row density="compact">
          <v-text-field
            v-model.number="currentEditMaxHeight"
            label="Max Height"
            class="px-2"
            style="max-width:250px"
            min
            type="number"
            hint="-1 is auto sizing"
            persistent-hint
            :rules="[v => (v >= -1) || 'Value needs to be -1 or higher']"
          />
          <v-text-field
            v-model.number="currentEditOrder"
            label="Order"
            type="number"
            class="px-2"
            style="max-width:100px"
          />
        </v-row>
        <v-row density="compact">
          <v-switch
            v-model="currentEditDismissable"
            label="Dismissable"
          />
        </v-row>
        <v-card-actions>
          <v-spacer />
          <v-btn
            variant="text"
            @click="cancel()"
          >
            Cancel
          </v-btn>
          <v-btn
            color="primary"
            @click="save()"
          >
            Save
          </v-btn>
        </v-card-actions>
      </v-card>
    </div>
  </v-card>
</template>

<style lang="scss">
</style>
