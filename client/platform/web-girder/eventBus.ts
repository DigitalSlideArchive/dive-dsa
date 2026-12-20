import { createEventBus } from 'dive-common/utils/eventBus';

/** App-wide web events and the arguments their handlers receive. */
export type WebGirderEvents = {
  'refresh-data-browser': [];
};

export default createEventBus<WebGirderEvents>();
