<!-- eslint-disable max-len -->
<script lang="ts">
import {
  computed, defineComponent, ref,
  watch,
} from 'vue';
import { DIVEAction, DIVEActionShortcut, UIDIVEAction } from 'dive-common/use/useActions';
import { usePrompt } from 'dive-common/vue-utilities/prompt-service';
import { useUser } from 'platform/web-girder/store/useUser';
import {
  useAttributes, useCameraStore, useConfiguration, useHandler, useSelectedTrackId, useTime,
  useUINotifications,
} from 'vue-media-annotator/provides';
import useMetadataLinkUpdater from 'dive-common/use/useMetadataLinkUpdater';
import type { MetadataLinkUpdateContext } from 'dive-common/use/useMetadataLinkUpdater';

interface MouseTrapInterface {
  bind: string;
  // eslint-disable-next-line @typescript-eslint/ban-types
  handler: Function;
  disabled: boolean;
}

export default defineComponent({
  name: 'AttributeShortcutToggle',
  props: {
    hotkeysDisabled: {
      type: Boolean,
      required: true,
    },
  },
  setup(props) {
    const showShortcuts = ref(false);
    const configMan = useConfiguration();
    const { diveActionShortcuts } = useUINotifications();
    const { user } = useUser();
    const { inputValue } = usePrompt();
    const shortcutsOn = ref(true);
    const attributes = useAttributes();
    const { updateAttributeMetadataLink } = useMetadataLinkUpdater();
    const selectedTrackIdRef = useSelectedTrackId();
    const cameraStore = useCameraStore();
    const { frame: frameRef } = useTime();
    const getDiveActionShortcutString = (diveActionShortcut: UIDIVEAction) => {
      let bind: string = '';
      if (diveActionShortcut.shortcut) {
        bind = diveActionShortcut.shortcut.key.toLocaleLowerCase();
        if (diveActionShortcut.shortcut.modifiers) {
          bind = `${diveActionShortcut.shortcut.modifiers?.join('+')}+${bind}`;
        }
      }
      return bind;
    };

    const addUpdateAction = (diveAction: UIDIVEAction) => {
      const shortcuts = configMan.configuration.value?.shortcuts;
      if (shortcuts) {
        const index = shortcuts.findIndex((item) => {
          if (item.shortcut.key === diveAction.shortcut?.key) {
            const sortedModifiers = item.shortcut.modifiers?.sort().join('+');
            const sortedUIModifiers = diveAction.shortcut.modifiers?.sort().join('+');
            if (sortedModifiers === sortedUIModifiers) {
              return true;
            }
          }
          return false;
        });
        if (diveAction.shortcut) {
          const convertedToShortcut: DIVEActionShortcut = {
            shortcut: diveAction.shortcut,
            actions: diveAction.actions,
            description: diveAction.description,
          };
          configMan.updateShortcut(convertedToShortcut, index);
          const id = configMan.configuration.value?.general?.baseConfiguration;
          const config = configMan.configuration;
          if (id && config.value) {
            configMan.saveConfiguration(id, config.value);
          }
        }
      }
    };
    const actionShortcuts = computed(() => {
      const dataList: {
        shortcut: string;
        description: string;
        actions: DIVEAction[];
      }[] = [];
      if (configMan.configuration.value?.shortcuts) {
        configMan.configuration.value.shortcuts.forEach((item) => {
          let base = '';
          if (item.shortcut.modifiers && item.shortcut.modifiers.length > 0) {
            base = item.shortcut.modifiers.join('+');
            base = `${base}+`;
          }
          const displayKey = `${base}${item.shortcut.key}`;
          const description = item.description || '';
          dataList.push({ shortcut: displayKey, description, actions: item.actions });
        });
      }
      return dataList;
    });

    watch(diveActionShortcuts.value, () => {
      diveActionShortcuts.value.forEach((diveAction) => {
        if (diveAction.shortcut && diveAction.applyConfig) {
          addUpdateAction(diveAction);
        }
      });
    });

    const shortcutList = computed(() => {
      const dataList: {
        shortcut: string;
        type: string;
        value: string;
        dataType: 'number' | 'text' | 'boolean';
        description: string; belongs: 'track' | 'detection'; name: string;
        list?: string[];
        lockedValues?: boolean;
      }[] = [];
      attributes.value.forEach((attribute) => {
        if (attribute.shortcuts && attribute.shortcuts.length > 0) {
          attribute.shortcuts.forEach((shortcut) => {
            let base = '';
            if (shortcut.modifiers && shortcut.modifiers.length > 0) {
              base = shortcut.modifiers.join('+');
              base = `${base}+`;
            }
            const displayKey = `${base}${shortcut.key}`;
            dataList.push({
              shortcut: displayKey,
              type: shortcut.type,
              value: shortcut.value.toString(),
              description: shortcut.description || '',
              belongs: attribute.belongs,
              dataType: attribute.datatype,
              name: attribute.name,
              list: attribute.values,
              lockedValues: !!attribute.lockedValues,
            });
          });
        }
      });
      return dataList;
    });

    function getAttributeUser({ name, belongs }: { name: string; belongs: 'track' | 'detection' }) {
      const attribute = attributes.value.find((attr) => attr.name === name && attr.belongs === belongs);
      if (attribute?.user) {
        return user.value?.login || null;
      }
      return null;
    }

    function updateAttribute({ name, value, belongs }: { name: string; value: unknown; belongs: 'track' | 'detection' }) {
      const sourceAttribute = attributes.value.find((item) => item.name === name && item.belongs === belongs);
      if (selectedTrackIdRef.value !== null) {
        // Tracks across all cameras get the same attributes set if they are linked
        const tracks = cameraStore.getTrackAll(selectedTrackIdRef.value);
        const user = getAttributeUser({ name, belongs });
        if (tracks.length) {
          if (belongs === 'track') {
            tracks.forEach((track) => track.setAttribute(name, value, user));
          } else if (belongs === 'detection' && frameRef.value !== undefined) {
            tracks.forEach((track) => track.setFeatureAttribute(frameRef.value, name, value, user));
          }
        }
      }
      if (sourceAttribute) {
        let metaCtx: MetadataLinkUpdateContext | undefined;
        if (
          belongs === 'detection'
          && frameRef.value !== undefined
          && selectedTrackIdRef.value !== null
        ) {
          const track = cameraStore.getAnyTrack(selectedTrackIdRef.value);
          const [feat] = track?.getFeature(frameRef.value) ?? [null];
          metaCtx = {
            featureAttributes: feat?.attributes,
            userLogin: user.value?.login || null,
            frame: frameRef.value,
            track: track ?? undefined,
          };
        }
        updateAttributeMetadataLink(sourceAttribute, value, metaCtx).catch((error) => {
          console.warn('Metadata link update failed from attribute shortcut.', error);
        });
      }
    }

    const systemHandler = useHandler();

    const runActions = (shortcut: string) => {
      const index = actionShortcuts.value.findIndex((item) => item.shortcut === shortcut);
      if (index !== -1) {
        actionShortcuts.value[index].actions.forEach((action) => {
          systemHandler.processAction(action, true, { frame: frameRef.value }, user.value?.login);
        });
      }
    };

    const runUIAction = (shortcut: string) => {
      const index = diveActionShortcuts.value.findIndex((item) => {
        if (item.shortcut) {
          return (getDiveActionShortcutString(item) === shortcut);
        }
        return false;
      });
      if (index !== -1) {
        diveActionShortcuts.value[index].actions.forEach((action) => {
          systemHandler.processAction(action, true, { frame: frameRef.value }, user.value?.login);
        });
      }
    };

    const existingShortcut = (actions: MouseTrapInterface[], bind: string) => actions.find((item) => bind === item.bind) !== undefined;
    const mouseTrap = computed(() => {
      // eslint-disable-next-line @typescript-eslint/ban-types
      const actions: MouseTrapInterface[] = [];

      // UINotificaton Shortcuts, These take precendence over Attribute/System Actions
      diveActionShortcuts.value.forEach((diveActionShortcut) => {
        const bind = getDiveActionShortcutString(diveActionShortcut);
        if (!diveActionShortcut.applyConfig) {
          actions.push({ bind, handler: () => runUIAction(bind), disabled: props.hotkeysDisabled });
        }
      });

      // System Actions
      actionShortcuts.value.forEach((shortcut) => {
        const bind = shortcut.shortcut;
        if (!existingShortcut(actions, bind)) {
          actions.push({ bind, handler: () => runActions(shortcut.shortcut), disabled: props.hotkeysDisabled });
        }
      });

      // Attribute Actions
      shortcutList.value.forEach((shortcut) => {
        const bind = shortcut.shortcut;
        if (existingShortcut(actions, bind)) {
          return;
        }
        // eslint-disable-next-line @typescript-eslint/ban-types
        let handler: Function;
        if (shortcut.type === 'set') {
          handler = () => {
            let val: number | string = shortcut.value;
            if (shortcut.dataType === 'number' && typeof (shortcut.value) === 'string') {
              val = parseFloat(shortcut.value);
            }
            updateAttribute({
              name: shortcut.name,
              value: val,
              belongs: shortcut.belongs,
            });
          };
          actions.push({ bind, handler, disabled: props.hotkeysDisabled });
        }
        if (shortcut.type === 'remove') {
          handler = () => {
            updateAttribute({
              name: shortcut.name,
              value: undefined,
              belongs: shortcut.belongs,
            });
          };
          actions.push({ bind, handler, disabled: props.hotkeysDisabled });
        }
        if (shortcut.type === 'dialog') {
          handler = async () => {
            const val = await inputValue({
              title: `Set ${shortcut.name} Value`,
              text: shortcut.list ? 'Press Spacebar to choose a selection, then Enter to select' : 'Set the Attribute Value below',
              positiveButton: 'Save',
              negativeButton: 'Cancel',
              confirm: true,
              valueType: shortcut.dataType,
              valueList: shortcut.list,
              lockedValueList: !!shortcut.lockedValues,
            });
            if (val !== null) {
              updateAttribute({
                name: shortcut.name,
                value: val,
                belongs: shortcut.belongs,
              });
            }
          };
          actions.push({ bind, handler, disabled: props.hotkeysDisabled });
        }
      });
      return actions;
    });
    return {
      shortcutList,
      diveActionShortcuts,
      actionShortcuts,
      shortcutsOn,
      showShortcuts,
      mouseTrap,
      getDiveActionShortcutString,
    };
  },
});
</script>

<template>
  <div data-testid="topbar-attribute-shortcuts">
    <v-tooltip
      open-delay="200"
      location="left"
      max-width="200"
    >
      <template #activator="{ props }">
        <v-icon
          v-mousetrap=" shortcutsOn ? mouseTrap : []"
          :color="shortcutsOn ? 'primary' : 'default'"
          v-bind="props"
          @click="shortcutsOn = !shortcutsOn"
        >
          mdi-keyboard
        </v-icon>
      </template>
      <span> Toggle Keyboard Shortcuts On/Off</span>
    </v-tooltip>
    <v-tooltip
      open-delay="200"
      location="bottom"
      max-width="200"
    >
      <template #activator="{ props }">
        <v-icon
          v-bind="props"
          @click="showShortcuts = !showShortcuts"
        >
          mdi-information-variant
        </v-icon>
      </template>
      <span>View Custom Keyboard Shortucts</span>
    </v-tooltip>
    <v-dialog
      v-model="showShortcuts"
      max-width="600"
    >
      <v-card data-testid="dialog-attribute-shortcuts">
        <v-card-title>
          Configured Shortcuts
        </v-card-title>
        <v-card-text>
          <v-row
            density="compact"
            class="helpContextRow ma-0 align-center"
          >
            <v-col cols="2">
              <span>Shortcut</span>
            </v-col>
            <v-col cols="2">
              <span>Action</span>
            </v-col>
            <v-col
              col="2"
            >
              <span>Value</span>
            </v-col>
            <v-col col="6">
              <span>Description</span>
            </v-col>
          </v-row>
          <v-row density="compact" class="pl-2">
            <b>Action Shortcuts</b>
          </v-row>
          <v-row
            v-for="shortcut in actionShortcuts"
            :key="`${shortcut.shortcut}_Action`"
            class="helpContextRow ma-0 align-cente py-2"
            style="border: 1px solid gray;"
            density="compact"
          >
            <v-col cols="2">
              <v-chip>{{ shortcut.shortcut }}</v-chip>
            </v-col>
            <v-col cols="2">
              <v-chip>System</v-chip>
            </v-col>
            <v-col
              col="2"
            />
            <v-col col="6">
              <v-chip>{{ shortcut.description }}</v-chip>
            </v-col>
          </v-row>
          <v-row v-if="diveActionShortcuts.length" density="compact" class="pl-2">
            <b>UI Notification Shortcuts</b>
          </v-row>
          <v-row
            v-for="shortcut in diveActionShortcuts"
            :key="`${getDiveActionShortcutString(shortcut)}_DIVEAction`"
            class="helpContextRow ma-0 align-cente py-2"
            style="border: 1px solid gray;"
            density="compact"
          >
            <v-col cols="2">
              <v-chip>{{ getDiveActionShortcutString(shortcut) }}</v-chip>
            </v-col>
            <v-col cols="2">
              <v-chip>UI</v-chip>
            </v-col>
            <v-col
              col="2"
            />
            <v-col col="6">
              <v-chip>{{ shortcut.description }}</v-chip>
            </v-col>
          </v-row>
          <v-row v-if="shortcutList.length" density="compact" class="pl-2">
            <b>Attribute Shortcuts</b>
          </v-row>
          <v-row
            v-for="shortcut in shortcutList"
            :key="`${shortcut.shortcut}`"
            class="helpContextRow ma-0 align-center py-2"
            style="border: 1px solid gray;"
            density="compact"
          >
            <v-col cols="2">
              <v-chip>{{ shortcut.shortcut }}</v-chip>
            </v-col>
            <v-col cols="2">
              <v-chip>{{ shortcut.type }}</v-chip>
            </v-col>
            <v-col
              col="2"
            >
              <v-chip v-if="shortcut.value.length">
                {{ shortcut.value }}
              </v-chip>
            </v-col>
            <v-col col="6">
              <v-chip>{{ shortcut.description }}</v-chip>
            </v-col>
          </v-row>
        </v-card-text>
      </v-card>
    </v-dialog>
  </div>
</template>

<style lang="scss">
</style>
