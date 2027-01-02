import * as THREE from 'three';

import { projectWorldToViewport } from '../core/camera.js';
import { computeMeadowLayout } from './layout.js';
import { buildTerrain } from './terrain.js';
import { buildLandmarks } from './landmarks.js';
import { buildGrimoires } from './grimoires.js';
import { buildFlora } from './flora.js';
import { buildAmbiance } from './ambiance.js';

function createMoonlitLightingRig() {
  const group = new THREE.Group();
  group.name = 'meadow-lights';

  // Cool-silver directional moonlight key from back-right (matching crescent moon)
  const keyLight = new THREE.DirectionalLight(0xdbe6ff, 1.85);
  keyLight.name = 'moonlight-key';
  keyLight.position.set(8.5, 11.0, -7.5);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.left = -7.5;
  keyLight.shadow.camera.right = 7.5;
  keyLight.shadow.camera.top = 7.0;
  keyLight.shadow.camera.bottom = -7.0;
  keyLight.shadow.camera.near = 1.0;
  keyLight.shadow.camera.far = 35.0;
  keyLight.shadow.bias = -0.0006;
  keyLight.shadow.normalBias = 0.02;
  group.add(keyLight);

  // Twilight hemisphere light keeping shadows luminous indigo-slate
  const hemiLight = new THREE.HemisphereLight(0x8ea4d2, 0x25353a, 1.05);
  hemiLight.name = 'twilight-hemisphere';
  group.add(hemiLight);

  // Warm subtle fill from front-left so leather grimoires and ruins read on all orbit sides
  const fillLight = new THREE.DirectionalLight(0xffe2b0, 0.50);
  fillLight.name = 'warm-fill';
  fillLight.position.set(-7.0, 5.5, 6.5);
  group.add(fillLight);

  return { group, keyLight, hemiLight, fillLight };
}

function getBoxCorners(box) {
  const { min, max } = box;
  return [
    new THREE.Vector3(min.x, min.y, min.z),
    new THREE.Vector3(min.x, min.y, max.z),
    new THREE.Vector3(min.x, max.y, min.z),
    new THREE.Vector3(min.x, max.y, max.z),
    new THREE.Vector3(max.x, min.y, min.z),
    new THREE.Vector3(max.x, min.y, max.z),
    new THREE.Vector3(max.x, max.y, min.z),
    new THREE.Vector3(max.x, max.y, max.z),
  ];
}

function resolveLanternWorldPos(lanternGlow) {
  if (lanternGlow.flameMesh) {
    lanternGlow.flameMesh.updateWorldMatrix(true, false);
    const box = new THREE.Box3().setFromObject(lanternGlow.flameMesh);
    if (!box.isEmpty()) {
      const center = new THREE.Vector3();
      box.getCenter(center);
      if (Number.isFinite(center.x) && Number.isFinite(center.y) && Number.isFinite(center.z)) {
        return center;
      }
    }
    const worldPos = new THREE.Vector3();
    lanternGlow.flameMesh.getWorldPosition(worldPos);
    return worldPos;
  }
  return lanternGlow.pos.clone();
}

/**
 * Builds the complete 3D stroked-toon Grimoire Meadow scene from stats.json.
 */
export async function buildMeadowScene(
  look,
  stats,
  { snapshotMode = false, loadModels = true, baseUrl = './models/' } = {}
) {
  const scene = new THREE.Scene();
  scene.name = 'grimoire-meadow-scene';

  const layout = computeMeadowLayout(stats);
  const lights = createMoonlitLightingRig();
  scene.add(lights.group);

  const terrain = buildTerrain(look, layout);
  scene.add(terrain);

  const landmarks = await buildLandmarks(look, layout, { loadModels, baseUrl, snapshotMode });
  scene.add(landmarks.group);

  const grimoires = buildGrimoires(look, layout);
  scene.add(grimoires.group);

  const flora = buildFlora(look, layout);
  scene.add(flora.group);

  const ambiance = buildAmbiance(look, layout, { snapshotMode });
  scene.add(ambiance.group);

  scene.updateMatrixWorld(true);

  function update(t = 0, reducedMotion = false) {
    grimoires.update?.(t, reducedMotion);
    landmarks.update?.(t, reducedMotion);
    flora.update?.(t, reducedMotion);
    ambiance.update?.(t, reducedMotion);
  }

  function extractSnapshotAnchors(camera, vpW = 760, vpH = 296) {
    scene.updateMatrixWorld(true);
    camera.updateMatrixWorld();

    const lanterns = landmarks.lanternGlows.map((item) => {
      const worldPos = resolveLanternWorldPos(item);
      const proj = projectWorldToViewport(worldPos, camera, vpW, vpH);
      return {
        id: item.id,
        u: item.u,
        v: item.v,
        x: proj.x,
        y: proj.y,
        depth: proj.ndcZ,
        visible: proj.visible,
      };
    });

    const allFireflyAnchors = [
      ...ambiance.fireflyAnchors,
      ...(landmarks.crownFireflyAnchors ?? []),
    ];
    const fireflies = allFireflyAnchors.map((f) => {
      const proj = projectWorldToViewport(f.worldPos, camera, vpW, vpH);
      return {
        id: f.id,
        u: f.u,
        v: f.v,
        x: proj.x,
        y: proj.y,
        scale: f.scale,
        opacity: f.opacity,
        depth: proj.ndcZ,
        visible: proj.visible,
      };
    });

    const entriesByStack = new Map();
    for (const entry of grimoires.bookEntries) {
      const list = entriesByStack.get(entry.stackIndex) ?? [];
      list.push(entry);
      entriesByStack.set(entry.stackIndex, list);
    }

    const bookBoxes = [];
    for (const stack of layout.stacks) {
      const stackEntries = entriesByStack.get(stack.stackIndex);
      if (!stackEntries || stackEntries.length === 0) continue;

      const box = new THREE.Box3();
      for (const entry of stackEntries) {
        box.expandByObject(entry.group);
      }
      if (box.isEmpty()) continue;

      let left = Infinity;
      let top = Infinity;
      let right = -Infinity;
      let bottom = -Infinity;
      for (const corner of getBoxCorners(box)) {
        const proj = projectWorldToViewport(corner, camera, vpW, vpH);
        if (proj.x < left) left = proj.x;
        if (proj.x > right) right = proj.x;
        if (proj.y < top) top = proj.y;
        if (proj.y > bottom) bottom = proj.y;
      }

      bookBoxes.push({
        stackIndex: stack.stackIndex,
        name: `stack-${stack.stackIndex}`,
        count: stackEntries.length,
        left,
        top,
        right,
        bottom,
      });
    }

    const pad = 10 * (vpW / 760);
    const hitsBookBox = (x, y) => {
      for (const box of bookBoxes) {
        if (
          x >= box.left - pad &&
          x <= box.right + pad &&
          y >= box.top - pad &&
          y <= box.bottom + pad
        ) {
          return true;
        }
      }
      return false;
    };

    const rawButterflies = ambiance.butterflyAnchors.map((b) => {
      const proj = projectWorldToViewport(b.worldPos, camera, vpW, vpH);
      return {
        anchor: b,
        proj,
        clear: proj.visible && !hitsBookBox(proj.x, proj.y),
      };
    });

    const occupied2D = [];
    for (const item of rawButterflies) {
      if (item.clear) {
        occupied2D.push({ x: item.proj.x, y: item.proj.y });
      }
    }

    const reserveCandidates = [];
    const activeCount = ambiance.butterflyAnchors.length;
    const pool = Array.isArray(layout.butterflyPool) ? layout.butterflyPool : [];
    for (let i = activeCount; i < pool.length; i++) {
      const c = pool[i];
      const proj = projectWorldToViewport(new THREE.Vector3(c.x, c.y, c.z), camera, vpW, vpH);
      if (proj.visible && !hitsBookBox(proj.x, proj.y)) {
        reserveCandidates.push({ u: c.u, v: c.v, proj, used: false });
      }
    }
    const flowers = Array.isArray(layout.flowers) ? layout.flowers : [];
    for (let i = 0; i < flowers.length; i++) {
      const f = flowers[i];
      const liftY = 0.24 + (i % 5) * 0.05;
      const proj = projectWorldToViewport(new THREE.Vector3(f.x, liftY, f.z), camera, vpW, vpH);
      if (proj.visible && !hitsBookBox(proj.x, proj.y)) {
        reserveCandidates.push({ u: f.u, v: f.v, proj, used: false });
      }
    }

    const pickReserveCandidate = () => {
      const minSeps = [12 * (vpW / 760), 6 * (vpW / 760), 0];
      for (const minSep of minSeps) {
        for (const cand of reserveCandidates) {
          if (cand.used) continue;
          let tooClose = false;
          if (minSep > 0) {
            for (const pt of occupied2D) {
              if (Math.hypot(cand.proj.x - pt.x, cand.proj.y - pt.y) < minSep) {
                tooClose = true;
                break;
              }
            }
          }
          if (!tooClose) {
            cand.used = true;
            occupied2D.push({ x: cand.proj.x, y: cand.proj.y });
            return cand;
          }
        }
      }
      return null;
    };

    const butterflies = rawButterflies.map(({ anchor: b, proj, clear }) => {
      if (clear) {
        return {
          id: b.id,
          u: b.u,
          v: b.v,
          x: proj.x,
          y: proj.y,
          scale: b.scale,
          angle: b.angle,
          pale: b.pale,
          depth: proj.ndcZ,
          visible: proj.visible,
        };
      }
      const replacement = pickReserveCandidate();
      const chosenProj = replacement ? replacement.proj : proj;
      return {
        id: b.id,
        u: replacement ? replacement.u : b.u,
        v: replacement ? replacement.v : b.v,
        x: chosenProj.x,
        y: chosenProj.y,
        scale: b.scale,
        angle: b.angle,
        pale: b.pale,
        depth: chosenProj.ndcZ,
        visible: chosenProj.visible,
      };
    });

    return {
      viewport: { width: vpW, height: vpH },
      lanterns,
      butterflies,
      fireflies,
      bookBoxes,
    };
  }

  function validateScene() {
    let meshCount = 0;
    const nanMeshes = [];

    scene.traverse((obj) => {
      if (!obj.isMesh && !obj.isInstancedMesh) return;
      meshCount += 1;

      const posAttr = obj.geometry?.attributes?.position;
      let valid = true;
      if (posAttr?.array) {
        const arr = posAttr.array;
        for (let i = 0; i < arr.length; i++) {
          if (!Number.isFinite(arr[i])) {
            valid = false;
            break;
          }
        }
      }

      if (valid && obj.isInstancedMesh && obj.instanceMatrix?.array) {
        const matArr = obj.instanceMatrix.array;
        const limit = Math.min(matArr.length, obj.count * 16);
        for (let i = 0; i < limit; i++) {
          if (!Number.isFinite(matArr[i])) {
            valid = false;
            break;
          }
        }
      }

      if (!valid) {
        nanMeshes.push(obj.name || obj.type || 'unnamed-mesh');
      }
    });

    return {
      finiteVertices: nanMeshes.length === 0,
      meshCount,
      bookCount: grimoires.bookEntries.length,
      nanMeshes,
    };
  }

  function dispose() {
    const geometries = new Set();
    scene.traverse((obj) => {
      if (obj.geometry && typeof obj.geometry.dispose === 'function') {
        geometries.add(obj.geometry);
      }
    });
    for (const geom of geometries) {
      geom.dispose();
    }
    scene.clear();
  }

  return {
    scene,
    layout,
    terrain,
    grimoires,
    landmarks,
    flora,
    ambiance,
    lights,
    update,
    extractSnapshotAnchors,
    validateScene,
    dispose,
  };
}
