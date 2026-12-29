import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export const HERO_CAMERA = Object.freeze({
  fov: 26,
  azimuthDeg: 38,
  elevationDeg: 27.5,
  distance: 15.8,
  target: Object.freeze([0, 0.25, 0]),
});

export const SNAPSHOT_CAMERA = Object.freeze({
  fov: 26,
  azimuthDeg: 38,
  elevationDeg: 27.5,
  distance: 17.6,
  target: Object.freeze([0.15, -0.40, 0]),
});

const DEG2RAD = Math.PI / 180;

function toVector3(input) {
  if (input instanceof THREE.Vector3) {
    return input.clone();
  }
  if (Array.isArray(input)) {
    return new THREE.Vector3(input[0] || 0, input[1] || 0, input[2] || 0);
  }
  return new THREE.Vector3(input?.x || 0, input?.y || 0, input?.z || 0);
}

/**
 * Projects a world-space point into 2D viewport pixel coordinates.
 * Pure helper usable in Node tests without a DOM or WebGL context.
 */
export function projectWorldToViewport(worldVec3, camera, vpWidth, vpHeight) {
  camera.updateMatrixWorld();
  const projected = toVector3(worldVec3).project(camera);
  const x = (projected.x * 0.5 + 0.5) * vpWidth;
  const y = (-projected.y * 0.5 + 0.5) * vpHeight;
  const ndcZ = projected.z;
  const visible =
    ndcZ >= -1 &&
    ndcZ <= 1 &&
    x >= 0 &&
    x <= vpWidth &&
    y >= 0 &&
    y <= vpHeight;
  return { x, y, ndcZ, visible };
}

export function getFittedHeroDistance(aspect) {
  // Base 21.0 ensures the frontmost square-slab corner (1, 0, -0.55) clears the bottom edge
  // of both 760x296 snapshot and 16:9 desktop frames while leaving room for tree/ruin.
  const baseDistance = Math.max(HERO_CAMERA.distance, 21.0);
  if (!Number.isFinite(aspect) || aspect <= 0 || aspect >= 1.6) {
    return baseDistance;
  }
  return Math.min(85, baseDistance * (1.6 / aspect));
}

/**
 * Creates the calibrated hero PerspectiveCamera and requested-inspection OrbitControls rig.
 */
export function createCameraRig(canvas, { width, height, interactive = true, snapshot = false } = {}) {
  let vpWidth = Math.max(1, Number(width) || 1);
  let vpHeight = Math.max(1, Number(height) || 1);

  const preset = snapshot ? SNAPSHOT_CAMERA : HERO_CAMERA;

  const camera = new THREE.PerspectiveCamera(
    preset.fov,
    vpWidth / vpHeight,
    0.2,
    200
  );

  const defaultTarget = new THREE.Vector3(...preset.target);
  const targetVec = defaultTarget.clone();
  let focusTarget = null;
  let focusActive = false;

  const controls = new OrbitControls(camera, canvas);
  controls.enabled = Boolean(interactive);
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.minPolarAngle = 0.28;
  controls.maxPolarAngle = 1.32;
  controls.minDistance = 8;
  controls.maxDistance = 26;
  controls.autoRotate = false;
  controls.target.copy(targetVec);

  const onControlStart = () => {
    focusActive = false;
  };
  controls.addEventListener('start', onControlStart);

  function setSpherical(azimuthDeg, elevationDeg, distance) {
    focusActive = false;
    focusTarget = null;
    targetVec.copy(defaultTarget);
    const az = azimuthDeg * DEG2RAD;
    const el = elevationDeg * DEG2RAD;
    const cosEl = Math.cos(el);
    camera.position.set(
      targetVec.x + distance * cosEl * Math.sin(az),
      targetVec.y + distance * Math.sin(el),
      targetVec.z + distance * cosEl * Math.cos(az)
    );
    camera.lookAt(targetVec);
    camera.updateMatrixWorld();
    controls.target.copy(targetVec);
    controls.update();
  }

  function focusPoint(worldPos, blend = 0.38) {
    if (!interactive || !worldPos) return;
    const pt = toVector3(worldPos);
    focusTarget = defaultTarget.clone().lerp(pt, blend);
    focusActive = true;
  }

  function clearFocus() {
    if (!interactive) return;
    focusTarget = defaultTarget.clone();
    focusActive = true;
  }

  function update(dt = 0.016, reducedMotion = false) {
    if (focusActive && focusTarget) {
      if (reducedMotion) {
        controls.target.copy(focusTarget);
        focusActive = false;
      } else {
        const clampedDt = Math.max(0, Math.min(0.1, Number(dt) || 0.016));
        const alpha = 1 - Math.exp(-6.5 * clampedDt);
        controls.target.lerp(focusTarget, alpha);
        if (controls.target.distanceToSquared(focusTarget) < 1e-5) {
          controls.target.copy(focusTarget);
          focusActive = false;
        }
      }
    }
    controls.update();
  }

  function updateMaxDistance() {
    const fittedDistance = snapshot ? preset.distance : getFittedHeroDistance(vpWidth / vpHeight);
    controls.maxDistance = Math.max(26, fittedDistance * 1.35);
    return fittedDistance;
  }

  function resetView() {
    const fittedDistance = updateMaxDistance();
    setSpherical(preset.azimuthDeg, preset.elevationDeg, fittedDistance);
  }

  function resize(w, h) {
    vpWidth = Math.max(1, Number(w) || 1);
    vpHeight = Math.max(1, Number(h) || 1);
    camera.aspect = vpWidth / vpHeight;
    camera.updateProjectionMatrix();
    updateMaxDistance();
  }

  function projectToViewport(worldVec3, vpW = vpWidth, vpH = vpHeight) {
    return projectWorldToViewport(worldVec3, camera, vpW, vpH);
  }

  function dispose() {
    controls.removeEventListener('start', onControlStart);
    controls.dispose();
  }

  resetView();

  return {
    camera,
    controls,
    resetView,
    focusPoint,
    clearFocus,
    update,
    resize,
    setSpherical,
    projectToViewport,
    dispose,
  };
}
