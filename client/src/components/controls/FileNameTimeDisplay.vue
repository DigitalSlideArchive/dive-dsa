<script lang="ts">
import {
  computed, defineComponent, nextTick, PropType, ref,
} from 'vue';
import { UISettingsKey } from 'vue-media-annotator/ConfigurationManager';
import { useConfiguration, useSelectedCamera, useTime } from '../../provides';
import { injectAggregateController } from '../annotators/useMediaController';
import {
  clampFrame, formatTime, parseTimeInput, timeToFrame,
} from './timeJump';

type JumpMode = 'time' | 'frame';

export default defineComponent({
  name: 'FileNameTimeDisplay',
  props: {
    displayType: {
      type: String as PropType<'filename' |'time'>,
      required: true,
    },
  },
  setup(props) {
    const mediaController = injectAggregateController();
    const { currentTime, frame, maxFrame } = mediaController.value;
    const selectedCamera = useSelectedCamera();
    const configMan = useConfiguration();
    const { frameRate } = useTime();
    const getUISetting = (key: UISettingsKey) => (configMan.getUISetting(key));

    const selectedCameraController = computed(() => {
      try {
        return mediaController.value.getController(selectedCamera.value);
      } catch {
        return undefined;
      }
    });
    const filename = computed(() => (selectedCameraController.value?.filename.value));
    const duration = computed(() => (selectedCameraController.value?.duration.value));
    const display = computed(() => {
      let value = 'unsupported display';
      if (props.displayType === 'filename') {
        value = filename.value || 'uninitialized';
      } if (props.displayType === 'time') {
        value = `${new Date(currentTime.value * 1000).toISOString().substr(11, 8)} / ${new Date((duration.value || 0) * 1000).toISOString().substr(11, 8)}`;
      }
      return value;
    });

    // Time jumping only makes sense when the media has a real duration (video)
    const timeJumpEnabled = computed(() => (
      props.displayType === 'time' && (duration.value || 0) > 0 && frameRate.value > 0
    ));

    // Jump-to dialog state
    const jumpDialog = ref(false);
    const jumpMode = ref<JumpMode>('frame');
    const jumpInput = ref('');
    const jumpField = ref(null as { focus: () => void } | null);

    const targetFrame = computed((): number | null => {
      const raw = jumpInput.value.toString().trim();
      if (jumpMode.value === 'frame') {
        if (!/^\d+$/.test(raw)) {
          return null;
        }
        const value = parseInt(raw, 10);
        return value <= maxFrame.value ? value : null;
      }
      const seconds = parseTimeInput(raw);
      if (seconds === null || seconds > (duration.value || 0)) {
        return null;
      }
      return timeToFrame(seconds, frameRate.value, maxFrame.value);
    });

    const jumpError = computed(() => {
      if (!jumpInput.value.toString().trim() || targetFrame.value !== null) {
        return '';
      }
      if (jumpMode.value === 'frame') {
        return `Enter a whole frame number from 0 to ${maxFrame.value}`;
      }
      return `Enter a time from 00:00:00 to ${formatTime(duration.value || 0)} (HH:MM:SS, MM:SS or seconds)`;
    });

    function openJump(mode: JumpMode) {
      if (mode === 'time' && !timeJumpEnabled.value) {
        return;
      }
      jumpMode.value = mode;
      jumpInput.value = mode === 'frame'
        ? frame.value.toString()
        : formatTime(currentTime.value);
      jumpDialog.value = true;
      // Vuetify's autofocus only works on first render; focus explicitly each open
      nextTick(() => {
        setTimeout(() => jumpField.value?.focus(), 50);
      });
    }

    function submitJump() {
      if (targetFrame.value === null) {
        return;
      }
      mediaController.value.seek(clampFrame(targetFrame.value, maxFrame.value));
      jumpDialog.value = false;
    }

    return {
      display,
      frame,
      maxFrame,
      currentTime,
      duration,
      selectedCamera,
      getUISetting,
      formatTime,
      timeJumpEnabled,
      jumpDialog,
      jumpMode,
      jumpInput,
      jumpField,
      targetFrame,
      jumpError,
      openJump,
      submitJump,
    };
  },
});
</script>

<template>
  <span>
    <span
      v-if="getUISetting('UITimeDisplay')"
      :class="{ 'jump-target': timeJumpEnabled }"
      :title="timeJumpEnabled ? 'Click to jump to a specific time' : undefined"
      @click="openJump('time')"
    >
      {{ display }}
    </span>
    <span
      v-if="getUISetting('UIFrameDisplay')"
      class="border-radius mr-1 jump-target"
      title="Click to jump to a specific frame"
      @click="openJump('frame')"
    >frame {{ frame }}</span>
    <v-tooltip
      v-if="getUISetting('UIFrameDisplay')"
      open-delay="200"
      location="bottom"
    >
      <template #activator="{ props }">
        <v-icon
          size="small"
          class="mx-2"
          v-bind="props"
        >
          mdi-information
        </v-icon>
      </template>
      <span>
        annotation framerate may be downsampled.
        <br>
        frame numbers start at zero.
        <br>
        click the time or frame number to jump to it.
      </span>
    </v-tooltip>
    <v-dialog
      v-model="jumpDialog"
      max-width="400"
    >
      <v-card>
        <v-card-title>
          {{ jumpMode === 'frame' ? 'Jump to Frame' : 'Jump to Time' }}
        </v-card-title>
        <v-form @submit.prevent="submitJump">
          <v-card-text>
            <v-text-field
              ref="jumpField"
              v-model="jumpInput"
              :label="jumpMode === 'frame'
                ? `Frame (0 - ${maxFrame})`
                : `Time (00:00:00 - ${formatTime(duration || 0)})`"
              :hint="jumpMode === 'time'
                ? 'HH:MM:SS, MM:SS or seconds; decimals allowed'
                : 'frame numbers start at zero'"
              :error-messages="jumpError"
              persistent-hint
              variant="outlined"
              density="compact"
            />
            <div
              v-if="jumpMode === 'time' && targetFrame !== null"
              class="mt-2 text-body-small"
            >
              Nearest annotation frame: {{ targetFrame }}
            </div>
          </v-card-text>
          <v-card-actions>
            <v-spacer />
            <v-btn
              variant="text"
              @click="jumpDialog = false"
            >
              Cancel
            </v-btn>
            <v-btn
              color="primary"
              type="submit"
              :disabled="targetFrame === null"
            >
              Jump
            </v-btn>
          </v-card-actions>
        </v-form>
      </v-card>
    </v-dialog>
  </span>
</template>

<style scoped>
.border-radius {
  border: 1px solid #888888;
  padding: 2px 5px;
  border-radius: 5px;
}
.jump-target {
  cursor: pointer;
}
</style>
