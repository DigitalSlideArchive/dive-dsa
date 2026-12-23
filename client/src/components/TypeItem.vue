<script lang="ts">
import { computed, defineComponent } from 'vue';
import TooltipBtn from './TooltipButton.vue';

/* Horizontal padding is the width of checkbox, scrollbar, and edit button */
const HorizontalPadding = 42 + 14 + 20;

export default defineComponent({
  name: 'TypeItem',

  components: { TooltipBtn },

  props: {
    type: {
      type: String,
      required: true,
    },
    displayText: {
      type: String,
      required: true,
    },
    confidenceFilterNum: {
      type: Number,
      required: true,
    },
    color: {
      type: String,
      required: true,
    },
    checked: {
      type: Boolean,
      required: true,
    },
    width: {
      type: Number,
      default: 300,
    },
  },

  setup: (props) => ({
    cssVars: computed(() => ({ '--content-width': `${props.width - HorizontalPadding}px` })),
  }),
});
</script>

<template>
  <v-row
    :style="cssVars"
    class="hover-show-parent align-center my-0 type-row"
  >
    <v-col class="d-flex flex-row py-0 align-center">
      <v-checkbox
        :model-value="checked"
        :color="color"
        density="compact"
        hide-details
        class="my-0 type-row-checkbox pl-2"
        @update:model-value="$emit('setCheckedTypes', $event)"
      >
        <template #label>
          <div class="text-body-medium text-grey-lighten-1 d-flex flex-row nowrap">
            <v-tooltip
              open-delay="200"
              location="bottom"
            >
              <template #activator="{ props }">
                <span
                  class="nowrap"
                  v-bind="props"
                >
                  {{ displayText }}
                </span>
              </template>
              <span>{{ displayText }} </span>
            </v-tooltip>
            <v-tooltip
              v-if="confidenceFilterNum"
              open-delay="200"
              location="bottom"
              class="align-self-end"
            >
              <template #activator="{ props }">
                <span
                  class="outlined"

                  v-bind="props"
                >
                  {{ `>${confidenceFilterNum}` }}
                </span>
              </template>
              <span>Type has threshold set individually</span>
            </v-tooltip>
          </div>
        </template>
      </v-checkbox>
      <v-spacer />
      <v-tooltip
        open-delay="100"
        location="bottom"
      >
        <template #activator="{ props }">
          <v-btn
            class="hover-show-child"
            icon
            size="small"
            v-bind="props"
            @click="$emit('clickEdit', type)"
          >
            <v-icon
              size="small"
            >
              mdi-pencil
            </v-icon>
          </v-btn>
        </template>
        <span>Edit</span>
      </v-tooltip>
    </v-col>
  </v-row>
</template>

<style lang="scss" scoped>
.nowrap {
  white-space: nowrap;
  overflow: hidden;
  max-width: var(--content-width);
  text-overflow: ellipsis;
}

/* Rows are ROW_HEIGHT (30px) tall: v3 items flow, so the v2 overlap from my-1 is gone. */
.type-row-checkbox {
  --v-input-control-height: 30px;
}

/* v2 put 8px between the 24px checkbox and its label; the v3 compact wrapper is 28px,
   so rows need 4px more. */
.type-row :deep(.v-selection-control__wrapper) {
  margin-right: 4px;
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
</style>
