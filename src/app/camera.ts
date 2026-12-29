// Normalize zoom by total viewport area (against a 1280x720 baseline) instead of width or height alone
// so desktop, ultrawide, and mobile viewports see roughly equal tactical battlefield area.
const REFERENCE_VIEW_AREA = 1280 * 720;

const MIN_CAMERA_ZOOM = 0.25;
const MAX_CAMERA_ZOOM = 4.0;
let activeCameraZoom = 1.0;

export function clampCameraZoom(zoom: unknown): number {
  if (typeof zoom !== 'number' || !Number.isFinite(zoom)) return 1.0;
  return Math.round(Math.max(MIN_CAMERA_ZOOM, Math.min(MAX_CAMERA_ZOOM, zoom)) * 100) / 100;
}

export function setActiveCameraZoom(zoom: number): void {
  activeCameraZoom = clampCameraZoom(zoom);
}

export function getActiveCameraZoom(): number {
  return activeCameraZoom;
}

export function getGameScale(viewW: number, viewH: number, cameraZoom: number = activeCameraZoom) {
  const viewArea = Math.max(1, viewW) * Math.max(1, viewH);
  return Math.sqrt(viewArea / REFERENCE_VIEW_AREA) * clampCameraZoom(cameraZoom);
}

/** Converts screen-space pointer coordinates into world coordinates centered around (camX, camY). */
export function screenToWorld(
  screenX: number,
  screenY: number,
  camX: number,
  camY: number,
  viewW: number,
  viewH: number
) {
  const scale = getGameScale(viewW, viewH);
  return {
    x: camX + (screenX - viewW / 2) / scale,
    y: camY + (screenY - viewH / 2) / scale,
  };
}

/** Converts world coordinates into screen-space coordinates centered around (camX, camY). */
export function worldToScreen(
  worldX: number,
  worldY: number,
  camX: number,
  camY: number,
  viewW: number,
  viewH: number
) {
  const scale = getGameScale(viewW, viewH);
  return {
    x: (worldX - camX) * scale + viewW / 2,
    y: (worldY - camY) * scale + viewH / 2,
  };
}
