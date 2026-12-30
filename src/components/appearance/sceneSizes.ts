import type { PreviewId } from '../../i18n/displaySettings'

/** Virtual viewport per preview scene (CSS px); frames are scaled down to fit. */
export const SCENE_SIZE: Record<PreviewId, { width: number; height: number }> = {
  dashboard: { width: 1280, height: 860 },
  kanban: { width: 1180, height: 700 },
  card: { width: 1080, height: 780 },
  sidebar: { width: 780, height: 560 },
}
