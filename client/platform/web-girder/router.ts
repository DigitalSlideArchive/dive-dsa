import {
  createRouter, createWebHashHistory, type NavigationGuardReturn, type RouteLocationNormalized,
} from 'vue-router';

import girderRest from './plugins/girder';
import defaultHomeRoute from './defaultHomeRoute';
import Home from './views/Home.vue';
import Jobs from './views/Jobs.vue';
import Login from './views/Login.vue';
import RouterPage from './views/RouterPage.vue';
import AdminPage from './views/AdminPage.vue';
import ViewerLoader from './views/ViewerLoader.vue';
import DataShared from './views/DataShared.vue';
import DataBrowser from './views/DataBrowser.vue';
import Summary from './views/Summary.vue';
import DIVEMetadataSearchVue from './views/DIVEMetadata/DIVEMetadataSearch.vue';
import DiveMetadataEditVue from './views/DIVEMetadata/DIVEMetadataEdit.vue';

let previousViewerRoute = '';

export function getPreviousViewerRoute() {
  return previousViewerRoute;
}

function beforeEnter(
  to: RouteLocationNormalized,
  from: RouteLocationNormalized,
): NavigationGuardReturn {
  if (to.fullPath.includes('/viewer') && !from.fullPath.includes('/viewer')) {
    previousViewerRoute = from.fullPath;
  }
  if (!girderRest.user) {
    return { name: 'login' };
  }
  return true;
}

function adminGuard(): NavigationGuardReturn {
  if (!girderRest.user) {
    return { name: 'login' };
  }
  if (!girderRest.user.admin) {
    return '/';
  }
  return true;
}

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    {
      path: '/login',
      name: 'login',
      component: Login,
    },
    {
      path: '/viewer/:id',
      name: 'viewer',
      component: ViewerLoader,
      props: true,
      beforeEnter,
    },
    {
      path: '/viewer/:id/revision/:revision',
      name: 'revision viewer',
      component: ViewerLoader,
      props: true,
      beforeEnter,
    },
    {
      path: '/',
      component: RouterPage,
      children: [
        {
          path: '/admin',
          name: 'admin',
          component: AdminPage,
          props: true,
          beforeEnter: adminGuard,
        },
        {
          path: 'jobs',
          name: 'jobs',
          component: Jobs,
          beforeEnter,
        },
        {
          path: '/metadata/:id/',
          name: 'metadata',
          component: DIVEMetadataSearchVue,
          props: (route) => {
            if (route.query.filter) {
              return {
                id: route.params.id, // Map route parameter to prop
                filter: JSON.parse(route.query.filter as string), // Map query parameter to prop
              };
            }
            return {
              id: route.params.id,
            };
          },
          beforeEnter,
        },
        {
          path: '/metadata-edit/:id/',
          name: 'metadata-edit',
          component: DiveMetadataEditVue,
          props: (route) => {
            if (route.query.filter) {
              return {
                id: route.params.id, // Map route parameter to prop
              };
            }
            return {
              id: route.params.id,
            };
          },
          beforeEnter,
        },
        {
          path: '',
          component: Home,
          children: [
            {
              path: '',
              redirect: defaultHomeRoute,
            },
            {
              path: 'shared',
              name: 'shared',
              component: DataShared,
              beforeEnter,
            },
            {
              path: 'summary',
              name: 'summary',
              component: Summary,
              beforeEnter,
            },
            {
              // routeType is required: bare `/` is handled by the redirect above.
              path: ':routeType/:routeId?',
              name: 'home',
              component: DataBrowser,
              beforeEnter,
            },
          ],
        },
      ],
    },
  ],
});

export default router;
