<script lang="ts">
import {
  computed, defineComponent, PropType, Ref, ref, watch,
} from 'vue';
import {
  Attribute, AttributeCustomUI, AttributeShortcut, MetadataLinkOptions, NumericAttributeEditorOptions, StringAttributeEditorOptions,
} from 'vue-media-annotator/use/AttributeTypes';
import {
  buildCustomUIPayload,
  resolvedCustomUIToEditorValue,
  resolveAttributeCustomUI,
  stripLegacyDisplayValueFromShortcuts,
} from 'vue-media-annotator/use/attributeCustomUI';
import { usePrompt } from 'dive-common/vue-utilities/prompt-service';
import { useTrackStyleManager } from 'vue-media-annotator/provides';
import AttributeShortcuts from './AttributeShortcuts.vue';
import AttributeRendering from './AttributeRendering.vue';
import AttributeCustomUIEditor from './AttributeCustomUI.vue';
import AttributeValueColors from './AttributeValueColors.vue';
import AttributeNumberValueColors from './AttributeNumberColors.vue';
import AttributeMetadataLink from './AttributeMetadataLink.vue';

export default defineComponent({
  name: 'AttributeSettings',
  components: {
    AttributeShortcuts,
    AttributeRendering,
    AttributeCustomUIEditor,
    AttributeValueColors,
    AttributeNumberValueColors,
    AttributeMetadataLink,
  },
  props: {
    selectedAttribute: {
      type: Object as PropType<Attribute>,
      required: true,
    },
    /** Full attribute list (for metadata-link key picker). */
    allAttributes: {
      type: Array as PropType<Attribute[]>,
      default: () => [],
    },
    error: {
      type: String,
      default: '',
    },
  },
  setup(props, { emit }) {
    const { prompt } = usePrompt();
    const trackStyleManager = useTrackStyleManager();
    const name: Ref<string> = ref(props.selectedAttribute.name);
    const displayText: Ref<string> = ref(props.selectedAttribute.displayText || '');
    const description: Ref<string> = ref(props.selectedAttribute.description || '');
    const belongs: Ref<Attribute['belongs']> = ref(props.selectedAttribute.belongs);
    const datatype: Ref<Attribute['datatype']> = ref(props.selectedAttribute.datatype);
    const attributeColors:
      Ref<Record<string, string> | undefined> = ref(props.selectedAttribute.valueColors);
    let valueOrder: Record<string, number> | undefined;
    const colorKey = ref(props.selectedAttribute.colorKey || false);
    const staticColor = ref(props.selectedAttribute.staticColor || false);
    const noneColor = ref(props.selectedAttribute.noneColor ?? false);
    const colorKeySettings = ref(props.selectedAttribute.colorKeySettings || undefined);
    const user: Ref<boolean | undefined> = ref(props.selectedAttribute.user);
    const color: Ref<string | undefined> = ref(props.selectedAttribute.color);
    const tempColor = ref(trackStyleManager.typeStyling.value.color(name.value));
    const areSettingsValid = ref(false);
    const currentTab = ref('Main');
    const editor: Ref<
      undefined | StringAttributeEditorOptions | NumericAttributeEditorOptions
    > = ref(props.selectedAttribute.editor);
    const normalizeMetadataNumberConditions = (
      nc: MetadataLinkOptions['numberConditions'],
    ): MetadataLinkOptions['numberConditions'] => {
      if (!nc) return undefined;
      return { mode: nc.mode, threshold: nc.threshold };
    };

    const metadataLinkFromAttribute = (attr: Attribute): MetadataLinkOptions => {
      const m = attr.metadataLink;
      return {
        key: m?.key || '',
        updateValue: m?.updateValue || false,
        useConditionals: m?.useConditionals,
        numberConditions: normalizeMetadataNumberConditions(m?.numberConditions),
        stringConditions: m?.stringConditions ? { ...m.stringConditions } : undefined,
        useDynamicKeyFromAttribute: m?.useDynamicKeyFromAttribute,
        dynamicKeyAttributeKey: m?.dynamicKeyAttributeKey,
      };
    };

    const metadataLink: Ref<MetadataLinkOptions> = ref(
      metadataLinkFromAttribute(props.selectedAttribute),
    );

    const customUIFromAttribute = (attr: Pick<Attribute, 'belongs' | 'customUI' | 'shortcuts'>): AttributeCustomUI => (
      resolvedCustomUIToEditorValue(resolveAttributeCustomUI(attr))
    );

    const customUI: Ref<AttributeCustomUI> = ref(
      customUIFromAttribute(props.selectedAttribute),
    );

    watch(
      () => props.selectedAttribute.key,
      () => {
        metadataLink.value = metadataLinkFromAttribute(props.selectedAttribute);
        customUI.value = customUIFromAttribute(props.selectedAttribute);
      },
    );
    let values: string[] = props.selectedAttribute.values ? props.selectedAttribute.values : [];
    let addNew = !props.selectedAttribute.key.length;
    const shortcuts: Ref<AttributeShortcut[]> = ref(props.selectedAttribute.shortcuts || []);
    const form: Ref<HTMLFormElement | null> = ref(null);
    const colorEditor = ref(false);
    const textValues = computed({
      get: () => {
        if (values) {
          return values.join('\n');
        }
        return '';
      },
      set: (newval) => {
        values = newval.split('\n');
      },

    });
    const lockedValues = ref(!!props.selectedAttribute.lockedValues);
    const attributeRendering = ref(!!props.selectedAttribute.render);
    const renderingVals = ref(props.selectedAttribute.render);

    function setDefaultValue() {
      name.value = '';
      description.value = '';
      displayText.value = '';
      belongs.value = 'track';
      datatype.value = 'number';
      values = [];
      metadataLink.value = {
        key: '', updateValue: false, useDynamicKeyFromAttribute: false, dynamicKeyAttributeKey: undefined,
      };
      customUI.value = customUIFromAttribute({ belongs: 'track', shortcuts: [] });
    }
    function add() {
      setDefaultValue();
      addNew = true;
      if (form.value) {
        form.value.resetValidation();
      }
    }

    async function submit(close = true) {
      if (form.value) {
        const { valid } = await form.value.validate();
        if (!valid) {
          return;
        }
      }

      const data: Attribute = {
        name: name.value,
        description: description.value || undefined,
        displayText: displayText.value || undefined,
        belongs: belongs.value,
        datatype: datatype.value,
        values: datatype.value === 'text' && values ? values : [],
        valueColors: attributeColors.value,
        key: `${belongs.value}_${name.value}`,
        editor: editor.value,
        color: color.value ? color.value : tempColor.value,
        shortcuts: stripLegacyDisplayValueFromShortcuts(shortcuts.value),
        user: user.value ? true : undefined,
        render: renderingVals.value,
        lockedValues: lockedValues.value,
      };
      const customUIPayload = buildCustomUIPayload(customUI.value);
      data.customUI = customUIPayload;
      if (valueOrder) {
        data.valueOrder = valueOrder;
      }
      if (colorKey.value) {
        data.colorKey = true;
      }
      if (staticColor.value) {
        data.staticColor = true;
      }
      data.noneColor = noneColor.value;
      if (colorKeySettings.value) {
        data.colorKeySettings = colorKeySettings.value;
      }
      const useDyn = !!metadataLink.value.useDynamicKeyFromAttribute
        && !!metadataLink.value.dynamicKeyAttributeKey?.trim();
      const metadataLinkValue: MetadataLinkOptions = {
        key: useDyn ? '' : metadataLink.value.key.trim(),
        updateValue: metadataLink.value.updateValue,
        useConditionals: metadataLink.value.useConditionals,
        numberConditions: normalizeMetadataNumberConditions(
          metadataLink.value.numberConditions,
        ),
        stringConditions: metadataLink.value.stringConditions
          ? { ...metadataLink.value.stringConditions }
          : undefined,
      };
      if (useDyn) {
        metadataLinkValue.useDynamicKeyFromAttribute = true;
        metadataLinkValue.dynamicKeyAttributeKey = metadataLink.value.dynamicKeyAttributeKey!.trim();
      }
      if (metadataLinkValue.key.length || metadataLinkValue.updateValue || useDyn) {
        data.metadataLink = metadataLinkValue;
      }
      if (addNew) {
        emit('save', { data, close });
        addNew = false;
      } else {
        emit('save', { data, oldAttribute: props.selectedAttribute, close });
      }
      valueOrder = undefined;
    }

    async function deleteAttribute() {
      const result = await prompt({
        title: 'Confirm',
        text: 'Do you want to delete this attribute?',
        confirm: true,
      });
      if (!result) {
        return;
      }
      emit('delete', props.selectedAttribute);
    }
    const typeChange = (type: 'number' | 'text' | 'boolean') => {
      if (type === 'number') {
        editor.value = {
          type: 'combo',
        };
      } else if (type === 'text') {
        editor.value = {
          type: 'freeform',
        };
      }
      datatype.value = type;
    };
    /** The editor options when the attribute is a slider with a range. */
    const sliderEditor = computed(() => {
      const options = editor.value;
      return options?.type === 'slider' && options.range
        ? options as NumericAttributeEditorOptions & { range: number[] } : null;
    });
    const numericChange = (type: NumericAttributeEditorOptions['type'] | StringAttributeEditorOptions['type'] | null) => {
      if (type === 'combo') {
        editor.value = {
          type: 'combo',
        };
      } else if (type === 'slider') {
        editor.value = {
          type: 'slider',
          range: [0, 1],
          steps: 0.1,
        };
      }
    };

    watch(name, () => {
      if (!color.value) {
        tempColor.value = trackStyleManager.typeStyling.value.color(name.value);
      }
    });

    const launchColorEditor = () => {
      if (!color.value) {
        color.value = tempColor.value;
      }
      colorEditor.value = true;
    };

    watch(renderingVals, () => {
      submit(false);
    });

    watch(attributeRendering, () => {
      if (renderingVals.value === undefined) {
        renderingVals.value = {
          typeFilter: ['all'],
          displayName: props.selectedAttribute.name,
          displayColor: 'auto',
          displayTextSize: 32,
          valueColor: 'auto',
          valueTextSize: 32,
          order: 0,
          location: 'outside',
          layout: 'vertical',
          box: false,
          boxColor: 'auto',
          boxThickness: 1,
          displayWidth: {
            type: '%',
            val: 10,
          },
          displayHeight: {
            type: 'auto',
            val: 10,
          },
        };
      }
      if (!attributeRendering.value) {
        renderingVals.value = undefined;
      }
    });

    const saveAttributeValueColors = (data:
       {
        colorValues: Record<string, string>;
        colorKey?: boolean;
        staticColor?: boolean;
        noneColor?: false | string;
        valueOrder?: Record<string, number>;
        colorKeySettings?: Attribute['colorKeySettings'];
      }) => {
      attributeColors.value = data.colorValues;
      colorKey.value = !!data.colorKey;
      staticColor.value = !!data.staticColor;
      noneColor.value = data.noneColor ?? false;
      colorKeySettings.value = data.colorKeySettings;
      if (data.valueOrder) {
        valueOrder = data.valueOrder;
      }
      if (valueOrder && Object.entries(valueOrder).length === 0) {
        valueOrder = undefined;
      }
    };
    return {
      name,
      description,
      displayText,
      belongs,
      color,
      colorEditor,
      datatype,
      values,
      addNew,
      editor,
      areSettingsValid,
      tempColor,
      attributeRendering,
      renderingVals,
      currentTab,
      attributeColors,
      lockedValues,
      //computed
      textValues,
      shortcuts,
      user,
      //functions
      add,
      submit,
      deleteAttribute,
      typeChange,
      numericChange,
      sliderEditor,
      launchColorEditor,
      saveAttributeValueColors,
      metadataLink,
      customUI,
    };
  },
});
</script>

<template>
  <v-card
    data-testid="dialog-attribute-editor"
    class="attribute-settings"
  >
    <v-card-title class="pb-0">
      Attributes
      <v-card-text>
        <v-card-title class="text-title-large">
          <v-tabs v-model="currentTab">
            <v-tab value="Main"> Main </v-tab>
            <v-tab value="Shortcuts"> Shortcuts </v-tab>
            <v-tab value="Custom UI"> Custom UI </v-tab>
            <v-tab value="Rendering"> Rendering </v-tab>
            <v-tab
              v-if="datatype === 'text' || datatype === 'number'"
              value="Value Colors"
            >
              Value Colors
            </v-tab>
            <v-tab value="MetadataLink"> MetadataLink </v-tab>
          </v-tabs>
        </v-card-title>

        <v-tabs-window v-model="currentTab">
          <v-tabs-window-item value="Main">
            <v-alert
              v-if="error || !addNew"
              :type="error ? 'error' : 'info'"
            >
              <div style="word-break: break-word;">
                {{
                  error ? error
                  : 'Changes to Attribute Datatypes or Names do not effect \
               currently set attributes on tracks.'
                }}
              </div>
            </v-alert>
            <v-form
              ref="form"
              v-model="areSettingsValid"
            >
              <v-text-field
                v-model="name"
                label="Name"
                :rules="[v => !!v || 'Name is required', v => !v.includes(' ')
                  || 'No spaces', v => v !== 'userAttributes' || 'Reserved Name']"
                required
              />
              <v-text-field
                v-model="displayText"
                label="Display Text"
              />
              <v-text-field
                v-model="description"
                label="Description"
              />
              <v-select
                :model-value="datatype"
                :items="[
                  { text: 'Boolean', value: 'boolean' },
                  { text: 'Number', value: 'number' },
                  { text: 'Text', value: 'text' },
                ]"
                item-title="text"
                item-value="value"
                label="Datatype"
                @update:model-value="typeChange"
              />
              <div v-if="datatype === 'number'">
                <v-radio-group
                  :model-value="(editor && editor.type) || 'combo'"
                  inline
                  label="Display Type:"
                  @update:model-value="numericChange"
                >
                  <v-radio
                    label="Input Box"
                    value="combo"
                  />
                  <v-radio
                    label="Slider"
                    value="slider"
                  />
                </v-radio-group>
              </div>
              <v-row density="compact">
                <v-checkbox
                  v-model="user"
                  label="User Attribute"
                  hint="Attribute data is saved per user instead of globally."
                  persistent-hint
                  class="py-2 mx-2"
                />
                <v-spacer />
                <v-checkbox
                  v-if="textValues.length && datatype === 'text'"
                  v-model="lockedValues"
                  label="Lock Values"
                  hint="Lock Values to only predefined Values"
                  persistent-hint
                  class="py-2 mx-2"
                />
              </v-row>
              <div v-if="datatype === 'number' && sliderEditor">
                <v-row class="pt-2">
                  <v-text-field
                    v-model.number="sliderEditor.range[0]"
                    density="compact"
                    variant="outlined"
                    :step="sliderEditor.range[0] > 1 ? 1 : 0.01"
                    type="number"
                    label="Min"
                    :rules="[
                      v => !isNaN(parseFloat(v)) || 'Number is required',
                      v => v < sliderEditor!.range[1] || 'Min needs to be smaller than the Max']"
                    :max="sliderEditor.range[1]"
                    hint="Min limit for slider"
                    persistent-hint
                  />
                  <v-text-field
                    v-model.number="sliderEditor.range[1]"
                    density="compact"
                    variant="outlined"
                    :step="sliderEditor.range[1] > 1 ? 1 : 0.01"
                    type="number"
                    label="Max"
                    :rules="[
                      v => !isNaN(parseFloat(v)) || 'Number is required',
                      v => v > sliderEditor!.range[0] || 'Max needs to be larger than the Min']"
                    :min="sliderEditor.range[0]"
                    hint="Max limit for slider"
                    persistent-hint
                  />
                </v-row>
                <v-row class="pt-2">
                  <v-text-field
                    v-model.number="sliderEditor.steps"
                    density="compact"
                    variant="outlined"
                    :step="(sliderEditor.steps || 0) > 1 ? 1 : 0.01"
                    type="number"
                    :rules="[
                      v => !isNaN(parseFloat(v)) || 'Number is required',
                      v => v < (sliderEditor!.range[1] - sliderEditor!.range[0])
                        || 'Steps should be smaller than the range']"
                    label="Slider Step Interval"
                    min="0"
                    hint="Each movement will move X amount"
                    persistent-hint
                  />
                </v-row>
              </div>
              <v-textarea
                v-if="datatype === 'text'"
                v-model="textValues"
                label="Predefined values"
                hint="Line separated values"
                variant="outlined"
                auto-grow
                row-height="30"
              />
            </v-form>
            <v-row
              v-if="!colorEditor"
              class="align-center justify-start"
            >
              <v-col
                cols="2"
                class="align-self-center"
              >
                <h2>
                  Color:
                </h2>
              </v-col>
              <v-col class="align-self-center">
                <div
                  v-if="!color"
                  class="edit-color-box"
                  :style="{
                    backgroundColor: tempColor,
                  }"
                  @click="launchColorEditor"
                /><div
                  v-else
                  class="edit-color-box"
                  :style="{
                    backgroundColor: color,
                  }"
                  @click="launchColorEditor"
                />
              </v-col>
              <v-spacer />
            </v-row>
            <v-row v-if="colorEditor">
              <v-spacer />
              <v-col>
                <v-color-picker
                  v-model="color"
                  hide-inputs
                />
              </v-col>
              <v-spacer />
            </v-row>
          </v-tabs-window-item>
          <v-tabs-window-item value="Shortcuts">
            <attribute-shortcuts
              v-model="shortcuts"
              :value-type="datatype"
              :attribute-name="displayText || name"
              :attribute-color="color || tempColor"
            />
          </v-tabs-window-item>
          <v-tabs-window-item value="Custom UI">
            <AttributeCustomUIEditor v-model="customUI" :attribute="selectedAttribute" />
          </v-tabs-window-item>
          <v-tabs-window-item value="Rendering">
            <v-switch
              v-model="attributeRendering"
              label="Rendering"
            />
            <attribute-rendering
              v-if="attributeRendering && renderingVals !== undefined"
              v-model="renderingVals"
              :attribute="selectedAttribute"
            />
          </v-tabs-window-item>
          <v-tabs-window-item
            v-if="datatype === 'text'"
            value="Value Colors"
          >
            <attribute-value-colors
              :attribute="selectedAttribute"
              @save="saveAttributeValueColors($event)"
            />
          </v-tabs-window-item>
          <v-tabs-window-item
            v-else-if="datatype === 'number'"
            value="Value Colors"
          >
            <attribute-number-value-colors
              :attribute="selectedAttribute"
              @save="saveAttributeValueColors($event)"
            />
          </v-tabs-window-item>
          <v-tabs-window-item value="MetadataLink">
            <attribute-metadata-link
              v-model="metadataLink"
              :belongs="belongs"
              :datatype="datatype"
              :all-attributes="allAttributes"
              :current-attribute-key="selectedAttribute.key"
            />
          </v-tabs-window-item>
        </v-tabs-window>

        <v-card-actions>
          <v-row>
            <v-tooltip
              open-delay="100"
              location="bottom"
            >
              <template #activator="{ props }">
                <div v-bind="props">
                  <v-btn
                    class="hover-show-child"
                    color="error"
                    :disabled="!selectedAttribute.key.length"
                    @click.prevent="deleteAttribute"
                  >
                    Delete
                  </v-btn>
                </div>
              </template>
              <span
                class="ma-0 pa-1"
              >
                Deletion of Attribute
              </span>
            </v-tooltip>
            <v-spacer />
            <v-btn
              variant="text"
              class="mr-2"
              @click="$emit('close')"
            >
              Cancel
            </v-btn>
            <v-btn
              color="primary"
              :disabled="!areSettingsValid || (!name || name.includes(' '))"
              @click.prevent="submit"
            >
              Save
            </v-btn>
          </v-row>
        </v-card-actions>
      </v-card-text>
    </v-card-title>
  </v-card>
</template>

<style lang="scss">
.attribute-settings {
  .v-textarea textarea {
    line-height: 24px;
  }
}
.edit-color-box {
  display: inline-block;
  margin-left: 20px;
  min-width: 50px;
  max-width: 50px;
  min-height: 50px;
  max-height: 50px;
  &:hover {
    cursor: pointer;
    border: 2px solid white
  }
}

</style>
