import router from '../router';
import { useLocation } from './useLocation';
import { init as JobsInit } from './useJobs';

/* Keep location state up to date with current route */
router.beforeEach((to, from, next) => {
  if (to.name === 'home') {
    useLocation().setLocationFromRoute(to);
  }
  next();
});

JobsInit();

export { useBrand } from './useBrand';
export { useDataset } from './useDataset';
export { useGirderConfig } from './useGirderConfig';
export { useJobs, init as initJobs } from './useJobs';
export { useLocation, bindWebGirderRouter } from './useLocation';
export { useUser } from './useUser';
export * from './types';
