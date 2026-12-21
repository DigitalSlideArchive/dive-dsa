import Vue from 'vue';

import registerNotifications from 'vue-media-annotator/notificatonBus';
import promptService from 'dive-common/vue-utilities/prompt-service';
import vMousetrap from 'dive-common/vue-utilities/v-mousetrap';

import GirderSlicerUI from 'vue-girder-slicer-cli-ui';
import getVuetify from './plugins/vuetify';
import girderRest from './plugins/girder';
import App from './App.vue';
import router from './router';
import './store';
import { bindWebGirderRouter } from './store/useLocation';
import { useBrand } from './store/useBrand';
import { useGirderConfig } from './store/useGirderConfig';
import { useUser } from './store/useUser';
import { useJobs } from './store/useJobs';
import 'vue-girder-slicer-cli-ui/dist/vue-girder-slicer-cli-ui.css';
import '@girder/components/style.css';

bindWebGirderRouter(router);

Vue.config.productionTip = false;
Vue.use(vMousetrap);

Promise.all([
  useBrand().loadBrand(),
  useGirderConfig().loadDIVEGirderConfig(),
  useUser().loadUser(),
]).then(() => {
  const vuetify = getVuetify(useBrand().getBrandData()?.vuetify);
  Vue.use(promptService(vuetify));
  Vue.use(GirderSlicerUI);
  new Vue({
    router,
    vuetify,
    provide: {
      girderRest,
      notificationBus: girderRest, // gwc.JobList expects this
      vuetify,
    },
    render: (h) => h(App),
  })
    .$mount('#app')
    .$promptAttach();

  /** Start notification stream if everything else succeeds */
  registerNotifications(girderRest).connect();
  // Jobs.init may have run before auth; refresh running-job UI now that user is loaded.
  useJobs().updateJobs().catch(() => { /* ignore */ });
});
