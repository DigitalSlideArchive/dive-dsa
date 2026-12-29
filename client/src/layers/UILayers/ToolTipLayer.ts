import type { AppContext } from 'vue';
import geo, { GeoEvent } from 'geojs';
import { MediaController } from '../../components/annotators/mediaControllerType';
import mountGeoJsWidget from './mountGeoJsWidget';

interface WidgetPosition {
  x: number;
  y: number;
}

export interface DOMWidget {
  canvas: () => HTMLElement;
  isInViewport: () => boolean;
  position: (pos: WidgetPosition) => void;
  toolTip: boolean; // Tooltip enabled or disabled
  toolTipOffset: {x: number; y: number}; // Offset from Cursor Position
  lastMousePos: WidgetPosition; //Last Mouse position for zooming adjustments
}

/**
 * UILayer provides a way to add Reactive VUE DOM Widgets to GeoJS
 * These widgets are rendered into a GeoJS DOM widget, outside the parent
 * component tree, so they can't rely on parent elements for reactivity.
 * Reactive properties for these components will need to be passed in as Refs and
 * dereferenced inside of the Vue component to properly update.
 * Pass the app's context so the widget gets the app's plugins (Vuetify, directives).
 */
export default class ToolTipLayer {
  annotator: MediaController;

  widgets: Record<string, DOMWidget>;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  map: any;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  uiLayer: any;

  constructor(annotator: MediaController) {
    this.annotator = annotator;
    this.widgets = {};
    this.map = this.annotator.geoViewerRef.value;
    this.uiLayer = this.map.createLayer('ui');
    this.map.geoOn(geo.event.mousemove, this.updateToolTipPositions);
    this.map.geoOn(geo.event.zoom, this.zoomToolTipPosition);
  }

  updateWidgetToolTipPosition(mousePos: WidgetPosition, widget: DOMWidget) {
    const tipOffset = widget.toolTipOffset;
    const newOffset = this.map.gcsToDisplay(mousePos);
    const finalOffset = this.map.displayToGcs(
      {
        x: newOffset.x + tipOffset.x, y: newOffset.y + tipOffset.y,
      },
    );
    widget.position(finalOffset);
  }

  zoomToolTipPosition = () => {
    Object.keys(this.widgets).forEach((name) => {
      if (this.widgets[name].toolTip) {
        const mousePos = this.widgets[name].lastMousePos;
        this.updateWidgetToolTipPosition(mousePos, this.widgets[name]);
      }
    });
  };

  updateToolTipPositions = (evt: GeoEvent) => {
    const mousePos = evt.geo;
    Object.keys(this.widgets).forEach((name) => {
      if (this.widgets[name].toolTip) {
        this.updateWidgetToolTipPosition(mousePos, this.widgets[name]);
        this.widgets[name].lastMousePos = mousePos;
        this.widgets[name].canvas().style.display = 'block';
      } else {
        this.widgets[name].canvas().style.display = 'none';
      }
    });
  };

  addDOMWidget(
    name: string,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    component: any,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    props: any,
    position = { x: 0, y: 0 },
    appContext: AppContext | null = null,
  ) {
    const widget: DOMWidget = this.uiLayer.createWidget('dom', { position });
    widget.canvas().setAttribute('id', name);
    const parent = widget.canvas();
    parent.style.pointerEvents = 'none';
    parent.style.overflow = 'visible';
    parent.style.background = 'transparent';
    parent.style.display = 'none';
    const div = document.createElement('div');
    const element = parent.appendChild(div);
    mountGeoJsWidget(element, component, props, appContext);
    widget.toolTipOffset = position;
    widget.toolTip = false;
    widget.lastMousePos = position;
    this.widgets[name] = widget;
    return widget;
  }

  // Toggle named widget toolTip On or Off
  setToolTipWidget(name: string, on: boolean) {
    if (this.widgets[name]) {
      this.widgets[name].toolTip = on;
      this.widgets[name].canvas().style.display = on ? 'block' : 'none';
    }
  }
}
