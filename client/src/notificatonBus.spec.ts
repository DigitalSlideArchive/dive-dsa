/// <reference types="jest" />
import registerNotifications from './notificatonBus';

class FakeWebSocket {
  static OPEN = 1;

  static instances: FakeWebSocket[] = [];

  readyState = 0;

  onopen: (() => void) | null = null;

  onmessage: ((event: { data: string }) => void) | null = null;

  onclose: (() => void) | null = null;

  onerror: (() => void) | null = null;

  constructor(public url: string) {
    FakeWebSocket.instances.push(this);
  }

  open() {
    this.readyState = FakeWebSocket.OPEN;
    this.onopen?.();
  }

  close() {
    this.readyState = 3;
    this.onclose?.();
  }
}

function fakeRest() {
  const listeners = new Map<string, Set<(payload?: unknown) => void>>();
  return {
    user: { _id: 'user' },
    token: 'tok',
    on(event: string, handler: (payload?: unknown) => void) {
      const set = listeners.get(event) ?? new Set();
      set.add(handler);
      listeners.set(event, set);
    },
    off(event: string, handler: (payload?: unknown) => void) {
      listeners.get(event)?.delete(handler);
    },
    emit(event: string, payload?: unknown) {
      listeners.get(event)?.forEach((handler) => handler(payload));
    },
  };
}

describe('DSA notification bus', () => {
  beforeEach(() => {
    FakeWebSocket.instances = [];
    jest.stubGlobal('WebSocket', FakeWebSocket);
  });

  afterEach(() => {
    jest.unstubAllGlobals();
    jest.useRealTimers();
  });

  it('connects to /notifications/me at the site root with the token', () => {
    const rc = fakeRest();
    registerNotifications(rc).connect();
    expect(FakeWebSocket.instances).toHaveLength(1);
    const { protocol, host } = window.location;
    const ws = protocol === 'https:' ? 'wss:' : 'ws:';
    expect(FakeWebSocket.instances[0].url).toBe(`${ws}//${host}/notifications/me?token=tok`);
  });

  it('reconnects after a clean close while the user is signed in', () => {
    jest.useFakeTimers();
    const rc = fakeRest();
    const bus = registerNotifications(rc);
    bus.connect();
    const first = FakeWebSocket.instances[0];
    first.open();
    first.close();
    expect(bus.connected()).toBe(false);
    jest.advanceTimersByTime(8_000);
    expect(FakeWebSocket.instances).toHaveLength(2);
    bus.disconnect();
  });

  it('ignores a late close from a socket that was already replaced', () => {
    jest.useFakeTimers();
    const rc = fakeRest();
    const bus = registerNotifications(rc);
    bus.connect();
    const old = FakeWebSocket.instances[0];
    old.open();
    // Logout, then a quick login: the old socket's close arrives after the new one opens.
    bus.disconnect();
    bus.connect();
    const current = FakeWebSocket.instances[1];
    current.open();
    old.onclose?.();
    expect(bus.connected()).toBe(true);
    jest.advanceTimersByTime(8_000);
    expect(FakeWebSocket.instances).toHaveLength(2);
    bus.disconnect();
  });
});
