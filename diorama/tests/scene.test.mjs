import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

import { setToonOutline } from '../src/core/stroked-toon.js';
import { HERO_CAMERA, getFittedHeroDistance } from '../src/core/camera.js';
import { computeMeadowLayout } from '../src/scene/layout.js';
import { BOOK_PALETTE, buildGrimoires } from '../src/scene/grimoires.js';
import { MODEL_UNIT_SCALE, adaptImportedModelToToon } from '../src/scene/landmarks.js';
import { buildMeadowScene } from '../src/scene/buildScene.js';
import { safeHttpUrl } from '../src/ui/inspector.js';

function createMockLook() {
  const materials = new Set();
  return {
    preset: 'stroked-toon',
    toon(color, { outline = true, stroke = 0.0032, ...options } = {}) {
      const mat = new THREE.MeshToonMaterial({ color, ...options });
      setToonOutline(mat, outline, stroke);
      materials.add(mat);
      return mat;
    },
    flat(color, options = {}) {
      const mat = new THREE.MeshBasicMaterial({ color, ...options });
      setToonOutline(mat, false);
      materials.add(mat);
      return mat;
    },
    dispose() {
      for (const mat of materials) mat.dispose();
      materials.clear();
    },
  };
}

function makeHeroCamera(width, height) {
  const camera = new THREE.PerspectiveCamera(HERO_CAMERA.fov, width / height, 0.2, 200);
  const az = (HERO_CAMERA.azimuthDeg * Math.PI) / 180;
  const el = (HERO_CAMERA.elevationDeg * Math.PI) / 180;
  const dist = getFittedHeroDistance(width / height);
  const [tx, ty, tz] = HERO_CAMERA.target;
  camera.position.set(
    tx + dist * Math.cos(el) * Math.sin(az),
    ty + dist * Math.sin(el),
    tz + dist * Math.cos(el) * Math.cos(az)
  );
  camera.lookAt(tx, ty, tz);
  camera.updateMatrixWorld();
  return camera;
}

function makeSampleRepos(count) {
  return Array.from({ length: count }, (_, i) => ({
    name: `repo-${i}`,
    full_name: `Rinlean/repo-${i}`,
    url: `https://github.com/Rinlean/repo-${i}`,
    homepage: i % 3 === 0 ? `https://rinlean.github.io/repo-${i}/` : '',
    description: `Sample repository ${i}`,
    language: ['Python', 'Rust', 'JavaScript', 'Java'][i % 4],
    stars: i % 5,
    commits: (i + 1) * 7,
    fork: false,
    pushed_at: '2026-12-05T15:00:00Z',
  }));
}

test('test_grimoire_builder_creates_valid_geometry_and_repo_userdata', () => {
  assert.equal(BOOK_PALETTE.length, 6);
  const look = createMockLook();
  const stats = {
    totals: { repos: 11, commits: 271, pulls: 29, stars: 2 },
    repos: makeSampleRepos(11),
  };
  const layout = computeMeadowLayout(stats);
  const grimoires = buildGrimoires(look, layout);

  assert.equal(grimoires.bookEntries.length, 11);
  grimoires.group.updateMatrixWorld(true);

  for (const entry of grimoires.bookEntries) {
    assert.ok(entry.hitMeshes.length > 0, `book ${entry.id} must have hitMeshes`);
    for (const mesh of entry.hitMeshes) {
      const pos = mesh.geometry?.attributes?.position;
      assert.ok(pos && pos.count > 0, `book mesh in ${entry.id} must have positions`);
      for (let i = 0; i < pos.array.length; i++) {
        assert.ok(Number.isFinite(pos.array[i]), `non-finite vertex in ${entry.id}`);
      }
      assert.equal(mesh.userData.bookId, entry.id);
      assert.equal(mesh.userData.repo?.url, entry.repo.url);
    }
  }

  // Ruined library shelf sits cleanly on ground at y = 0
  const shelfMeshGroup = grimoires.group.getObjectByName('ruined-library-shelf');
  assert.ok(shelfMeshGroup, 'expected ruined-library-shelf group');
  const shelfBox = new THREE.Box3().setFromObject(shelfMeshGroup);
  assert.ok(shelfBox.min.y >= -0.005 && shelfBox.min.y <= 0.005, `expected shelf minY ~ 0, got ${shelfBox.min.y}`);

  // Every upright shelf book exposes spine, emblem, clasps, and ornate front & back grimoire covers
  const shelfBooks = grimoires.bookEntries.filter((b) => b.stackIndex === 0);
  assert.equal(shelfBooks.length, 11);
  for (const entry of shelfBooks) {
    const spine = entry.group.getObjectByName(`${entry.id}-spine`);
    assert.ok(spine, `book ${entry.id} must include a spine mesh`);
    assert.ok(spine.position.z > 0, `book ${entry.id} spine should face +Z front of shelf`);
    assert.ok(entry.group.getObjectByName(`${entry.id}-emblem-outer`), 'missing spine outer emblem');
    assert.ok(entry.group.getObjectByName(`${entry.id}-emblem-inner`), 'missing spine inner jewel');
    assert.ok(entry.group.getObjectByName(`${entry.id}-clasp-0`), 'missing fore-edge clasp 0');
    assert.ok(entry.group.getObjectByName(`${entry.id}-clasp-1`), 'missing fore-edge clasp 1');
    assert.ok(entry.group.getObjectByName(`${entry.id}-front-cover-panel`), 'missing ornate front cover panel');
    assert.ok(entry.group.getObjectByName(`${entry.id}-front-emblem-ring`), 'missing ornate front cover medallion');
    assert.ok(entry.group.getObjectByName(`${entry.id}-front-corner-0`), 'missing ornate front corner bracket');
    assert.ok(entry.group.getObjectByName(`${entry.id}-back-cover-panel`), 'missing ornate back cover panel');
    assert.ok(entry.group.getObjectByName(`${entry.id}-back-emblem-ring`), 'missing ornate back cover medallion');
  }

  // Hover & select pull upright shelf books cleanly forward without mutating sibling books
  const bookA = shelfBooks[0];
  const bookB = shelfBooks[1];
  const initialAPos = bookA.group.position.clone();
  const initialBPos = bookB.group.position.clone();
  const siblingMaterials = bookB.hitMeshes.map((m) => m.material);
  const initialSibEmissive = siblingMaterials.map((m) => m.emissive?.getHex?.() ?? 0);

  bookA.setHover(true, { immediate: true });
  assert.ok(
    Math.hypot(bookA.group.position.x - initialAPos.x, bookA.group.position.z - initialAPos.z) > 0.10,
    'hovering a shelf book should pull it forward'
  );
  assert.ok(Math.abs(bookA.group.position.y - initialAPos.y) < 1e-6);
  assert.equal(bookB.group.position.distanceTo(initialBPos), 0);

  bookA.setSelected(true, { immediate: true });
  assert.ok(
    Math.hypot(bookA.group.position.x - initialAPos.x, bookA.group.position.z - initialAPos.z) > 0.22,
    'selecting a shelf book should pull it further forward'
  );
  assert.equal(bookB.group.position.distanceTo(initialBPos), 0);
  siblingMaterials.forEach((m, idx) => {
    assert.equal(m.emissive?.getHex?.() ?? 0, initialSibEmissive[idx]);
  });

  bookA.setSelected(false, { immediate: true });
  bookA.setHover(false, { immediate: true });
  assert.ok(bookA.group.position.distanceTo(initialAPos) < 1e-6);

  look.dispose();
});

test('test_projection_maps_known_world_points_inside_svg_viewport', async () => {
  const look = createMockLook();
  const stats = {
    totals: { repos: 22, commits: 1200, pulls: 180, stars: 16 },
    repos: makeSampleRepos(22),
  };

  const built = await buildMeadowScene(look, stats, { loadModels: false, snapshotMode: false });
  const validation = built.validateScene();
  assert.equal(validation.finiteVertices, true, `unexpected NaN meshes: ${validation.nanMeshes.join(', ')}`);
  assert.equal(validation.bookCount, 22);

  const camera = makeHeroCamera(760, 296);
  const anchors = built.extractSnapshotAnchors(camera, 760, 296);

  assert.deepEqual(anchors.viewport, { width: 760, height: 296 });
  assert.ok(anchors.lanterns.length > 0, 'expected active lanterns');
  assert.ok(anchors.bookBoxes.length > 0, 'expected active book boxes');

  for (const lantern of anchors.lanterns) {
    assert.ok(Number.isFinite(lantern.x) && Number.isFinite(lantern.y));
    assert.ok(
      lantern.x >= 0 && lantern.x <= 760 && lantern.y >= 0 && lantern.y <= 296,
      `lantern ${lantern.id} projected outside viewport: (${lantern.x}, ${lantern.y})`
    );
  }

  for (const box of anchors.bookBoxes) {
    assert.ok(box.left < box.right && box.top < box.bottom, `degenerate bookBox ${box.name}`);
    assert.ok(
      box.left >= 0 && box.right <= 760 && box.top >= 0 && box.bottom <= 296,
      `bookBox ${box.name} projected outside viewport: [${box.left}, ${box.top}, ${box.right}, ${box.bottom}]`
    );
  }

  built.dispose();
  look.dispose();
});

test('test_snapshot_mode_hides_live_butterflies_and_fireflies_while_exporting_anchors', async () => {
  const lookA = createMockLook();
  const lookB = createMockLook();
  const stats = {
    totals: { repos: 11, commits: 450, pulls: 65, stars: 24 },
    repos: makeSampleRepos(11),
  };

  const live = await buildMeadowScene(lookA, stats, { loadModels: false, snapshotMode: false });
  const snap = await buildMeadowScene(lookB, stats, { loadModels: false, snapshotMode: true });

  assert.equal(live.ambiance.group.visible, true);
  assert.equal(snap.ambiance.group.visible, false);

  const camera = makeHeroCamera(760, 296);
  const snapAnchors = snap.extractSnapshotAnchors(camera, 760, 296);

  assert.ok(snap.layout.butterflies.length > 0);
  assert.ok(snap.layout.fireflies.length > 0);
  assert.equal(snapAnchors.butterflies.length, snap.layout.butterflies.length);
  assert.equal(snapAnchors.fireflies.length, snap.layout.fireflies.length);

  for (const b of snapAnchors.butterflies) {
    assert.ok(Number.isFinite(b.x) && Number.isFinite(b.y) && Number.isFinite(b.scale));
  }
  for (const f of snapAnchors.fireflies) {
    assert.ok(Number.isFinite(f.x) && Number.isFinite(f.y) && Number.isFinite(f.scale));
  }

  live.dispose();
  snap.dispose();
  lookA.dispose();
  lookB.dispose();
});

test('test_extreme_stats_scene_builds_with_zero_nans', async () => {
  const look = createMockLook();
  const stats = {
    totals: { repos: 92, commits: 122783, pulls: 63692, stars: 326787 },
    repos: makeSampleRepos(92),
  };

  const built = await buildMeadowScene(look, stats, { loadModels: false, snapshotMode: false });
  const validation = built.validateScene();

  assert.equal(validation.finiteVertices, true, `NaN meshes: ${validation.nanMeshes.join(', ')}`);
  assert.equal(validation.bookCount, 76);
  assert.ok(validation.meshCount > 0);

  // Deterministic update & reducedMotion calls must not produce NaNs
  built.update(0, false);
  built.update(2.5, false);
  built.update(2.5, true);
  assert.equal(built.validateScene().finiteVertices, true);

  built.dispose();
  look.dispose();
});

test('test_adaptImportedModelToToon_preserves_vertex_colors_and_emissive_nodes', () => {
  const look = createMockLook();
  const root = new THREE.Group();

  const bodyGeom = new THREE.BoxGeometry(1, 1, 1);
  const count = bodyGeom.attributes.position.count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    colors[i * 3 + 0] = 0.21;
    colors[i * 3 + 1] = 0.26;
    colors[i * 3 + 2] = 0.10;
  }
  bodyGeom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const bodyMesh = new THREE.Mesh(bodyGeom, new THREE.MeshStandardMaterial());
  bodyMesh.name = 'foliage';
  root.add(bodyMesh);

  const glassMesh = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), new THREE.MeshStandardMaterial());
  glassMesh.name = 'glass';
  root.add(glassMesh);

  const adapted = adaptImportedModelToToon(root, look, {
    retintMap: 'bush',
    outline: true,
    stroke: 0.0024,
    emissiveNodes: { glass: { color: 0xffe7a6, opacity: 0.55 } },
  });

  assert.ok(adapted instanceof THREE.Group);
  assert.equal(bodyMesh.material.isMeshToonMaterial, true);
  assert.equal(bodyMesh.material.vertexColors, true);
  assert.equal(bodyMesh.material.userData.outlineParameters.visible, true);
  assert.equal(bodyMesh.castShadow, true);
  assert.equal(bodyMesh.receiveShadow, true);

  assert.equal(glassMesh.material.isMeshBasicMaterial, true);
  assert.equal(glassMesh.material.userData.outlineParameters.visible, false);

  look.dispose();
});

test('test_bundled_glb_models_adapt_to_stroked_toon_and_rest_on_ground', async () => {
  const look = createMockLook();
  const loader = new GLTFLoader();
  const modelsDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../public/models');

  for (const role of ['ruin', 'tree', 'bush', 'lantern']) {
    const buf = readFileSync(path.join(modelsDir, `${role}.glb`));
    const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
    const gltf = await new Promise((resolve, reject) => loader.parse(ab, '', resolve, reject));
    const adapted = adaptImportedModelToToon(gltf.scene, look, {
      retintMap: role,
      outline: true,
      stroke: role === 'ruin' || role === 'tree' ? 0.0032 : 0.0024,
      emissiveNodes: role === 'lantern'
        ? {
            glass: { color: 0xffe7a6, transparent: true, opacity: 0.54 },
            flames: { color: 0xfff9e2 },
          }
        : {},
    });
    adapted.scale.setScalar(MODEL_UNIT_SCALE);
    adapted.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(adapted);
    assert.ok(box.min.y >= -0.005 && box.min.y <= 0.005, `${role}.glb minY should rest at 0, got ${box.min.y}`);

    if (role === 'lantern') {
      const glass = adapted.getObjectByName('glass');
      const flames = adapted.getObjectByName('flames');
      assert.ok(glass && flames, 'lantern.glb must expose glass and flames nodes');
      assert.equal(glass.material.userData.outlineParameters.visible, false);
      assert.equal(flames.material.userData.outlineParameters.visible, false);

      // Flames geometry must be recentered around local origin so scaling pulses in place
      flames.geometry.computeBoundingBox();
      const localCenter = new THREE.Vector3();
      flames.geometry.boundingBox.getCenter(localCenter);
      assert.ok(
        localCenter.length() < 1e-5,
        `lantern.glb flames geometry should be centered at origin, got (${localCenter.toArray().join(', ')})`
      );

      // Scaling flames must not shift its world center (no vertical bobbing off the wick)
      adapted.updateMatrixWorld(true);
      const centerBefore = new THREE.Vector3();
      new THREE.Box3().setFromObject(flames).getCenter(centerBefore);
      flames.scale.set(1.15, 1.35, 1.15);
      adapted.updateMatrixWorld(true);
      const centerAfter = new THREE.Vector3();
      new THREE.Box3().setFromObject(flames).getCenter(centerAfter);
      assert.ok(
        centerBefore.distanceTo(centerAfter) < 1e-5,
        `scaling recentered flames shifted world center by ${centerBefore.distanceTo(centerAfter)}`
      );
      flames.scale.set(1, 1, 1);
    }
  }

  look.dispose();
});

test('test_lantern_ground_pools_clear_dirt_trails_and_flame_update_preserves_scale', async () => {
  const look = createMockLook();
  const stats = {
    totals: { repos: 11, commits: 400, pulls: 180, stars: 8 },
    repos: makeSampleRepos(11),
  };
  const built = await buildMeadowScene(look, stats, { loadModels: false, snapshotMode: false });

  // Measure highest trail ribbon Y in terrain
  built.scene.updateMatrixWorld(true);
  const trailsGroup = built.terrain.getObjectByName('meadow-trails');
  assert.ok(trailsGroup, 'expected meadow-trails group');
  const trailMaxY = new THREE.Box3().setFromObject(trailsGroup).max.y;

  assert.ok(built.landmarks.lanternGlows.length > 0, 'expected active lanterns');

  for (const glow of built.landmarks.lanternGlows) {
    const outer = glow.poolMesh.getObjectByName('lantern-pool-outer');
    const inner = glow.poolMesh.getObjectByName('lantern-pool-inner');
    assert.ok(outer && inner, `lantern ${glow.id} must have outer and inner ground pool discs`);
    assert.ok(
      outer.position.y > trailMaxY,
      `outer pool y (${outer.position.y}) must sit above dirt trail maxY (${trailMaxY})`
    );
    assert.ok(
      inner.position.y > outer.position.y && inner.position.y < 0.045,
      `inner pool y (${inner.position.y}) must sit above outer (${outer.position.y}) and below stepping-stone tops`
    );
  }

  // Fallback flame scale must be preserved across update(0), update(t), and reducedMotion
  const firstGlow = built.landmarks.lanternGlows[0];
  const initialScale = firstGlow.flameMesh.scale.clone();
  assert.ok(Math.abs(initialScale.x - 0.85) < 1e-6 && Math.abs(initialScale.y - 1.35) < 1e-6);

  built.update(0, false);
  assert.ok(
    firstGlow.flameMesh.scale.distanceTo(initialScale) < 1e-6,
    `update(0) altered initial flame scale: got ${firstGlow.flameMesh.scale.toArray()}`
  );

  built.update(1.7, false);
  assert.ok(
    firstGlow.flameMesh.scale.y > firstGlow.flameMesh.scale.x * 1.35,
    `animated flame lost elongated aspect ratio: ${firstGlow.flameMesh.scale.toArray()}`
  );

  built.update(1.7, true);
  assert.ok(
    firstGlow.flameMesh.scale.distanceTo(initialScale) < 1e-6,
    `reducedMotion update did not restore initial flame scale: got ${firstGlow.flameMesh.scale.toArray()}`
  );

  built.dispose();
  look.dispose();
});

test('test_zero_stats_scene_builds_cleanly', async () => {
  const look = createMockLook();
  const built = await buildMeadowScene(
    look,
    { totals: { repos: 0, commits: 0, pulls: 0, stars: 0 }, repos: [] },
    { loadModels: false, snapshotMode: true }
  );

  const validation = built.validateScene();
  assert.equal(validation.finiteVertices, true);
  assert.equal(validation.bookCount, 0);

  const camera = makeHeroCamera(760, 296);
  const anchors = built.extractSnapshotAnchors(camera, 760, 296);
  assert.equal(anchors.lanterns.length, 0);
  assert.equal(anchors.butterflies.length, 0);
  assert.equal(anchors.fireflies.length, 0);
  assert.equal(anchors.bookBoxes.length, 0);

  built.update(0, false);
  built.update(1.2, true);
  built.dispose();
  look.dispose();
});

test('test_snapshot_butterflies_clear_padded_book_boxes_for_normal_and_extreme_stats', async () => {
  const cases = [
    {
      name: 'current-profile-stats',
      stats: {
        totals: { repos: 11, commits: 271, pulls: 29, stars: 2 },
        repos: makeSampleRepos(11),
      },
    },
    {
      name: 'mid-stats',
      stats: {
        totals: { repos: 22, commits: 1200, pulls: 180, stars: 24 },
        repos: makeSampleRepos(22),
      },
    },
    {
      name: 'extreme-stats',
      stats: {
        totals: { repos: 92, commits: 122783, pulls: 63692, stars: 326787 },
        repos: makeSampleRepos(92),
      },
    },
  ];

  const vpW = 760;
  const vpH = 296;
  const pad = 10 * (vpW / 760);
  const camera = makeHeroCamera(vpW, vpH);

  for (const tc of cases) {
    const look = createMockLook();
    const built = await buildMeadowScene(look, tc.stats, { loadModels: false, snapshotMode: true });
    const anchors = built.extractSnapshotAnchors(camera, vpW, vpH);

    assert.equal(
      anchors.butterflies.length,
      built.layout.butterflies.length,
      `${tc.name}: expected butterfly count to be preserved`
    );
    assert.ok(anchors.bookBoxes.length > 0, `${tc.name}: expected active bookBoxes`);

    for (const b of anchors.butterflies) {
      assert.equal(
        b.visible,
        true,
        `${tc.name}: butterfly ${b.id} must be visible in viewport, got (${b.x}, ${b.y})`
      );
      for (const box of anchors.bookBoxes) {
        const insidePadded =
          b.x >= box.left - pad &&
          b.x <= box.right + pad &&
          b.y >= box.top - pad &&
          b.y <= box.bottom + pad;
        assert.equal(
          insidePadded,
          false,
          `${tc.name}: ${b.id} at (${b.x.toFixed(1)}, ${b.y.toFixed(1)}) overlaps padded ${box.name} [${box.left.toFixed(1)}, ${box.top.toFixed(1)}, ${box.right.toFixed(1)}, ${box.bottom.toFixed(1)}]`
        );
      }
    }

    built.dispose();
    look.dispose();
  }
});

test('test_safeHttpUrl_accepts_only_explicit_http_and_https_urls', () => {
  assert.equal(safeHttpUrl('https://github.com/Rinlean/Rinlean'), 'https://github.com/Rinlean/Rinlean');
  assert.equal(safeHttpUrl('  http://example.com/demo  '), 'http://example.com/demo');
  assert.equal(safeHttpUrl('my-app.com'), null);
  assert.equal(safeHttpUrl('/relative/path'), null);
  assert.equal(safeHttpUrl('//evil.example/path'), null);
  assert.equal(safeHttpUrl('javascript:alert(1)'), null);
  assert.equal(safeHttpUrl('data:text/html,hi'), null);
  assert.equal(safeHttpUrl(''), null);
  assert.equal(safeHttpUrl(null), null);
});

test('test_ruin_house_debris_stays_grounded_and_within_slab_bounds', async () => {
  const look = createMockLook();
  const stats = {
    totals: { repos: 11, commits: 271, pulls: 29, stars: 2 },
    repos: makeSampleRepos(11),
  };
  const built = await buildMeadowScene(look, stats, { snapshotMode: false, loadModels: false });
  built.scene.updateMatrixWorld(true);

  const debris = built.scene.getObjectByName('ruin-house-debris');
  assert.ok(debris, 'expected ruin-house-debris group inside ruin-compound');
  assert.ok(debris.children.length >= 20, `expected rich cottage debris pieces, got ${debris.children.length}`);

  const box = new THREE.Box3().setFromObject(debris);
  assert.ok(box.min.y >= -0.015, `ruin debris sank below slab: minY=${box.min.y.toFixed(4)}`);
  assert.ok(box.min.x >= -4.05 && box.max.x <= 4.05, `ruin debris X out of slab: [${box.min.x.toFixed(2)}, ${box.max.x.toFixed(2)}]`);
  assert.ok(box.min.z >= -4.05 && box.max.z <= 4.05, `ruin debris Z out of slab: [${box.min.z.toFixed(2)}, ${box.max.z.toFixed(2)}]`);

  // Himmel's sword in stone inside ruins & Frieren's staff leaning on oak tree
  const sword = built.scene.getObjectByName('himmel-sword-in-stone');
  const staff = built.scene.getObjectByName('frieren-staff');
  assert.ok(sword, 'expected himmel-sword-in-stone inside ruin-compound');
  assert.ok(staff, 'expected frieren-staff inside tree-compound');

  const swordBox = new THREE.Box3().setFromObject(sword);
  const staffBox = new THREE.Box3().setFromObject(staff);
  assert.ok(swordBox.min.y >= -0.005, `sword sank below slab: minY=${swordBox.min.y.toFixed(4)}`);
  assert.ok(staffBox.min.y >= -0.005, `staff sank below slab: minY=${staffBox.min.y.toFixed(4)}`);

  // Sword height (~0.73) should be proportionally shorter than Frieren's staff (~0.85..0.95)
  const swordH = swordBox.max.y - swordBox.min.y;
  const staffH = staffBox.max.y - staffBox.min.y;
  assert.ok(
    swordH > 0.55 && swordH < staffH && staffH < 1.15,
    `expected proportional relic heights (sword < staff < canopy), got sword=${swordH.toFixed(3)}, staff=${staffH.toFixed(3)}`
  );

  // Staff must lean inward toward the oak trunk (upper shaft closer to trunk center than base ferrule)
  const baseRadius = Math.hypot(staff.position.x, staff.position.z);
  const upperLocal = new THREE.Vector3(0, 1.45, 0).applyMatrix4(staff.matrix);
  const upperRadius = Math.hypot(upperLocal.x, upperLocal.z);
  assert.ok(
    upperRadius < baseRadius && upperRadius <= 0.25,
    `expected staff shaft to lean flush against oak trunk (r <= 0.25), got baseR=${baseRadius.toFixed(3)}, upperR=${upperRadius.toFixed(3)}`
  );

  // Blue moon-flowers surround the oak tree & staff base even at moderate commit counts
  const treeW = { x: (0.85 - 0.5) * 8.0, z: (0.5 - 0.86) * 8.0 };
  const nearTreeFlowers = built.layout.flowers.filter(
    (f) => Math.hypot(f.x - treeW.x, f.z - treeW.z) < 1.15
  );
  assert.ok(
    nearTreeFlowers.length >= 12,
    `expected blue moon-flowers clustered around tree & staff, got ${nearTreeFlowers.length}`
  );

  built.dispose();
  look.dispose();
});

test('test_living_profile_oak_growth_tiers_staff_contact_and_click_target', async () => {
  const tierCases = [
    { commits: 5, botCommits: 0, expScale: 0.78, vine: false, blossoms: false, fireflies: false },
    { commits: 41, botCommits: 0, expScale: 0.90, vine: false, blossoms: false, fireflies: false },
    { commits: 43, botCommits: 63, expScale: 1.00, vine: false, blossoms: false, fireflies: false },
    { commits: 43, botCommits: 120, expScale: 1.07, vine: true, blossoms: false, fireflies: false },
    { commits: 100, botCommits: 350, expScale: 1.12, vine: true, blossoms: true, fireflies: false },
    { commits: 300, botCommits: 700, expScale: 1.15, vine: true, blossoms: true, fireflies: true },
  ];

  for (const tc of tierCases) {
    const look = createMockLook();
    const stats = {
      username: 'Rinlean',
      totals: { repos: 6, commits: 400, pulls: 52, stars: 3 },
      repos: [
        {
          name: 'Rinlean',
          full_name: 'Rinlean/Rinlean',
          url: 'https://github.com/Rinlean/Rinlean',
          homepage: '',
          description: '',
          language: 'JavaScript',
          stars: 0,
          commits: tc.commits,
          bot_commits: tc.botCommits,
          fork: false,
          pushed_at: '2026-12-31T00:00:00Z',
        },
        ...makeSampleRepos(5),
      ],
    };

    const built = await buildMeadowScene(look, stats, { loadModels: false, snapshotMode: false });
    built.scene.updateMatrixWorld(true);

    // Profile repo is off the shelf; 5 other repos remain
    assert.equal(built.grimoires.bookEntries.length, 5);
    assert.equal(built.layout.oak.scale, tc.expScale);

    const treeMain = built.scene.getObjectByName('tree-main');
    assert.ok(treeMain, 'expected tree-main');
    assert.ok(Math.abs(treeMain.scale.x - tc.expScale) < 1e-6);

    assert.equal(Boolean(built.scene.getObjectByName('oak-climbing-vine')), tc.vine);
    assert.equal(Boolean(built.scene.getObjectByName('oak-moon-blossoms')), tc.blossoms);
    const twinkles = built.scene.getObjectByName('oak-clickable-twinkles');
    assert.ok(twinkles && twinkles.visible === true && twinkles.children.length >= 6, 'expected live clickable oak twinkles');
    const crownFireflies = built.scene.getObjectByName('oak-crown-fireflies');
    assert.equal(Boolean(crownFireflies), tc.fireflies);
    if (crownFireflies) {
      assert.equal(crownFireflies.visible, true);
      assert.ok(built.landmarks.crownFireflyAnchors.length > 0);
    }

    // Frieren's staff stays grounded & flush against oak bark at every scale tier
    const staff = built.scene.getObjectByName('frieren-staff');
    const staffBox = new THREE.Box3().setFromObject(staff);
    assert.ok(staffBox.min.y >= -0.005, `tier ${tc.expScale}: staff sank below ground`);
    const baseRadius = Math.hypot(staff.position.x, staff.position.z);
    const upperLocal = new THREE.Vector3(0, 1.45, 0).applyMatrix4(staff.matrix);
    const upperRadius = Math.hypot(upperLocal.x, upperLocal.z);
    assert.ok(
      upperRadius < baseRadius && upperRadius <= 0.25,
      `tier ${tc.expScale}: staff not flush with bark (baseR=${baseRadius.toFixed(3)}, upperR=${upperRadius.toFixed(3)})`
    );

    // Oak click/hover entry works cleanly
    const oakEntry = built.landmarks.oakEntry;
    assert.ok(oakEntry && oakEntry.hitMeshes.length > 0, 'expected clickable oakEntry');
    oakEntry.setHover(true);
    oakEntry.setSelected(true);
    oakEntry.setSelected(false);
    oakEntry.setHover(false);

    built.update(0, false);
    built.update(1.5, false);
    built.update(1.5, true);
    assert.equal(built.validateScene().finiteVertices, true);

    built.dispose();
    look.dispose();
  }

  // Snapshot mode hides live crown fireflies while exporting their projected anchors
  const snapLook = createMockLook();
  const snapBuilt = await buildMeadowScene(
    snapLook,
    {
      username: 'Rinlean',
      totals: { repos: 2, commits: 400, pulls: 52, stars: 3 },
      repos: [
        {
          name: 'Rinlean',
          full_name: 'Rinlean/Rinlean',
          url: 'https://github.com/Rinlean/Rinlean',
          homepage: '',
          description: '',
          language: 'JavaScript',
          stars: 0,
          commits: 400,
          bot_commits: 550,
          fork: false,
          pushed_at: '2026-12-31T00:00:00Z',
        },
        ...makeSampleRepos(1),
      ],
    },
    { loadModels: false, snapshotMode: true }
  );
  const snapCrown = snapBuilt.scene.getObjectByName('oak-crown-fireflies');
  assert.ok(snapCrown && snapCrown.visible === false);
  const snapTwinkles = snapBuilt.scene.getObjectByName('oak-clickable-twinkles');
  assert.ok(snapTwinkles && snapTwinkles.visible === false);
  const anchors = snapBuilt.extractSnapshotAnchors(makeHeroCamera(760, 296), 760, 296);
  assert.ok(
    anchors.fireflies.some((f) => f.id.startsWith('oak-crown-firefly-')),
    'expected oak crown fireflies exported in snapshot anchors'
  );
  snapBuilt.dispose();
  snapLook.dispose();
});

