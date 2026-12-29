/**
 * Deterministic Girder/DIVE-DSA API fixtures for the web-girder app.
 * Every id and timestamp is fixed so each run renders the same UI.
 * Extend these as scenarios need more endpoints; unanswered requests are attached to a
 * failing scenario.
 */
import { raw, reply } from '../lib/mockApi';
import type { MockRoutes } from '../lib/mockApi';

const T = '2026-01-10T09:30:00.000000+00:00';

export const user = {
  _id: '650000000000000000000001',
  _modelType: 'user',
  login: 'parity',
  email: 'parity@example.com',
  firstName: 'Parity',
  lastName: 'Tester',
  admin: true,
  status: 'enabled',
  created: T,
  user_private_queue_enabled: false,
};

export const homeFolder = {
  _id: '650000000000000000000010',
  _modelType: 'folder',
  name: 'Public',
  parentCollection: 'user',
  parentId: user._id,
  creatorId: user._id,
  created: T,
  updated: T,
  size: 0,
  public: true,
  meta: {},
  description: '',
};

/** A plain folder plus three DIVE datasets of different types. */
export const childFolders = [
  {
    ...homeFolder,
    _id: '650000000000000000000011',
    name: 'Survey 2025',
    parentCollection: 'folder',
    parentId: homeFolder._id,
    meta: {},
  },
  {
    ...homeFolder,
    _id: '650000000000000000000020',
    name: 'reef-video-01',
    parentCollection: 'folder',
    parentId: homeFolder._id,
    size: 104857600,
    meta: {
      annotate: true, type: 'video', fps: 10, originalFps: 30, version: 2,
    },
  },
  {
    ...homeFolder,
    _id: '650000000000000000000021',
    name: 'transect-images',
    parentCollection: 'folder',
    parentId: homeFolder._id,
    size: 20971520,
    meta: {
      annotate: true, type: 'image-sequence', fps: 1, version: 2,
    },
  },
  {
    ...homeFolder,
    _id: '650000000000000000000022',
    name: 'stereo-pair',
    parentCollection: 'folder',
    parentId: homeFolder._id,
    size: 52428800,
    meta: {
      annotate: true, type: 'multi', fps: 5, version: 2,
    },
  },
];

const allFolders = [homeFolder, ...childFolders];

export const diveConfiguration = {
  SAM2Config: { models: [], queues: [] },
  EnabledFeatures: { annotator: { sam2MaskTracking: false } },
  AssetstoreImportSettings: { preventTranscoding: false },
  DownloadRestrictionSettings: {
    preventAllDownloads: false,
    preventMediaDownloads: true,
    preventTrackDownloads: false,
    preventConfigDownloads: false,
  },
};

export const brandData = {
  name: 'DIVE',
  loginMessage: 'Parity fixture login message.',
  alertMessage: '',
  trainingMessage: '',
};

const emptyDiveDatasetConfig = {
  metadata: {},
  configOwners: { users: [], groups: [] },
  launchConfigs: [],
};

/** Unauthenticated: `user/me` returns null, so the router sends you to /login. */
export const anonymousRoutes: MockRoutes = {
  'GET user/me': null,
  'GET dive_configuration/brand_data': brandData,
  'GET dive_configuration/dive_config': diveConfiguration,
  'GET user/authentication': reply(401, { message: 'not logged in', type: 'access' }),
  'GET oauth/provider': [],
  'GET system/version': { release: '5.0.0' },
  'GET job': [],
  'GET job/queued': { outstanding: 0 },
};

/** Logged in as an admin with a small folder tree. */
export const loggedInRoutes: MockRoutes = {
  ...anonymousRoutes,
  'GET user/me': user,
  'GET user/:id/details': { nFolders: 2 },
  'GET user/:id': user,
  'GET user': [user, {
    ...user, _id: '650000000000000000000002', login: 'annotator', firstName: 'Ann', lastName: 'Otator', admin: false, email: 'ann@example.com',
  }],
  'GET folder/shared-folders': [],
  'GET folder/:id/details': ({ params }: { params: Record<string, string> }) => ({
    nFolders: params.id === homeFolder._id ? childFolders.length : 0,
    nItems: 0,
  }),
  'GET folder/:id/rootpath_or_relative': ({ params }: { params: Record<string, string> }) => (
    params.id === homeFolder._id ? [{ type: 'user', object: user }]
      : [{ type: 'user', object: user }, { type: 'folder', object: homeFolder }]
  ),
  'GET folder/:id/rootpath': ({ params }: { params: Record<string, string> }) => (
    params.id === homeFolder._id ? [{ type: 'user', object: user }]
      : [{ type: 'user', object: user }, { type: 'folder', object: homeFolder }]
  ),
  'GET folder/:id/access': { users: [], groups: [] },
  'GET folder/:id': ({ params }: { params: Record<string, string> }) => {
    const folder = allFolders.find((f) => f._id === params.id);
    return folder ?? reply(404, { message: 'not found', type: 'rest' });
  },
  'GET folder': ({ query }: { query: URLSearchParams }) => {
    const parentId = query.get('parentId');
    if (query.get('parentType') === 'user' && parentId === user._id) return [homeFolder];
    return childFolders.filter((f) => f.parentId === parentId);
  },
  'GET item': [],
  'GET job': [],
  'GET job/typeandstatus/all': { types: [], statuses: [] },
  'GET job/typeandstatus': { types: [], statuses: [] },
  'GET job/queued': { outstanding: 0 },
  'GET job/all': [],
  'GET dive_annotation/labels': [],
  'GET dive_dataset': reply(200, [], { headers: { 'girder-total-count': '0' } }),
  'GET dive_dataset/:id/configuration': emptyDiveDatasetConfig,
  'GET dive_dataset/:id': ({ params }: { params: Record<string, string> }) => {
    const folder = allFolders.find((f) => f._id === params.id);
    return folder ?? reply(404, { message: 'not found', type: 'rest' });
  },
  'GET dive_metadata/:id/metadata_keys': ({ params }: { params: Record<string, string> }) => ({
    _id: params.id,
    created: T,
    root: params.id,
    metadataKeys: {
      site: {
        category: 'categorical', count: 2, unique: 2, set: ['reef-a', 'reef-b'],
      },
      depth: {
        category: 'numerical', count: 2, unique: 2, range: { min: 4, max: 12 },
      },
    },
    unlocked: ['site'],
  }),
  'GET dive_metadata/:id/filter': {
    pageResults: [], totalPages: 0, filtered: 0, count: 0,
  },
  'GET dive_configuration/sam2_configs': {
    celeryQueue: 'celery',
    models: {},
  },
  'GET slicer_cli_web/cli': [{
    _id: '650000000000000000000030',
    name: 'parity-dive-task',
    type: 'slicer_cli_web',
    image: 'ghcr.io/digitalslidearchive/dive-dsa/parity-dive-task:latest',
    description: 'Deterministic DIVE slicer fixture',
  }],
  'GET slicer_cli_web/cli/:id/xml': () => raw(`<?xml version="1.0" encoding="utf-8"?>
<executable>
  <category>DIVE</category>
  <title>Parity Dive Task</title>
  <description>Deterministic DIVE slicer fixture</description>
  <version>1.0</version>
  <parameters>
    <label>IO</label>
    <description>Inputs</description>
    <string>
      <name>note</name>
      <label>Note</label>
      <description>Unused fixture parameter</description>
      <channel>input</channel>
      <default>parity</default>
    </string>
  </parameters>
</executable>
`, 'application/xml'),
  'GET dive_hf_models/config': { source: 'auto' },
  'GET dive_hf_models/repos': [],
  'GET resource/search': { folder: [], user: [], item: [], collection: [] },
};

export const ids = {
  user: user._id,
  home: homeFolder._id,
  survey: childFolders[0]._id,
};
