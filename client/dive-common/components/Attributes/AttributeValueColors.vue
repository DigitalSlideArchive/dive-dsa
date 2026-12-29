<!-- eslint-disable max-len -->
<script lang="ts">
import {
  defineComponent, ref, PropType, Ref, watch, computed,
} from 'vue';
import { useUser } from 'platform/web-girder/store/useUser';
import { deleteRecordKey } from 'dive-common/utils/recordRef';
import { StringKeyObject } from 'vue-media-annotator/BaseAnnotation';
import { useCameraStore, useTrackFilters, useTrackStyleManager } from 'vue-media-annotator/provides';
import { Attribute } from 'vue-media-annotator/use/AttributeTypes';

import { isHexColorCode } from 'vue-media-annotator/utils';

export default defineComponent({
  name: 'AttributeValueColors',
  props: {
    attribute: {
      type: Object as PropType<Attribute>,
      required: true,
    },

  },
  setup(props, { emit }) {
    const typeStylingRef = useTrackStyleManager().typeStyling;
    const trackFilterControls = useTrackFilters();
    const types = computed(() => ['all', ...trackFilterControls.allTypes.value]);

    const cameraStore = useCameraStore();
    const { user: currentUser } = useUser();
    const user = (currentUser.value?.login || '') as string;

    const predeterminedValues = ref(props.attribute.values || []);

    const attributeColors = ref(props.attribute.valueColors || {});
    const attributeOrder = ref(props.attribute.valueOrder || {});
    const editingColor = ref(false);
    const currentEditColor = ref('white');
    const currentEditKey: Ref<null | string> = ref(null);

    const colorKey = ref(props.attribute.colorKey || false);
    const staticColor = ref(props.attribute.staticColor || false);
    const noneColor = ref(props.attribute.noneColor ?? false);
    const colorKeySettings = ref(props.attribute.colorKeySettings || undefined);
    const toggleKeySettings = ref(false);
    const editNoneColor = ref(false);

    const getActualValues = () => {
      // Need to go through all tracks with the attribute and get their values.
      const valueMap: Record<string, boolean> = {};
      cameraStore.camMap.value.forEach((camera) => {
        camera.trackStore.annotationMap.forEach((track) => {
          if (props.attribute.belongs === 'track') {
            if (!props.attribute.user && track.attributes[props.attribute.name]) {
              valueMap[track.attributes[props.attribute.name] as string] = true;
            } else if (props.attribute.user && track.attributes.userAttributes) {
              const userAttr = track.attributes.userAttributes[user] as StringKeyObject | undefined;
              if (userAttr && userAttr[props.attribute.name]) {
                valueMap[userAttr[props.attribute.name] as string] = true;
              }
            }
          } else if (props.attribute.belongs === 'detection') {
            track.features.forEach((feature) => {
              if (feature.attributes) {
                if (!props.attribute.user && feature.attributes[props.attribute.name]) {
                  valueMap[feature.attributes[props.attribute.name] as string] = true;
                } else if (props.attribute.user && feature.attributes.userAttributes) {
                  const userAttr = feature.attributes.userAttributes[user] as StringKeyObject | undefined;
                  if (userAttr && userAttr[props.attribute.name]) {
                    valueMap[userAttr[props.attribute.name] as string] = true;
                  }
                }
              }
            });
          }
        });
      });
      const existingValues = Object.keys(attributeColors.value);
      const finalValues = attributeColors.value;
      predeterminedValues.value.forEach((key) => {
        if (!existingValues.includes(key)) {
          finalValues[key] = typeStylingRef.value.color(key);
        }
      });
      const finalKeys = Object.keys(finalValues);
      Object.keys(valueMap).forEach((key) => {
        if (!finalKeys.includes(key)) {
          finalValues[key] = typeStylingRef.value.color(key);
        }
      });
      attributeColors.value = finalValues;
    };
    getActualValues();
    const setEditingColor = (key: string) => {
      editingColor.value = true;
      currentEditKey.value = key;
      currentEditColor.value = attributeColors.value[key];
    };

    const updateColors = () => {
      const data: { colorValues: Record<string, string>; colorKey?: boolean; staticColor?: boolean; valueOrder?: Record<string, number>; colorKeySettings?: Attribute['colorKeySettings'], noneColor?: false | string } = {
        colorValues: attributeColors.value,
        valueOrder: attributeOrder.value,
      };
      if (colorKey.value) {
        data.colorKey = true;
      }
      if (colorKeySettings.value) {
        data.colorKeySettings = colorKeySettings.value;
      }
      if (staticColor.value) {
        data.staticColor = true;
      }
      data.noneColor = noneColor.value;
      emit('save', data);
    };

    const saveEditingColor = () => {
      if (currentEditKey.value !== null) {
        attributeColors.value[currentEditKey.value] = currentEditColor.value;
        currentEditKey.value = null;
        currentEditColor.value = 'white';
        editingColor.value = false;
        updateColors();
      }
    };
    const saveColorHex = (key: string, hex: string) => {
      if (isHexColorCode(hex)) {
        attributeColors.value[key] = hex;
        updateColors();
      }
    };

    const setOrder = (key: string, order: number) => {
      if (order === -1) {
        deleteRecordKey(attributeColors, key);
        updateColors();
      } else {
        attributeOrder.value[key] = order;
        updateColors();
      }
    };

    const deleteValue = (key: string) => {
      deleteRecordKey(attributeColors, key);
      if (attributeOrder.value[key]) {
        deleteRecordKey(attributeOrder, key);
      }
      updateColors();
    };

    const setKeySettings = () => {
      toggleKeySettings.value = !toggleKeySettings.value;
      if (toggleKeySettings.value) {
        if (props.attribute.colorKeySettings === undefined) {
          colorKeySettings.value = {
            display: 'static',
            trackFilter: ['all'],
          };
        }
      } else {
        colorKeySettings.value = undefined;
      }
    };

    const deleteChip = (item: string) => {
      if (colorKeySettings.value) {
        const index = colorKeySettings.value.trackFilter.indexOf(item);
        if (index >= 0) {
          colorKeySettings.value.trackFilter.splice(index, 1);
        }
      }
    };

    watch(colorKey, () => updateColors());
    watch(staticColor, () => updateColors());
    watch(noneColor, () => updateColors());
    watch(colorKeySettings, () => updateColors(), { deep: true });

    const toggleEditNoneColor = () => {
      if (!noneColor.value) {
        noneColor.value = '#000000';
      } else {
        noneColor.value = false;
      }
    };

    return {
      attributeColors,
      editingColor,
      currentEditColor,
      attributeOrder,
      colorKey,
      toggleKeySettings,
      colorKeySettings,
      typeStylingRef,
      types,
      noneColor,
      editNoneColor,
      setEditingColor,
      saveEditingColor,
      getActualValues,
      saveColorHex,
      setOrder,
      deleteValue,
      setKeySettings,
      deleteChip,
      toggleEditNoneColor,
      staticColor,
    };
  },
});
</script>
<template>
  <div
    data-testid="attribute-value-colors"
    class="attribute-value-colors"
  >
    <h3> Attribute Value Colors</h3>
    <v-container class="attribute-colors">
      <v-row
        style="border: 2px solid white;"
        class="align-center justify-center"
      >
        <v-spacer />
        <v-col
          cols="3"
          class="column"
        >
          Attribute Value
        </v-col>
        <v-col
          cols="2"
          class="column"
        >
          Color
        </v-col>
        <v-col
          class="column"
        >
          Hex Value
        </v-col>
        <v-col
          class="column"
        >
          Order
        </v-col>
        <v-col
          cols="2"
          class="column"
        >
          Remove
        </v-col>
        <v-spacer />
      </v-row>
      <v-row
        v-for="(val, key, index) in attributeColors"
        :key="val"
        :data-testid="'attribute-value-color-row-' + index"
        style="border: 1px solid white;"
        class="align-center justify-center"
      >
        <v-spacer />
        <v-col
          cols="3"
          class="column"
        >
          <div class="value-text">
            {{ key }}:
          </div>
        </v-col>
        <v-col
          cols="2"
          class="column"
        >
          <div>
            <div
              class="color-box mx-2 mt-2 edit-color-box"
              :style="{
                backgroundColor: val,
              }"
              @click="setEditingColor(key)"
            />
          </div>
        </v-col>
        <v-col>
          <v-text-field
            :model-value="val"
            label="Hex Color"
            @update:model-value="saveColorHex(key, $event)"
          />
        </v-col>
        <v-col>
          <v-text-field
            type="number"
            :model-value="attributeOrder[key] !== undefined ? attributeOrder[key] : -1"
            :rules="[v => v >= -1 || 'Value must be greater than -1']"
            label="Order"
            @update:model-value="setOrder(key, Number($event))"
          />
        </v-col>
        <v-col cols="2">
          <v-icon
            color="error"
            @click="deleteValue(key)"
          >
            mdi-delete
          </v-icon>
        </v-col>

        <v-spacer />
      </v-row>
      <v-row density="compact">
        <v-checkbox
          v-model="colorKey"
          label="Color Key"
          hint="Render a key for the color values"
          persistent-hint
          density="compact"
        />
        <v-btn
          icon
          :color="toggleKeySettings ? 'primary' : ''"
          variant="text"
          @click="setKeySettings()"
        >
          <v-icon>
            mdi-cog
          </v-icon>
        </v-btn>
        <v-checkbox
          v-model="staticColor"
          label="Static Color"
          hint="All values are the Attribute Color"
          persistent-hint
          density="compact"
        />
        <v-checkbox
          :model-value="!!noneColor"
          label="None Color"
          hint="Set None Color"
          density="compact"
          @click="toggleEditNoneColor()"
        />
        <div
          v-if="noneColor"
          class="small-color-box mx-2 mt-2"
          :style="{
            backgroundColor: noneColor,
          }"
          @click="editNoneColor = true"
        />
      </v-row>
      <v-row
        v-if="toggleKeySettings && colorKeySettings"
        density="compact"
        class="align-center"
      >
        <v-radio-group
          v-model="colorKeySettings.display"
          class="pr-2"
        >
          <v-radio
            label="Static"
            value="static"
            hint="Always display key"
            persistent-hint
          />
          <v-radio
            value="selected"
            label="Selected"
            hint="Only show when track is selected"
            persistent-hint
          />
        </v-radio-group>
        <v-select
          v-model="colorKeySettings.trackFilter"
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
      </v-row>
    </v-container>
    <v-dialog
      v-model="editNoneColor"
      max-width="300"
    >
      <v-card
        v-if="noneColor"
        data-testid="dialog-attribute-value-none-color"
      >
        <v-card-title>
          Edit None color
        </v-card-title>
        <v-card-text>
          <v-color-picker
            v-model="noneColor"
            hide-inputs
          />
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn
            variant="text"
            @click="editNoneColor = false"
          >
            Close
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <v-dialog
      v-model="editingColor"
      max-width="300"
    >
      <v-card data-testid="dialog-attribute-value-color">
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
.attribute-value-colors {
  .column {
    height: 100%;
  }
  .value-text {
    font-size: 18px;
  }
  .attribute-colors {
    overflow-y:auto;
    max-height: 600px;
  }
  .color-box {
    display: inline-block;
    margin-left: 10px;
    min-width: 20px;
    max-width: 20px;
    min-height: 20px;
    max-height: 20px;
  }
  .small-color-box {
    display: inline-block;
    margin-left: 10px;
    min-width: 20px;
    max-width: 20px;
    min-height: 20px;
    max-height: 20px;
    &:hover {
      cursor: pointer;
      border: 2px solid white
    }

  }
  .edit-color-box {
    &:hover {
      cursor: pointer;
      border: 2px solid white
    }
  }
}
</style>
