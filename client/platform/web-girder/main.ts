import { createApp } from 'vue';
// eslint-disable-next-line import/no-unresolved -- package exports
import { VBreadcrumbs } from 'vuetify/components';

import registerNotifications from 'vue-media-annotator/notificatonBus';
import promptService from 'dive-common/vue-utilities/prompt-service';
import vMousetrap from 'dive-common/vue-utilities/v-mousetrap';

import GirderSlicerUI from 'vue-girder-slicer-cli-ui';
import getVuetify from './plugins/vuetify';
import girderRest, { provideGirder } from './plugins/girder';
import App from './App.vue';
import router from './router';
import './store';
import { bindWebGirderRouter } from './store/useLocation';
import { useBrand } from './store/useBrand';
import { useGirderConfig } from './store/useGirderConfig';
import { useUser } from './store/useUser';
import { useJobs } from './store/useJobs';
import 'vue-girder-slicer-cli-ui/dist/vue-girder-slicer-cli-ui.css';
import 'dive-common/girderDataBrowser.scss';

bindWebGirderRouter(router);

const app = createApp(App);
app.use(vMousetrap);
// girder_web_components bundles its own Vuetify components, and the build only has
// styles for the ones DSA uses. Only GWC uses breadcrumbs; registering the component
// brings in its styles.
app.component('VBreadcrumbs', VBreadcrumbs);

Promise.all([
  useBrand().loadBrand(),
  useGirderConfig().loadDIVEGirderConfig(),
  useUser().loadUser(),
]).then(() => {
  const vuetify = getVuetify(useBrand().getBrandData()?.vuetify);
  // girder_web_components is not installed as a plugin: its plugin creates its own
  // Vuetify instance. DSA provides what GWC's components inject instead.
  provideGirder(app);
  app.provide('notificationBus', girderRest);
  app
    // vue-router 4 starts the initial navigation when it is installed, so
    // install it only once the user is known: the route guards read
    // girderRest.user and would otherwise send a signed-in user to Login.
    .use(router)
    .use(vuetify)
    .use(promptService(vuetify))
    .use(GirderSlicerUI)
    .provide('vuetify', vuetify)
    .mount('#app')
    .$promptAttach();

  /** Start notification stream if everything else succeeds */
  registerNotifications(girderRest).connect();
  // Jobs.init may have run before auth; refresh running-job UI now that user is loaded.
  useJobs().updateJobs().catch(() => { /* ignore */ });
});
