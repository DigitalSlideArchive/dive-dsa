<template>
  <v-card
    class="data-details"
    data-testid="girder-data-details"
  >
    <v-toolbar
      flat
      density="compact"
      color="primary"
      data-testid="girder-data-details-toolbar"
    >
      <v-toolbar-title class="text-title-medium">
        <v-icon class="pr-2 mdi-18px">
          {{ icon }}
        </v-icon>{{ title }}
      </v-toolbar-title>
    </v-toolbar>
    <girder-detail-list
      :rows="info"
      title="Info"
      data-testid="girder-data-details-info"
    />
    <slot name="actions" />
  </v-card>
</template>

<script lang="ts">
import { defineComponent, PropType } from 'vue';
import { diveIconValues } from 'vue-media-annotator/use/useDiveVuetify';
import {
  GirderDetailList,
  formatDate,
  formatSize,
  formatUsername,
  GirderModel,
} from '@girder/components';
import { useGirderRest } from '../plugins/girder';

interface InfoKey {
  value: string;
  name: string;
  /** Read the value from the folder metadata instead of the model. */
  meta?: boolean;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  transform?: (value: any) => string;
}

export const DefaultInfoKeys: InfoKey[] = [
  {
    value: 'size',
    name: 'Contents: ',
    transform: formatSize,
  },
  {
    value: 'created',
    name: 'Created on ',
    transform: formatDate,
  },
  {
    value: 'public',
    name: 'Public: ',
  },
  {
    meta: true,
    value: 'fps',
    name: 'FPS: ',
  },
  {
    meta: true,
    value: 'type',
    name: 'Type: ',
  },
  {
    meta: true,
    value: 'published',
    name: 'Published: ',
  },
];

export default defineComponent({
  components: {
    GirderDetailList,
  },
  props: {
    value: {
      required: true,
      type: Array as PropType<GirderModel[]>,
    },
    infoKeys: {
      type: Array as PropType<InfoKey[]>,
      default: () => DefaultInfoKeys,
    },
  },
  setup() {
    return { girderRest: useGirderRest() };
  },
  data() {
    return {
      showUpsert: false,
      details: null as GirderModel | null,
    };
  },
  computed: {
    title(): string {
      if (this.details) {
        return this.details.name || formatUsername(this.details);
      }
      if (this.datum) {
        if (this.datum._modelType) {
          return this.datum._modelType;
        }
        if (this.datum.type) {
          return this.datum.type;
        }
      }
      return `${this.value.length} Selection(s)`;
    },
    datum(): GirderModel | undefined {
      return this.value.length === 1 ? this.value[0] : undefined;
    },
    icon(): string {
      const icons = diveIconValues;
      return this.datum
        ? icons[this.datum._modelType as keyof typeof icons]
        : icons.fileMultiple;
    },
    info(): (string | null)[] {
      const { details } = this;
      if (details) {
        /* If this is a single datum */
        return this.infoKeys
          .map((k) => {
            let val = k.meta
              ? details.meta?.[k.value]
              : details[k.value];
            if (!val) {
              return null;
            }
            if (k.transform) {
              val = k.transform(val);
            }
            return `${k.name}${val}`;
          })
          .filter((v) => v);
      } if (this.value.length > 1) {
        /* If this is a multi-selection */
        const reducer = (acc: Record<string, number>, curr: GirderModel) => {
          acc[curr._modelType] += 1;
          acc.size += curr.size;
          return acc;
        };
        const typeCounts = this.value.reduce(reducer, {
          item: 0,
          folder: 0,
          size: 0,
        });
        const countMessages = ['item', 'folder']
          .filter((k) => typeCounts[k] > 0)
          .map((k) => `${typeCounts[k]} ${k}(s) selected`);
        const sizeMessage = `Total size: ${formatSize(typeCounts.size)}`;
        return [...countMessages, sizeMessage];
      }
      return [];
    },
  },
  watch: {
    datum: {
      async handler(datum) {
        const details = await this.fetchDetails(datum);
        if (datum === this.datum) {
          this.details = details;
        }
      },
      immediate: true,
    },
  },
  methods: {
    async fetchDetails(datum?: GirderModel): Promise<GirderModel | null> {
      if (datum && datum.created) {
        return datum;
      } if (datum && datum._id && datum._modelType) {
        const { data } = await this.girderRest.get(`${datum._modelType}/${datum._id}`);
        return data;
      }
      return null;
    },
  },
});
</script>
