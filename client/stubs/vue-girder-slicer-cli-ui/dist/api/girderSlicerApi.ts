export interface JobResponse {
  _id: string;
  _original_name: string;
  celeryTaskId: string;
  title: string;
  type: string;
}

export interface SlicerTask {
  _id: string;
  description: string;
  image: string;
  name: string;
  type: string;
}
