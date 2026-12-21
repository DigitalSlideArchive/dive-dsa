type GirderModelType = 'item' | 'folder' | 'file' | 'user' | 'collection';

interface GirderModelBase {
  name: string;
  _id: string;
  _modelType: GirderModelType;
  created: string;
  updated: string;
  public: boolean;
  parentId?: string | null;
  meta: {
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

interface GirderModel extends GirderModelBase {
  baseParentType: GirderModelType;
  creatorId: string;
  description: string;
  parentCollection?: string;
}

export type { GirderModelType, GirderModelBase, GirderModel };
