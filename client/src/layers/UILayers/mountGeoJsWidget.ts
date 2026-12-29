import { createVNode, render, type AppContext } from 'vue';

/**
 * Render a widget into a GeoJS DOM node with the app's context, so the widget
 * gets the app plugins (Vuetify, directives) without a second `createApp`.
 */
export default function mountGeoJsWidget(
  element: HTMLElement,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  component: any,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  props: Record<string, any>,
  appContext?: AppContext | null,
) {
  const vnode = createVNode(component, props);
  vnode.appContext = appContext ?? null;
  render(vnode, element);
  return vnode;
}
