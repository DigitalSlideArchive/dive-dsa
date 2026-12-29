import { GirderModel, RestClient } from '@girder/components';

// TODO remove after GWC types are fixed
type AugmentedRestClient = Omit<RestClient, 'user'> & {
  user: GirderModel | null;
};

export interface GirderNotification {
  _id: string;
  type: string;
  updated: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [key: string]: any;
}

/**
 * Based on Girder Web Components NotificationBus, but simpler.
 * Register notifications directly on the girderRest instance using
 * the WebSocket api.
 *
 * @param rc Girder RestClient
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export default function registerNotifications(_rc: any) {
  const rc: AugmentedRestClient = _rc; // TODO remove after types fixed
  const retryMsDefault = 8_000;
  let webSocketInstance: WebSocket | null = null;

  function connected() {
    return !!webSocketInstance && webSocketInstance.readyState === WebSocket.OPEN;
  }

  function emitNotification(notification: GirderNotification) {
    const { type } = notification;
    for (let i = type.indexOf('.'); i !== -1; i = type.indexOf('.', i + 1)) {
      rc.emit(`message:${type.substring(0, i)}`, notification);
    }
    rc.emit(`message:${type}`, notification);
    rc.emit('message', notification);
  }

  function onWebSocketMessage(e: MessageEvent) {
    emitNotification(JSON.parse(e.data));
  }

  function disconnect() {
    if (webSocketInstance) {
      const socket = webSocketInstance;
      webSocketInstance = null;
      socket.close();
    }
    webSocketInstance = null;
  }

  function onWebSocketError(socket: WebSocket) {
    if (webSocketInstance !== socket) {
      return;
    }
    disconnect();
    // eslint-disable-next-line @typescript-eslint/no-use-before-define
    window.setTimeout(connect, retryMsDefault);
  }

  function onWebSocketClose(socket: WebSocket) {
    // A close from a socket that disconnect() already dropped, or that a later
    // connect() replaced, must not clear the current socket or schedule a retry.
    if (webSocketInstance !== socket) {
      return;
    }
    webSocketInstance = null;
    // Reconnect after any close of the current socket, including a clean 1000.
    if (rc.user) {
      window.setTimeout(connect, retryMsDefault);
    }
  }

  function connect() {
    if (connected()) {
      return;
    }
    if (!rc.user) {
      return;
    }
    // Get the token from RestClient
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { token } = rc as any;
    if (!token) {
      return;
    }
    // Construct WebSocket URL from current location
    const { protocol, host } = window.location;
    const wsProtocol = protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${wsProtocol}//${host}/notifications/me?token=${token}`;
    const socket = new WebSocket(url);
    webSocketInstance = socket;
    socket.onmessage = onWebSocketMessage;
    socket.onerror = () => onWebSocketError(socket);
    socket.onclose = () => onWebSocketClose(socket);
  }

  rc.on('userLoggedIn', connect);
  rc.on('userLoggedOut', disconnect);

  return { connect, disconnect, connected };
}
