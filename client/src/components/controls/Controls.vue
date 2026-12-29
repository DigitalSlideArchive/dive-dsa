<script lang="ts">
import {
  computed, defineComponent, reactive, watch,
} from 'vue';
import { usePrompt } from 'dive-common/vue-utilities/prompt-service';
import context from 'dive-common/store/context';
import { useConfiguration } from 'vue-media-annotator/provides';
import { UISettingsKey } from 'vue-media-annotator/ConfigurationManager';
import { useRoute } from 'vue-router';
import { injectAggregateController } from '../annotators/useMediaController';

export default defineComponent({
  name: 'Control',
  setup() {
    const data = reactive({
      frame: 0,
      dragging: false,
    });
    const mediaController = injectAggregateController().value;
    const { visible } = usePrompt();
    const route = useRoute();
    const configMan = useConfiguration();
    const getUISetting = (key: UISettingsKey) => (configMan.getUISetting(key));

    // Multi-frame skip; amount is configurable in general configuration settings
    const skipAmount = computed(() => configMan.getFrameSkipAmount());
    // MDI only ships numbered rewind/fast-forward icons for these values
    const NUMBERED_SKIP_ICONS = [5, 10, 15, 30, 45, 60];
    const skipIcons = computed(() => {
      const numbered = NUMBERED_SKIP_ICONS.includes(skipAmount.value);
      return {
        back: numbered ? `mdi-rewind-${skipAmount.value}` : 'mdi-rewind',
        forward: numbered ? `mdi-fast-forward-${skipAmount.value}` : 'mdi-fast-forward',
      };
    });
    function skipBack() {
      mediaController.stepFrames(-skipAmount.value);
    }
    function skipForward() {
      mediaController.stepFrames(skipAmount.value);
    }

    watch(mediaController.frame, (frame) => {
      if (!data.dragging) {
        data.frame = frame;
      }
    });
    const dragHandler = {
      start() { data.dragging = true; },
      end() { data.dragging = false; },
    };
    function input(value: number) {
      if (mediaController.frame.value !== value) {
        mediaController.seek(value);
      }
      data.frame = value;
    }
    function togglePlay(_: HTMLElement, keyEvent: KeyboardEvent) {
      // Prevent scroll from spacebar and other default effects.
      keyEvent.preventDefault();
      if (mediaController.playing.value) {
        mediaController.pause();
      } else {
        mediaController.play();
      }
    }
    function toggleEnhancements() {
      context.toggle('ImageEnhancements');
    }
    watch(() => route.query, (newQuery) => {
      if (newQuery.frame) {
        const frame = parseInt(newQuery.frame as string, 10);
        if (frame !== mediaController.frame.value) {
          mediaController.seek(frame);
        }
      }
    });

    return {
      data,
      mediaController,
      dragHandler,
      input,
      togglePlay,
      toggleEnhancements,
      visible,
      getUISetting,
      skipAmount,
      skipIcons,
      skipBack,
      skipForward,
    };
  },
});
</script>

<template>
  <div
    v-mousetrap="[
      { bind: 'left', handler: mediaController.prevFrame, disabled: visible() },
      { bind: 'right', handler: mediaController.nextFrame, disabled: visible() },
      { bind: 'space', handler: togglePlay, disabled: visible() },
      { bind: 'f', handler: mediaController.nextFrame, disabled: visible() },
      { bind: 'd', handler: mediaController.prevFrame, disabled: visible() },
      { bind: 'shift+left', handler: skipBack, disabled: visible() },
      { bind: 'shift+right', handler: skipForward, disabled: visible() },
      { bind: 'shift+d', handler: skipBack, disabled: visible() },
      { bind: 'shift+f', handler: skipForward, disabled: visible() },
      {
        bind: 'l',
        handler: () => mediaController.toggleSynchronizeCameras(!mediaController.cameraSync.value),
        disabled: visible(),
      },
    ]"
    data-testid="controls-bar"
  >
    <v-card
      class="px-4 py-1 controller"
      rounded="0"
    >
      <!-- Plain wrapper so the test id sits on the slider's box in Vuetify 2 and 3
        (Vuetify 2's VSlider forwards $attrs to its inner <input>). -->
      <div data-testid="controls-frame-slider">
        <v-slider
          hide-details
          :min="0"
          :max="mediaController.maxFrame.value"
          :model-value="data.frame"
          @start="dragHandler.start"
          @end="dragHandler.end"
          @update:model-value="input"
        />
      </div>
      <v-row
        class="align-center"
        data-testid="controls-row"
        no-gutters
      >
        <v-col
          data-testid="controls-left"
          class="pl-1 py-1 flex-grow-1"
        >
          <v-row
            class="align-center"
            no-gutters
          >
            <slot
              justify="start"
              name="timelineControls"
            />
          </v-row>
        </v-col>
        <v-col
          v-if="getUISetting('UIPlaybackControls')"
          data-testid="controls-playback-buttons"
          class="py-1 flex-grow-0 d-flex align-center"
          style="min-width: 160px;"
        >
          <v-btn
            v-if="getUISetting('UIFrameSkipControls')"
            icon
            size="small"
            :title="`(shift+d, shift+left-arrow) back ${skipAmount} frames`"
            @click="skipBack"
          >
            <v-icon>{{ skipIcons.back }}</v-icon>
          </v-btn>
          <v-btn
            icon
            size="small"
            title="(d, left-arrow) previous frame"
            @click="mediaController.prevFrame"
          >
            <v-icon>mdi-skip-previous</v-icon>
          </v-btn>
          <v-btn
            v-if="!mediaController.playing.value"
            icon
            size="small"
            title="(space) Play"
            @click="mediaController.play"
          >
            <v-icon>mdi-play</v-icon>
          </v-btn>
          <v-btn
            v-else
            icon
            size="small"
            title="(space) Pause"
            @click="mediaController.pause"
          >
            <v-icon>mdi-pause</v-icon>
          </v-btn>
          <v-btn
            icon
            size="small"
            title="(f, right-arrow) next frame"
            @click="mediaController.nextFrame"
          >
            <v-icon>mdi-skip-next</v-icon>
          </v-btn>
          <v-btn
            v-if="getUISetting('UIFrameSkipControls')"
            icon
            size="small"
            :title="`(shift+f, shift+right-arrow) forward ${skipAmount} frames`"
            @click="skipForward"
          >
            <v-icon>{{ skipIcons.forward }}</v-icon>
          </v-btn>
        </v-col>
        <v-col
          data-testid="controls-middle"
          class="pl-1 py-1 d-flex align-center"
        >
          <slot name="middle" />
        </v-col>
        <v-col
          data-testid="controls-actions"
          class="pl-1 py-1 flex-grow-0 d-flex align-center justify-end"
        >
          <v-btn
            v-if="getUISetting('UILockCamera')"
            data-testid="controls-lock-camera-btn"
            icon
            size="small"
            :color="mediaController.lockedCamera.value ? 'primary' : 'default'"
            title="center camera on selected track"
            variant="text"
            @click="mediaController.toggleLockedCamera"
          >
            <v-icon>
              {{ mediaController.lockedCamera.value ? 'mdi-lock-check' : 'mdi-lock-open' }}
            </v-icon>
          </v-btn>
          <v-btn
            v-if="getUISetting('UIResetCamera')"
            icon
            size="small"
            title="(r)eset pan and zoom"
            @click="mediaController.resetZoom"
          >
            <v-icon>mdi-image-filter-center-focus</v-icon>
          </v-btn>
          <v-btn
            v-if="getUISetting('UIImageEnhancements')"
            data-testid="controls-image-adjust-btn"
            icon
            size="small"
            title="Image Enhancements"
            @click="toggleEnhancements"
          >
            <v-icon>mdi-contrast-box</v-icon>
          </v-btn>

          <v-btn
            v-if="mediaController.cameras.value.length > 1"
            icon
            size="small"
            :color="mediaController.cameraSync.value ? 'primary' : 'default'"
            title="Synchronize camera controls"

            @click="mediaController.toggleSynchronizeCameras(!mediaController.cameraSync.value)"
          >
            <v-icon>
              {{ mediaController.cameraSync.value ? 'mdi-link' : 'mdi-link-off' }}
            </v-icon>
          </v-btn>
        </v-col>
      </v-row>
    </v-card>
  </div>
</template>

<style lang="css" scoped>
.controller {
  -webkit-user-select: none; /* Safari */
  -ms-user-select: none; /* IE 10 and IE 11 */
  user-select: none; /* Standard syntax */
}
</style>
