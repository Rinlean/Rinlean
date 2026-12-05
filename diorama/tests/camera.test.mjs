import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

import { HERO_CAMERA, SNAPSHOT_CAMERA, getFittedHeroDistance, projectWorldToViewport } from '../src/core/camera.js';
import { SLAB, RUIN_SITE, TREE_SITE, uvToWorld } from '../src/scene/layout.js';

function makeHeroPerspectiveCamera(width, height, snapshot = false) {
  const preset = snapshot ? SNAPSHOT_CAMERA : HERO_CAMERA;
  const camera = new THREE.PerspectiveCamera(preset.fov, width / height, 0.2, 200);
  const az = (preset.azimuthDeg * Math.PI) / 180;
  const el = (preset.elevationDeg * Math.PI) / 180;
  const dist = snapshot ? preset.distance : getFittedHeroDistance(width / height);
  const [tx, ty, tz] = preset.target;
  camera.position.set(
    tx + dist * Math.cos(el) * Math.sin(az),
    ty + dist * Math.sin(el),
    tz + dist * Math.cos(el) * Math.cos(az)
  );
  camera.lookAt(tx, ty, tz);
  camera.updateMatrixWorld();
  return camera;
}

test('test_HERO_CAMERA_constants_match_contract', () => {
  assert.deepEqual(HERO_CAMERA, {
    fov: 26,
    azimuthDeg: 38,
    elevationDeg: 27.5,
    distance: 15.8,
    target: [0, 0.25, 0],
  });
});

test('test_projectWorldToViewport_frames_slab_and_landmarks_in_snapshot_desktop_and_mobile', () => {
  const viewports = [
    { name: 'snapshot-760x296', width: 760, height: 296, snapshot: true },
    { name: 'desktop-1280x720', width: 1280, height: 720, snapshot: false },
    { name: 'mobile-390x844', width: 390, height: 844, snapshot: false },
  ];

  const keyPoints = [
    { label: 'corner-00-bottom', vec: uvToWorld(0, 0, -SLAB.height) },
    { label: 'corner-10-bottom', vec: uvToWorld(1, 0, -SLAB.height) },
    { label: 'corner-01-bottom', vec: uvToWorld(0, 1, -SLAB.height) },
    { label: 'corner-11-bottom', vec: uvToWorld(1, 1, -SLAB.height) },
    { label: 'corner-00-top', vec: uvToWorld(0, 0, 0) },
    { label: 'corner-10-top', vec: uvToWorld(1, 0, 0) },
    { label: 'corner-01-top', vec: uvToWorld(0, 1, 0) },
    { label: 'corner-11-top', vec: uvToWorld(1, 1, 0) },
    { label: 'tree-top', vec: uvToWorld(TREE_SITE[0], TREE_SITE[1], 2.47) },
    { label: 'ruin-top', vec: uvToWorld(RUIN_SITE[0], RUIN_SITE[1], 1.92) },
  ];

  for (const vp of viewports) {
    const cam = makeHeroPerspectiveCamera(vp.width, vp.height, vp.snapshot);
    for (const pt of keyPoints) {
      const res = projectWorldToViewport(pt.vec, cam, vp.width, vp.height);
      assert.ok(Number.isFinite(res.x) && Number.isFinite(res.y) && Number.isFinite(res.ndcZ));
      assert.equal(
        res.visible,
        true,
        `${pt.label} should be visible in ${vp.name}, got (${res.x.toFixed(1)}, ${res.y.toFixed(1)})`
      );
      assert.ok(
        res.x >= 0 && res.x <= vp.width && res.y >= 0 && res.y <= vp.height,
        `${pt.label} out of bounds in ${vp.name}: (${res.x.toFixed(1)}, ${res.y.toFixed(1)})`
      );
    }
  }

  const mobileDist = getFittedHeroDistance(390 / 844);
  assert.ok(
    mobileDist > 60 && mobileDist <= 85,
    `mobile portrait distance should pull back smoothly, got ${mobileDist}`
  );
});
