export {
  confirmAction,
  confirmDelete,
  confirmSave,
  toastError,
  toastSuccess,
} from '../../lib/confirm';

export type GradeItem = {
  id: number;
  grade: string;
  subject: string;
  topic_count?: number;
};

export type TopicItem = {
  id: number;
  topic: string;
  grade_id: number;
  core_content: string;
  unit_count?: number;
  tip_count?: number;
};

export type TipItem = {
  id: number;
  title: string;
  description: string;
  imagepath: string | null;
  topic_id: number;
  topic_name?: string;
};

export type UnitItem = {
  id: number;
  topic_id: number;
  topic_name?: string;
  contents: string;
  image_count?: number;
  video_count?: number;
};

export type ImageItem = {
  id: number;
  imagepath: string;
  unit_id: number;
};

export type VideoItem = {
  id: number;
  videopath: string;
  unit_id: number;
};

export function formatFileSize(bytes: number) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function fileNameFromPath(pathValue: string) {
  const parts = String(pathValue || '').split(/[/\\]/);
  return parts[parts.length - 1] || pathValue;
}

export function unitOptionLabel(unit: UnitItem, allUnits: UnitItem[]) {
  const siblings = allUnits.filter((u) => u.topic_id === unit.topic_id);
  const order = siblings.findIndex((u) => u.id === unit.id) + 1;
  return `${unit.topic_name || 'Topic'} · Unit ${order || unit.id}`;
}
