<!-- eslint-disable max-len -->
<script lang="ts">
import {
  defineComponent, ref, PropType, watch, computed, Ref,
} from 'vue';
import { useTrackFilters, useTrackStyleManager } from 'vue-media-annotator/provides';
import { Attribute, AttributeRendering } from 'vue-media-annotator/use/AttributeTypes';

export default defineComponent({
  name: 'AttributeRendering',
  props: {
    modelValue: {
      type: Object as PropType<AttributeRendering>,
      required: true,
    },
    attribute: {
      type: Object as PropType<Attribute>,
      required: true,
    },

  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    const typeStylingRef = useTrackStyleManager().typeStyling;
    const trackFilterControls = useTrackFilters();
    const types = computed(() => ['all', ...trackFilterControls.allTypes.value]);

    const typeFilter: Ref<string[]> = ref(props.modelValue.typeFilter || ['all']);

    const deleteChip = (item: string) => {
      const index = typeFilter.value.indexOf(item);
      if (index >= 0) {
        typeFilter.value.splice(index, 1);
      }
    };

    const selected = ref(props.modelValue.selected || false);

    const displayName = ref(props.modelValue.displayName);
    const displayTextSize = ref(props.modelValue.displayTextSize);
    const valueTextSize = ref(props.modelValue.valueTextSize);
    const displayColor = ref(props.modelValue.displayColor);
    const displayColorAuto = ref(props.modelValue.displayColor === 'auto');
    const valueColor = ref(props.modelValue.valueColor);
    const valueColorAuto = ref(props.modelValue.valueColor === 'auto');
    const order = ref(props.modelValue.order);
    const locationOptions = ref(['inside', 'outside']);
    const location = ref(props.modelValue.location);
    const box = ref(props.modelValue.box);
    const boxColor = ref(props.modelValue.boxColor);
    const boxColorAuto = ref(props.modelValue.boxColor === 'auto');
    const boxThickness = ref(props.modelValue.boxThickness);
    const boxBackground: Ref<string | undefined> = ref(props.modelValue.boxBackground);
    const boxBackgroundSwitch = ref(!!props.modelValue.boxBackground);
    const boxOpacity: Ref<number | undefined> = ref(props.modelValue.boxOpacity);
    const layoutOptions = ref(['vertical', 'horizontal']);
    const layout = ref(props.modelValue.layout);
    const cornerOptions = ref(['SE', 'SW', 'NW']);
    const corner = ref(props.modelValue.corner);
    const sticky = ref(props.modelValue.sticky || false);
    const displayDimOptions = ref(['px', '%', 'auto']);
    const displayWidthType = ref(props.modelValue.displayWidth.type);
    const displayWidthVal = ref(props.modelValue.displayWidth.val);
    const displayHeightType = ref(props.modelValue.displayHeight.type);
    const displayHeightVal = ref(props.modelValue.displayHeight.val);
    const currentEditColor = ref('');
    const currentEditColorType = ref('');
    const editingColor = ref(false);

    const computedDisplayColor = computed(() => {
      if (displayColorAuto.value || displayColor.value === 'auto') {
        return props.attribute.color || 'white';
      }
      return displayColor.value;
    });
    const computedValueColor = computed(() => {
      if (valueColorAuto.value || valueColor.value === 'auto') {
        return props.attribute.color || 'white';
      }
      return valueColor.value;
    });
    const computedBoxColor = computed(() => {
      if (boxColorAuto.value || boxColor.value === 'auto') {
        return props.attribute.color || 'white';
      }
      return boxColor.value;
    });

    watch([displayName, displayTextSize, valueTextSize, displayColor, valueColor, order,
      location, box, boxColor, boxThickness, layout, location, corner, displayWidthType, displayWidthVal,
      displayHeightType, displayHeightVal, typeFilter, computedBoxColor,
      computedDisplayColor, computedValueColor, selected, boxBackground, boxOpacity, boxThickness, sticky], () => {
      emit('update:modelValue', {
        selected: selected.value,
        typeFilter: typeFilter.value,
        displayName: displayName.value,
        displayTextSize: displayTextSize.value,
        valueTextSize: valueTextSize.value,
        displayColor: displayColorAuto.value ? 'auto' : displayColor.value,
        valueColor: valueColorAuto.value ? 'auto' : valueColor.value,
        order: order.value,
        location: location.value,
        layout: layout.value,
        corner: corner.value,
        box: box.value,
        sticky: sticky.value,
        boxColor: boxColorAuto.value ? 'auto' : boxColor.value,
        boxThickness: boxThickness.value,
        boxBackground: boxBackground.value ? boxBackground.value : undefined,
        boxOpacity: boxOpacity.value ? boxOpacity.value : undefined,
        displayWidth: {
          type: displayWidthType.value,
          val: displayWidthVal.value,
        },
        displayHeight: {
          type: displayHeightType.value,
          val: displayHeightVal.value,
        },
      });
    });
    const setEditingColor = (key: string, state: boolean) => {
      if (!state) { // skip if auto is set
        return;
      }
      currentEditColorType.value = key;
      if (currentEditColorType.value === 'display') {
        currentEditColor.value = computedDisplayColor.value;
      }
      if (currentEditColorType.value === 'value') {
        currentEditColor.value = computedValueColor.value;
      }
      if (currentEditColorType.value === 'box') {
        currentEditColor.value = computedBoxColor.value;
      }
      if (currentEditColorType.value === 'boxBackground') {
        currentEditColor.value = boxBackground.value ? boxBackground.value : 'white';
      }
      editingColor.value = true;
    };
    const saveEditingColor = () => {
      if (currentEditColorType.value === 'display') {
        displayColor.value = currentEditColor.value;
      }
      if (currentEditColorType.value === 'value') {
        valueColor.value = currentEditColor.value;
      }
      if (currentEditColorType.value === 'box') {
        boxColor.value = currentEditColor.value;
      }
      if (currentEditColorType.value === 'boxBackground') {
        boxBackground.value = currentEditColor.value;
      }

      editingColor.value = false;
    };

    watch(boxBackgroundSwitch, () => {
      if (boxBackgroundSwitch.value && boxBackground.value === undefined) {
        boxBackground.value = 'white';
        boxOpacity.value = 0;
      } else if (!boxBackgroundSwitch.value && boxBackground.value) {
        boxBackground.value = undefined;
        boxOpacity.value = undefined;
      }
    });
    return {
      displayName,
      displayTextSize,
      sticky,
      displayColor,
      valueTextSize,
      valueColor,
      order,
      location,
      layout,
      corner,
      box,
      boxColor,
      boxThickness,
      boxOpacity,
      boxBackground,
      displayWidthType,
      displayWidthVal,
      displayHeightType,
      displayHeightVal,
      // Options
      locationOptions,
      layoutOptions,
      cornerOptions,
      displayDimOptions,
      displayColorAuto,
      valueColorAuto,
      boxColorAuto,
      // computed
      computedDisplayColor,
      computedValueColor,
      computedBoxColor,
      // color Editing
      boxBackgroundSwitch,
      editingColor,
      currentEditColor,
      currentEditColorType,
      setEditingColor,
      saveEditingColor,
      // type filter
      selected,
      typeStylingRef,
      typeFilter,
      types,
      deleteChip,
    };
  },
});
</script>
<template>
  <div
    data-testid="attribute-rendering"
    class="attribute-rendering"
  >
    <v-expansion-panels class="py-2">
      <v-expansion-panel>
        <v-expansion-panel-title>
          <h3 class="d-inline-flex align-center">
            Main Settings
            <v-tooltip
              open-delay="100"
              location="bottom"
            >
              <template #activator="{ props }">
                <v-icon
                  v-bind="props"
                  class="ml-1"
                >
                  mdi-information
                </v-icon>
              </template>
              <span>
                <ul>
                  <li><b>Selected Track</b> : Only display attributes when a track is selected</li>
                  <li><b>Filter Types</b> : Only display attributes on the filtered types</li>
                  <li><b>Order</b> : Order top to bottom for attributes where 0 is higher</li>
                </ul>
              </span>
            </v-tooltip>
          </h3>
        </v-expansion-panel-title>
        <v-expansion-panel-text>
          <v-row class="attribute-border">
            <v-switch
              v-model="selected"
              label="Selected Track"
              hint="Only display on selected Track"
              persistent-hint
              class="mx-2"
            />
            <v-select
              v-model="typeFilter"
              :items="types"
              multiple
              clearable
              closable-chips
              chips
              label="Filter Types"
              class="mx-2"
              style="max-width:250px"
            >
              <template #chip="{ item }">
                <v-chip
                  closable
                  :color="typeStylingRef.color(item)"
                  variant="flat"
                  :style="{ color: 'gray' }"
                  @click:close="deleteChip(item)"
                >
                  {{ item }}
                </v-chip>
              </template>
            </v-select>
            <v-text-field
              v-model.number="order"
              type="number"
              label="Order"
              step="1"
              hint="Top to bottom, lower is higher"
              persistent-hint
              class="mx-2"
            />
          </v-row>
          <v-row class="attribute-border">
            <v-checkbox v-model="sticky" class="mx-2" label="sticky" hint="Persist Values when undefined" persistent-hint />
          </v-row>
        </v-expansion-panel-text>
      </v-expansion-panel>
      <v-expansion-panel>
        <v-expansion-panel-title>
          <h3 class="d-inline-flex align-center">
            Layout
            <v-tooltip
              open-delay="100"
              location="bottom"
            >
              <template #activator="{ props }">
                <v-icon
                  v-bind="props"
                  class="ml-1"
                >
                  mdi-information
                </v-icon>
              </template>
              <span>
                <ul>
                  <li><b>Location</b> : Display attributes inside or outside of the track box</li>
                  <li><b>Layout</b> : Vertically stacked attributes or horizontal like confidence pairs</li>
                  <li><b>Corner</b> : Which corner to place the list of attributes in</li>
                </ul>
              </span>
            </v-tooltip>
          </h3>
        </v-expansion-panel-title>
        <v-expansion-panel-text>
          <v-row class="attribute-border">
            <v-select
              v-model="location"
              :items="locationOptions"
              label="Location"
              class="mx-2"
              style="max-width:140px"
            />
            <v-select
              v-model="layout"
              :items="layoutOptions"
              label="Layout"
              class="mx-2"
              style="max-width:140px"
            />
            <v-select
              v-model="corner"
              :items="cornerOptions"
              label="Corner"
              class="mx-2"
              style="max-width:140px"
            />
          </v-row>
        </v-expansion-panel-text>
      </v-expansion-panel>

      <v-expansion-panel>
        <v-expansion-panel-title>
          <h3 class="d-inline-flex align-center">
            Display Name
            <v-tooltip
              open-delay="100"
              location="bottom"
            >
              <template #activator="{ props }">
                <v-icon
                  v-bind="props"
                  class="ml-1"
                >
                  mdi-information
                </v-icon>
              </template>
              <span>
                <ul>
                  <li><b>Display Name</b> : Label that is displayed for attribute, auto-populates to the attribute name</li>
                  <li><b>Display Text Size</b> : Pixel font size for the attribute display name (-1 is auto)</li>
                  <li><b>Color</b> : Color of the text, auto will use attribute color</li>
                </ul>
              </span>
            </v-tooltip>
          </h3>
        </v-expansion-panel-title>
        <v-expansion-panel-text>
          <v-row class="attribute-border">
            <v-text-field
              v-model="displayName"
              label="Display Name"
              class="mx-2"
            />
            <v-text-field
              v-model.number="displayTextSize"
              type="number"
              step="1"
              label="Display Text Size"
              class="mx-2"
            />
            <v-switch
              v-model="displayColorAuto"
              label="Auto Color"
              class="mx-2"
            />
            <div
              class="color-box mx-2"
              :class="{ 'edit-color-box': !displayColorAuto }"
              :style="{
                backgroundColor: computedDisplayColor,
              }"
              @click="setEditingColor('display', !displayColorAuto)"
            />
          </v-row>
        </v-expansion-panel-text>
      </v-expansion-panel>
      <v-expansion-panel>
        <v-expansion-panel-title>
          <h3 class="d-inline-flex align-center">
            Value
            <v-tooltip
              open-delay="100"
              location="bottom"
            >
              <template #activator="{ props }">
                <v-icon
                  v-bind="props"
                  class="ml-1"
                >
                  mdi-information
                </v-icon>
              </template>
              <span>
                <ul>
                  <li><b>Value Text Size</b> : Pixel font size for the attribute display name (-1 is auto)</li>
                  <li><b>Color</b> : Color of the text, auto will use attribute color</li>
                </ul>
              </span>
            </v-tooltip>
          </h3>
        </v-expansion-panel-title>
        <v-expansion-panel-text>
          <v-row class="attribute-border">
            <v-text-field
              v-model.number="valueTextSize"
              type="number"
              step="1"
              label="Value Text Size"
              class="mx-2"
            />
            <v-switch
              v-model="valueColorAuto"
              label="Auto Color"
              class="mx-2"
            />
            <div
              class="color-box mx-2"
              :class="{ 'edit-color-box': !valueColorAuto }"
              :style="{
                backgroundColor: computedValueColor,
              }"
              @click="setEditingColor('value', !valueColorAuto)"
            />
          </v-row>
        </v-expansion-panel-text>
      </v-expansion-panel>
      <v-expansion-panel v-if="layout === 'vertical'">
        <v-expansion-panel-title>
          <h3 class="d-inline-flex align-center">
            Dimensions
            <v-tooltip
              open-delay="100"
              location="bottom"
            >
              <template #activator="{ props }">
                <v-icon
                  v-bind="props"
                  class="ml-1"
                >
                  mdi-information
                </v-icon>
              </template>
              <span>
                <p>This specifies the dimensions of the area surrounding the attribute area</p>
                <ul>
                  <li><b>Type %</b> : Uses a the track width/length to caclulate a percentage using the value to size the area for the attribute</li>
                  <li><b>Type px</b> : A default pixel value for the width/height of the track, it is suggested to use a pixel value if you have varying widths of tracks</li>
                  <li><b>Type auto</b>: For Height values only it will auto use the space to evenly distribute attributes along the height of the track</li>
                </ul>
              </span>
            </v-tooltip>
          </h3>
        </v-expansion-panel-title>
        <v-expansion-panel-text>
          <v-row class="attribute-border">
            <v-row density="compact">
              <v-select
                v-model="displayWidthType"
                :items="['%', 'px']"
                label="Width Type"
                class="mx-2"
              />
              <v-text-field
                v-model.number="displayWidthVal"
                label="Value"
                type="number"
                step="1"
                class="mx-2"
              />
            </v-row>
            <v-row density="compact">
              <v-select
                v-model="displayHeightType"
                :items="displayDimOptions"
                label="Height Type"
                class="mx-2"
              />
              <v-text-field
                v-model.number="displayHeightVal"
                label="Value"
                type="number"
                step="1"
                class="mx-2"
              />
            </v-row>
          </v-row>
        </v-expansion-panel-text>
      </v-expansion-panel>
      <v-expansion-panel v-if="layout === 'vertical'">
        <v-expansion-panel-title>
          <h3 class="d-inline-flex align-center">
            Box
            <v-tooltip
              open-delay="100"
              location="bottom"
            >
              <template #activator="{ props }">
                <v-icon
                  v-bind="props"
                  class="ml-1"
                >
                  mdi-information
                </v-icon>
              </template>
              <span>
                <p>Drawing a box around the area for the attribute</p>
              </span>
            </v-tooltip>
          </h3>
        </v-expansion-panel-title>
        <v-expansion-panel-text>
          <v-row class="attribute-border">
            <v-row density="compact">
              <v-switch
                v-model="box"
                label="Draw Box"
                class="mx-2"
              />
              <v-text-field
                v-if="box"
                v-model.number="boxThickness"
                label="Thickness"
                type="number"
                step="1"
                class="mx-2"
                style="max-width:100px;"
              />
              <v-switch
                v-if="box"
                v-model="boxColorAuto"
                label="Auto Color"
                class="mx-2"
              />
              <div
                v-if="box"
                class="color-box mx-2"
                :class="{ 'edit-color-box': !boxColorAuto }"
                :style="{
                  backgroundColor: computedBoxColor,
                }"
                @click="setEditingColor('box', !boxColorAuto)"
              />
            </v-row>
            <v-row
              v-if="box"
              density="compact"
            >
              <v-switch
                v-model="boxBackgroundSwitch"
                label="Box Background"
                class="mx-2"
              />
              <div
                v-if="boxBackgroundSwitch"
                class="color-box mx-2 edit-color-box"
                :style="{
                  backgroundColor: boxBackground,
                }"
                @click="setEditingColor('boxBackground', true)"
              />
              <v-slider
                v-if="boxBackgroundSwitch"
                v-model.number="boxOpacity"
                :label="`Opacity (${boxOpacity})`"
                min="0"
                max="1"
                step="0.01"
                class="mx-2"
              />
            </v-row>
          </v-row>
        </v-expansion-panel-text>
      </v-expansion-panel>
    </v-expansion-panels>
    <v-dialog
      v-model="editingColor"
      max-width="300"
    >
      <v-card data-testid="dialog-attribute-rendering-color">
        <v-card-title>
          Edit color
        </v-card-title>
        <v-card-text>
          <v-color-picker
            v-model="currentEditColor"
            hide-inputs
          />
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn
            variant="text"
            @click="editingColor = false"
          >
            Cancel
          </v-btn>
          <v-btn
            color="primary"
            @click="saveEditingColor"
          >
            Save
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </div>
</template>

<style lang="scss">
.attribute-rendering {
  .color-box {
    display: inline-block;
    margin-left: 20px;
    min-width: 50px;
    max-width: 50px;
    min-height: 50px;
    max-height: 50px;
  }
  .edit-color-box {
    &:hover {
      cursor: pointer;
      border: 2px solid white
    }
  }
  // Not `.border`: v4's `border` utility class is !important and wins over it.
  // Underlined fields draw their floating label above the input, so the box needs
  // room at the top to keep the label inside.
  .attribute-border {
    border: 2px solid gray;
    margin: 0 0 8px;
    padding: 16px 4px 8px;
    align-items: center;
    row-gap: 12px;

    > .v-input {
      min-width: 0;
    }

    > .v-switch,
    > .v-checkbox {
      flex: 0 0 auto;
    }

    > .v-row {
      margin: 0;
      align-items: center;

      > .v-input {
        min-width: 0;
      }
    }
  }
}
</style>
