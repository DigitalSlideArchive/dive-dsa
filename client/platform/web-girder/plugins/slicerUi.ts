/* eslint-disable import/no-extraneous-dependencies -- built from source in this repository */
// Tailwind first, so the slicer components' own styles win ties.
import 'vue-girder-slicer-cli-ui/tailwind.css';

import GirderSlicerUI, { GirderSlicerTasksIntegrated } from 'vue-girder-slicer-cli-ui';

export { GirderSlicerTasksIntegrated };
export default GirderSlicerUI;
