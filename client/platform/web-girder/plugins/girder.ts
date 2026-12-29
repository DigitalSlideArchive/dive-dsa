import { shallowReactive, toRef, type App } from 'vue';
import type { AxiosRequestConfig } from 'axios';
import { RestClient } from '@girder/components';
import cookies from 'js-cookie';

/**
 * DSA's Girder client: girder_web_components' Vue 3 RestClient, plus the
 * Vue 2 client behaviour templates and the notification bus still use.
 *
 * `$on` / `$off` / `$emit` alias GWC's mitt events so existing callers keep
 * working. Vue 2 GWC emitted `login` / `logout`; Vue 3 GWC emits
 * `userLoggedIn` / `userLoggedOut`.
 */
function restEvent(event: string) {
  if (event === 'login') {
    return 'userLoggedIn';
  }
  if (event === 'logout') {
    return 'userLoggedOut';
  }
  return event;
}

// Each message carries its own payload shape, so handlers declare what they read.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type RestEventHandler = (payload: any) => void;

class DiveRestClient extends RestClient {
  getUri(config?: AxiosRequestConfig): string {
    return this._axios.getUri(config);
  }

  $on(event: string, handler: RestEventHandler) {
    this.on(restEvent(event), handler);
  }

  $off(event: string, handler: RestEventHandler) {
    this.off(restEvent(event), handler);
  }

  $emit(event: string, payload?: unknown) {
    this.emit(event, payload);
  }
}

const girderRest = shallowReactive(new DiveRestClient({ apiRoot: 'api/v1' }));
// Prefer localStorage, then the cookie. Do not take GWC's hash fallback.
girderRest.token = window.localStorage.getItem('girderToken')
  || cookies.get('girderToken')
  || null;

export function useGirderRest() {
  return girderRest;
}

export function provideGirder(app: App) {
  app.provide('girder', {
    rest: girderRest,
    user: toRef(girderRest, 'user'),
    token: toRef(girderRest, 'token'),
    apiRoot: toRef(girderRest, 'apiRoot'),
  });
  app.provide('girderRest', girderRest);
}

export default girderRest;
