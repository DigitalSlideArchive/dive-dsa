import {
  createApp, watch, type App, type ComponentPublicInstance,
} from 'vue';
import type { createVuetify } from 'vuetify';
import vMousetrap from 'dive-common/vue-utilities/v-mousetrap';
import Prompt from './Prompt.vue';

type VuetifyInstance = ReturnType<typeof createVuetify>;

export interface PromptParams {
  title: string;
  text: string | string[];
  positiveButton?: string;
  negativeButton?: string;
  valueType?: 'text' | 'number' | 'boolean';
  valueList?: string[];
  confirm?: boolean;
  lockedValueList?: boolean;
  allowNullValueList?: boolean;
  value?: string | number | boolean;
  maxWidth?: string;
}

class PromptService {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private component: any;

  private mountEl: HTMLElement;

  /** The prompt is its own small app, sharing the main app's Vuetify instance. */
  constructor(vuetify: VuetifyInstance) {
    this.mountEl = document.createElement('div');
    const app = createApp(Prompt);
    app.use(vuetify);
    app.use(vMousetrap);
    this.component = app.mount(this.mountEl);
  }

  set(
    title: string,
    text: string | string[],
    positiveButton: string,
    negativeButton: string,
    confirm: boolean,
    resolve: (value: boolean) => unknown,
    valueType?: 'text' | 'number' | 'boolean',
    valueList?: string[],
    lockedValueList?: boolean,
    allowNullValueList?: boolean,
    value?: string | number | boolean,
    maxWidth = '400px',
  ): void {
    this.component.title = title;
    this.component.text = text;
    this.component.positiveButton = positiveButton;
    this.component.negativeButton = negativeButton;
    this.component.confirm = confirm;
    this.component.valueType = valueType;
    this.component.value = null;
    this.component.functions.resolve = resolve;
    this.component.show = true;
    this.component.valueList = valueList;
    this.component.lockedValueList = lockedValueList;
    this.component.allowNullValueList = allowNullValueList;
    this.component.value = value;
    this.component.maxWidth = maxWidth;
  }

  show({
    title,
    text,
    positiveButton = 'Confirm',
    negativeButton = 'Cancel',
    confirm = false,
    maxWidth = '400px',
  }: PromptParams): Promise<boolean> {
    return new Promise<boolean>((resolve) => {
      if (!this.component.show) {
        this.set(
          title,
          text,
          positiveButton,
          negativeButton,
          confirm,
          resolve,
          undefined,
          undefined,
          undefined,
          undefined,
          undefined,
          maxWidth,
        );
      } else {
        const unwatch = watch(() => this.component.show, () => {
          unwatch();
          this.set(
            title,
            text,
            positiveButton,
            negativeButton,
            confirm,
            resolve,
            undefined,
            undefined,
            undefined,
            undefined,
            undefined,
            maxWidth,
          );
        });
      }
    });
  }

  inputValue({
    title,
    text,
    positiveButton = 'Confirm',
    negativeButton = 'Cancel',
    valueType = 'text',
    confirm = false,
    valueList = undefined,
    lockedValueList = true,
    allowNullValueList = true,
    value = undefined,
    maxWidth = '400px',
  }: PromptParams): Promise<boolean | number | string | null> {
    return new Promise<boolean | number | string | null>((resolve) => {
      if (!this.component.show) {
        this.set(
          title,
          text,
          positiveButton,
          negativeButton,
          confirm,
          resolve,
          valueType,
          valueList,
          lockedValueList,
          allowNullValueList,
          value,
          maxWidth,
        );
        return this.component.value;
      }
      const unwatch = watch(() => this.component.show, () => {
        unwatch();
        this.set(title, text, positiveButton, negativeButton, confirm, resolve, valueType);
        return null;
      });
      return null;
    });
  }

  visible(): boolean {
    return this.component.show;
  }

  invisible(): boolean {
    return !this.component.show;
  }

  hide(): void {
    this.component.show = false;
  }

  mount(element: HTMLElement): void {
    element.appendChild(this.mountEl);
  }
}

// in vue 3 should use provide/inject with symbol
let promptService: PromptService;

export function usePrompt() {
  // in vue 3 should use inject instead of singleton
  const prompt = (params: PromptParams) => promptService.show(params);
  const inputValue = (params: PromptParams) => promptService.inputValue(params);
  const visible = () => promptService.visible();
  const invisible = () => promptService.invisible();
  const hide = () => promptService.hide();

  return {
    prompt, visible, invisible, hide, inputValue,
  };
}

export default function promptServicePlugin(vuetify: VuetifyInstance) {
  return {
    install(app: App) {
      // in vue 3 should use provide instead of singleton
      promptService = new PromptService(vuetify);

      // eslint-disable-next-line no-param-reassign
      app.config.globalProperties.$promptAttach = function promptAttach(
        this: ComponentPublicInstance,
      ) {
        const div = document.createElement('div');
        // Mount outside the app tree so dialogs are not affected by app layout
        // (overflow / sticky / transform containing blocks).
        document.body.appendChild(div);
        if (promptService) {
          promptService.mount(div);
        }
        return this;
      };
    },
  };
}
