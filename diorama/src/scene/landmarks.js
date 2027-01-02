import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RUIN_SITE, TREE_SITE, SAPLING_SITE, uvToWorld } from './layout.js';
import { buildHimmelSwordInStone, buildFrierenStaff } from './relics.js';

export const MODEL_UNIT_SCALE = 0.40;

const DEG2RAD = Math.PI / 180;

const C_RUIN_DEEP = new THREE.Color(0x5b647d);
const C_RUIN_MID = new THREE.Color(0x7c849d);
const C_RUIN_LIT = new THREE.Color(0xb3bacd);
const C_RUIN_HIGH = new THREE.Color(0xc8cfe0);
const C_RUIN_MOSS = new THREE.Color(0x4c695e);

const C_BARK_DARK = new THREE.Color(0x453431);
const C_BARK_MID = new THREE.Color(0x634b46);
const C_BARK_LIT = new THREE.Color(0x7a5e56);

const C_LEAF_DEEP = new THREE.Color(0x2d484b);
const C_LEAF_MID = new THREE.Color(0x3f615b);
const C_LEAF_LIT = new THREE.Color(0x557a6d);
const C_LEAF_HIGH = new THREE.Color(0x688d7c);

const C_BUSH_DEEP = new THREE.Color(0x2e494b);
const C_BUSH_MID = new THREE.Color(0x43655d);
const C_BUSH_LIT = new THREE.Color(0x618575);

const C_IRON_DARK = new THREE.Color(0x2f3547);
const C_IRON_LIT = new THREE.Color(0x484f69);
const C_WAX = new THREE.Color(0xeadab7);

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function retintRuinColor(color, index, posAttr) {
  const luma = 0.2126 * color.r + 0.7152 * color.g + 0.0722 * color.b;
  const t = clamp01((luma - 0.18) / 0.66);
  if (t < 0.35) {
    color.lerpColors(C_RUIN_DEEP, C_RUIN_MID, t / 0.35);
  } else if (t < 0.80) {
    color.lerpColors(C_RUIN_MID, C_RUIN_LIT, (t - 0.35) / 0.45);
  } else {
    color.lerpColors(C_RUIN_LIT, C_RUIN_HIGH, (t - 0.80) / 0.20);
  }
  if (posAttr) {
    const y = posAttr.getY(index);
    if (y < 0.55) {
      const x = posAttr.getX(index);
      const z = posAttr.getZ(index);
      const patch = 0.5 + 0.5 * Math.sin(x * 3.1 + z * 2.7);
      const mossMix = clamp01((0.55 - y) / 0.55) * 0.42 * patch;
      color.lerp(C_RUIN_MOSS, mossMix);
    }
  }
}

function retintTreeColor(color) {
  const isFoliage = color.g >= color.r * 0.92;
  if (isFoliage) {
    const t = clamp01((color.g - 0.11) / 0.16);
    if (t < 0.35) {
      color.lerpColors(C_LEAF_DEEP, C_LEAF_MID, t / 0.35);
    } else if (t < 0.75) {
      color.lerpColors(C_LEAF_MID, C_LEAF_LIT, (t - 0.35) / 0.40);
    } else {
      color.lerpColors(C_LEAF_LIT, C_LEAF_HIGH, (t - 0.75) / 0.25);
    }
  } else {
    const luma = 0.2126 * color.r + 0.7152 * color.g + 0.0722 * color.b;
    const t = clamp01((luma - 0.08) / 0.30);
    if (t < 0.5) {
      color.lerpColors(C_BARK_DARK, C_BARK_MID, t / 0.5);
    } else {
      color.lerpColors(C_BARK_MID, C_BARK_LIT, (t - 0.5) / 0.5);
    }
  }
}

function retintBushColor(color) {
  const t = clamp01((color.g - 0.19) / 0.09);
  if (t < 0.5) {
    color.lerpColors(C_BUSH_DEEP, C_BUSH_MID, t / 0.5);
  } else {
    color.lerpColors(C_BUSH_MID, C_BUSH_LIT, (t - 0.5) / 0.5);
  }
}

function retintLanternColor(color) {
  const luma = 0.2126 * color.r + 0.7152 * color.g + 0.0722 * color.b;
  if (luma > 0.45) {
    color.copy(C_WAX);
  } else if (luma < 0.11 && color.b >= color.r * 0.85) {
    color.lerpColors(C_IRON_DARK, C_IRON_LIT, clamp01(luma / 0.11) * 0.45);
  } else {
    const t = clamp01((luma - 0.08) / 0.18);
    color.lerpColors(C_BARK_DARK, C_BARK_MID, t);
  }
}

const RETINT_PRESETS = Object.freeze({
  ruin: retintRuinColor,
  tree: retintTreeColor,
  bush: retintBushColor,
  lantern: retintLanternColor,
});

function resolveRetintFn(retintMap) {
  if (!retintMap) return null;
  if (typeof retintMap === 'function') return retintMap;
  if (typeof retintMap === 'string') return RETINT_PRESETS[retintMap] ?? null;
  if (typeof retintMap === 'object') {
    if (typeof retintMap.mapColor === 'function') return retintMap.mapColor;
    if (typeof retintMap.preset === 'string') return RETINT_PRESETS[retintMap.preset] ?? null;
    if (retintMap.tint !== undefined) {
      const tintColor = new THREE.Color(retintMap.tint);
      const strength = retintMap.strength ?? 0.5;
      return (color) => {
        color.lerp(tintColor, strength);
      };
    }
  }
  return null;
}

function resolveEmissiveConfig(emissiveNodes, meshName) {
  if (!emissiveNodes || !meshName) return null;
  if (Array.isArray(emissiveNodes)) {
    if (!emissiveNodes.includes(meshName)) return null;
    if (meshName === 'flames') {
      return { color: 0xfff9e2 };
    }
    return {
      color: 0xffe7a6,
      transparent: true,
      opacity: 0.54,
      depthWrite: false,
      side: THREE.DoubleSide,
    };
  }
  if (typeof emissiveNodes === 'object' && Object.prototype.hasOwnProperty.call(emissiveNodes, meshName)) {
    const entry = emissiveNodes[meshName];
    if (!entry) return null;
    return typeof entry === 'number' || typeof entry === 'string'
      ? { color: entry }
      : entry;
  }
  return null;
}

function recenterMeshGeometry(mesh) {
  if (!mesh?.isMesh || !mesh.geometry) return;
  mesh.geometry.computeBoundingBox();
  const bb = mesh.geometry.boundingBox;
  if (!bb || bb.isEmpty()) return;
  const center = new THREE.Vector3();
  bb.getCenter(center);
  if (center.lengthSq() <= 1e-10) return;

  const centeredGeom = mesh.geometry.clone();
  centeredGeom.translate(-center.x, -center.y, -center.z);
  centeredGeom.computeBoundingBox();
  mesh.geometry = centeredGeom;

  const localShift = center.clone().multiply(mesh.scale).applyQuaternion(mesh.quaternion);
  mesh.position.add(localShift);
}

/**
 * Converts an imported GLB scene graph into stroked-toon materials while preserving
 * and retinting COLOR_0 vertex colors and keeping emissive nodes un-outlined.
 */
export function adaptImportedModelToToon(
  root,
  look,
  { retintMap = null, outline = true, stroke = 0.0032, emissiveNodes = {} } = {}
) {
  const group = root instanceof THREE.Group ? root : (() => {
    const wrapper = new THREE.Group();
    wrapper.add(root);
    return wrapper;
  })();

  const retintFn = resolveRetintFn(retintMap);
  const scratchColor = new THREE.Color();

  group.traverse((node) => {
    if (!node.isMesh || !node.geometry) return;

    const emissiveCfg = resolveEmissiveConfig(emissiveNodes, node.name);
    if (emissiveCfg) {
      const { color = 0xffe7a6, ...flatOpts } = emissiveCfg;
      if (node.name === 'flames') {
        recenterMeshGeometry(node);
      }
      node.material = look.flat(color, flatOpts);
      node.castShadow = false;
      node.receiveShadow = false;
      return;
    }

    const oldColorAttr = node.geometry.attributes.color;
    const hasVertexColors = Boolean(oldColorAttr && oldColorAttr.count > 0);

    if (hasVertexColors && retintFn) {
      const clonedGeom = node.geometry.clone();
      const srcColor = clonedGeom.attributes.color;
      const posAttr = clonedGeom.attributes.position;
      const out = new Float32Array(srcColor.count * 3);
      for (let i = 0; i < srcColor.count; i++) {
        scratchColor.setRGB(srcColor.getX(i), srcColor.getY(i), srcColor.getZ(i));
        retintFn(scratchColor, i, posAttr);
        out[i * 3 + 0] = clamp01(scratchColor.r);
        out[i * 3 + 1] = clamp01(scratchColor.g);
        out[i * 3 + 2] = clamp01(scratchColor.b);
      }
      clonedGeom.setAttribute('color', new THREE.BufferAttribute(out, 3));
      node.geometry = clonedGeom;
    }

    node.material = look.toon(hasVertexColors ? 0xffffff : 0xb3bacd, {
      vertexColors: hasVertexColors,
      outline,
      stroke,
    });
    node.castShadow = true;
    node.receiveShadow = true;
  });

  return group;
}

// ---------------------------------------------------------------------------
// Authored Stroked-Toon Fallbacks (used when loadModels=false or GLB missing)
// ---------------------------------------------------------------------------

function buildRuinHouseDebris(look) {
  // Ruined stone cottage footprint & collapsed masonry attached in ruin-local space
  // (where ruin.glb at 0.40 scale spans local X in [-0.62, +0.62], Z in [-0.41, +0.45]).
  const debris = new THREE.Group();
  debris.name = 'ruin-house-debris';

  const stoneLit = look.toon(0xb3bacd, { outline: true, stroke: 0.0028 });
  const stoneMid = look.toon(0x8e96ae, { outline: true, stroke: 0.0026 });
  const stoneDark = look.toon(0x6c748b, { outline: true, stroke: 0.0024 });
  const flagstoneLit = look.toon(0x959eb5, { outline: false });
  const flagstoneMid = look.toon(0x7c859c, { outline: false });
  const hearthChar = look.toon(0x3f4658, { outline: false });
  const timberMat = look.toon(0x5d4942, { outline: true, stroke: 0.0022 });
  const mossDark = look.toon(0x3d5c53, { outline: true, stroke: 0.0020 });
  const mossMid = look.toon(0x4f7165, { outline: true, stroke: 0.0018 });

  const addBox = (name, w, h, d, x, y, z, mat, rx = 0, ry = 0, rz = 0, cast = true) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.name = name;
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    debris.add(mesh);
    return mesh;
  };

  // 1. Weathered flagstone cottage floor pavers inside the old walls (flush at y = 0.014)
  const pavers = [
    ['paver-0', 0.36, 0.024, 0.32, -0.10, 0.012, -0.58, flagstoneMid, 0.04],
    ['paver-1', 0.38, 0.022, 0.34, 0.28, 0.011, -0.56, flagstoneLit, -0.06],
    ['paver-2', 0.32, 0.020, 0.28, -0.02, 0.010, -0.92, flagstoneLit, 0.08],
    ['paver-3', 0.38, 0.024, 0.30, 0.32, 0.012, -0.90, flagstoneMid, -0.04],
    ['paver-4', 0.30, 0.020, 0.28, 0.06, 0.010, -0.22, flagstoneMid, 0.03],
    ['paver-5', 0.36, 0.022, 0.24, 0.08, 0.011, 0.54, flagstoneLit, -0.05],
    ['paver-6', 0.26, 0.018, 0.22, 0.44, 0.009, 0.64, flagstoneMid, 0.12],
    ['paver-7', 0.24, 0.018, 0.24, -0.28, 0.009, 0.52, flagstoneMid, -0.09],
  ];
  for (const [name, w, h, d, x, y, z, mat, ry] of pavers) {
    addBox(name, w, h, d, x, y, z, mat, 0, ry, 0, false);
  }

  // 2. Crumbling back-right L-shaped return wall (stepped ashlar courses descending from right pier)
  addBox('return-footing', 0.26, 0.16, 1.10, 0.56, 0.08, -0.72, stoneDark);
  addBox('return-course-1a', 0.22, 0.24, 0.50, 0.56, 0.28, -0.44, stoneMid);
  addBox('return-course-1b', 0.22, 0.22, 0.42, 0.56, 0.27, -0.92, stoneLit);
  addBox('return-course-2a', 0.20, 0.22, 0.38, 0.56, 0.51, -0.38, stoneLit);
  addBox('return-course-2b', 0.20, 0.18, 0.24, 0.56, 0.47, -0.72, stoneMid);
  addBox('return-course-3', 0.19, 0.20, 0.26, 0.56, 0.72, -0.32, stoneLit);

  // 3. Low broken rear foundation wall + old cottage hearth footing in the back corner
  addBox('rear-wall-base', 0.88, 0.15, 0.22, 0.22, 0.075, -1.16, stoneDark);
  addBox('rear-wall-left', 0.36, 0.24, 0.20, 0.02, 0.27, -1.16, stoneMid);
  addBox('rear-wall-cap', 0.24, 0.16, 0.18, -0.04, 0.47, -1.16, stoneLit);
  addBox('rear-wall-right', 0.34, 0.18, 0.19, 0.46, 0.24, -1.16, stoneLit);
  addBox('hearth-slab', 0.34, 0.036, 0.24, 0.04, 0.018, -0.96, hearthChar, 0, 0.03, 0, false);

  // 4. Short crumbling left side return stub (framing the cottage's left corner cleanly inside slab)
  addBox('left-stub-base', 0.19, 0.16, 0.46, -0.36, 0.08, -0.52, stoneDark);
  addBox('left-stub-top', 0.17, 0.20, 0.28, -0.36, 0.26, -0.44, stoneMid);

  // 5. Fallen ashlar masonry blocks, broken lintel stone, and corner rubble
  const blocks = [
    ['fallen-lintel', 0.44, 0.14, 0.18, 0.90, 0.07, -0.34, stoneLit, 0, 0.42, 0],
    ['fallen-block-1', 0.22, 0.15, 0.17, 0.80, 0.075, 0.22, stoneMid, 0, -0.55, 0],
    ['fallen-block-2', 0.19, 0.13, 0.16, 0.96, 0.065, -0.78, stoneDark, 0, 0.78, 0],
    ['fallen-block-3', 0.20, 0.14, 0.15, -0.06, 0.07, 0.76, stoneLit, 0, 0.32, 0],
    ['fallen-block-4', 0.16, 0.12, 0.14, 0.56, 0.06, 0.72, stoneMid, 0, -0.84, 0],
    ['fallen-block-5', 0.18, 0.12, 0.15, 0.34, 0.06, -0.84, stoneMid, 0, 0.64, 0],
    ['fallen-block-6', 0.15, 0.11, 0.13, -0.22, 0.055, -0.84, stoneLit, 0, -0.38, 0],
    ['fallen-block-7', 0.14, 0.10, 0.12, 0.34, 0.05, 0.42, stoneDark, 0, 1.05, 0],
  ];
  for (const [name, w, h, d, x, y, z, mat, rx, ry, rz] of blocks) {
    addBox(name, w, h, d, x, y, z, mat, rx, ry, rz, true);
  }

  // Small chipped rubble stones nestled along wall bases
  const rubbleGeom = new THREE.DodecahedronGeometry(1, 0);
  const rubbles = [
    [0.72, 0.045, -0.14, 0.075, 0.055, 0.065, stoneMid, 0.4],
    [0.76, 0.035, -0.56, 0.060, 0.042, 0.055, stoneLit, 1.1],
    [0.68, 0.040, -1.12, 0.068, 0.048, 0.062, stoneDark, 2.0],
    [0.10, 0.038, -1.04, 0.062, 0.044, 0.056, stoneMid, 0.7],
    [0.44, 0.036, 0.50, 0.056, 0.040, 0.052, stoneLit, 1.8],
    [-0.20, 0.038, 0.66, 0.064, 0.044, 0.058, stoneDark, 2.4],
    [0.88, 0.034, -0.10, 0.052, 0.038, 0.048, stoneLit, 0.9],
  ];
  rubbles.forEach(([x, y, z, sx, sy, sz, mat, ry], idx) => {
    const pebble = new THREE.Mesh(rubbleGeom, mat);
    pebble.name = `rubble-stone-${idx}`;
    pebble.scale.set(sx, sy, sz);
    pebble.rotation.set(0.2 * idx, ry, 0.15 * idx);
    pebble.position.set(x, y, z);
    pebble.updateMatrixWorld(true);
    const pb = new THREE.Box3().setFromObject(pebble);
    if (pb.min.y < 0) pebble.position.y -= pb.min.y;
    pebble.castShadow = true;
    pebble.receiveShadow = true;
    debris.add(pebble);
  });

  // 6. Weathered fallen roof timber rafters (resting across the low wall & rear floor, clear of Himmel's sword)
  const rafter1 = addBox('fallen-rafter-1', 0.88, 0.075, 0.085, 0.36, 0.24, -0.92, timberMat, 0.05, -0.44, -0.26, true);
  rafter1.updateMatrixWorld(true);
  const rb1 = new THREE.Box3().setFromObject(rafter1);
  if (rb1.min.y < 0) rafter1.position.y -= rb1.min.y;
  const rafter2 = addBox('fallen-rafter-2', 0.54, 0.065, 0.075, -0.18, 0.05, -0.84, timberMat, 0, 0.72, 0.03, true);
  rafter2.updateMatrixWorld(true);
  const rb2 = new THREE.Box3().setFromObject(rafter2);
  if (rb2.min.y < 0) rafter2.position.y -= rb2.min.y;

  // 7. Creeping moss cushions reclaiming the collapsed cottage stone
  const mosses = [
    [0.62, 0.14, -0.96, 0.14, 0.07, 0.13, mossDark],
    [-0.30, 0.12, -0.66, 0.11, 0.06, 0.11, mossMid],
    [0.74, 0.06, -0.34, 0.11, 0.05, 0.10, mossDark],
    [0.02, 0.08, -1.24, 0.13, 0.06, 0.10, mossMid],
  ];
  mosses.forEach(([x, y, z, sx, sy, sz, mat], idx) => {
    const clump = new THREE.Mesh(rubbleGeom, mat);
    clump.name = `ruin-moss-${idx}`;
    clump.position.set(x, y, z);
    clump.scale.set(sx, sy, sz);
    clump.rotation.y = idx * 0.9;
    clump.castShadow = true;
    clump.receiveShadow = true;
    debris.add(clump);
  });

  return debris;
}

function buildFallbackRuin(look) {
  const group = new THREE.Group();
  group.name = 'ruined-nave-wall-fallback';

  const stoneLit = look.toon(0xb3bacd, { outline: true, stroke: 0.0032 });
  const stoneMid = look.toon(0x8e96ae, { outline: true, stroke: 0.0032 });
  const mossMat = look.toon(0x4c695e, { outline: true, stroke: 0.0024 });

  // Ground plinth / stepped base flush at y = 0
  const baseLeft = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.62), stoneMid);
  baseLeft.position.set(-0.38, 0.11, 0);
  baseLeft.castShadow = true;
  baseLeft.receiveShadow = true;
  group.add(baseLeft);

  const baseRight = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.62), stoneMid);
  baseRight.position.set(0.38, 0.11, 0);
  baseRight.castShadow = true;
  baseRight.receiveShadow = true;
  group.add(baseRight);

  // Left and right limestone piers
  const pierLeft = new THREE.Mesh(new THREE.BoxGeometry(0.34, 1.38, 0.48), stoneLit);
  pierLeft.position.set(-0.38, 0.22 + 0.69, 0);
  pierLeft.castShadow = true;
  pierLeft.receiveShadow = true;
  group.add(pierLeft);

  const pierRight = new THREE.Mesh(new THREE.BoxGeometry(0.34, 1.12, 0.48), stoneLit);
  pierRight.position.set(0.38, 0.22 + 0.56, 0);
  pierRight.castShadow = true;
  pierRight.receiveShadow = true;
  group.add(pierRight);

  // Broken gothic arch lintel / crown
  const archLeft = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.26, 0.44), stoneLit);
  archLeft.position.set(-0.18, 1.62, 0);
  archLeft.rotation.z = 0.34;
  archLeft.castShadow = true;
  archLeft.receiveShadow = true;
  group.add(archLeft);

  const archRight = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 0.44), stoneMid);
  archRight.position.set(0.18, 1.46, 0);
  archRight.rotation.z = -0.36;
  archRight.castShadow = true;
  archRight.receiveShadow = true;
  group.add(archRight);

  // Weathered turret block & mossy cap
  const turret = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.28, 0.42), stoneLit);
  turret.position.set(-0.40, 1.76, 0);
  turret.castShadow = true;
  turret.receiveShadow = true;
  group.add(turret);

  const moss = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16, 0), mossMat);
  moss.position.set(-0.34, 0.14, 0.28);
  moss.scale.set(1.2, 0.65, 0.9);
  moss.castShadow = true;
  moss.receiveShadow = true;
  group.add(moss);

  return group;
}

function buildFallbackTree(look) {
  const group = new THREE.Group();
  group.name = 'oak-tree-fallback';

  const barkMat = look.toon(0x634b46, { outline: true, stroke: 0.0032 });
  const leafDark = look.toon(0x2d484b, { outline: true, stroke: 0.0032 });
  const leafMid = look.toon(0x3f615b, { outline: true, stroke: 0.0032 });
  const leafLit = look.toon(0x557a6d, { outline: true, stroke: 0.0032 });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 1.25, 8), barkMat);
  trunk.position.set(0, 0.625, 0);
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  group.add(trunk);

  const crowns = [
    { pos: [0, 1.72, 0], r: 0.72, scale: [1.18, 0.92, 1.05], mat: leafMid },
    { pos: [-0.52, 1.48, 0.22], r: 0.54, scale: [1.05, 0.88, 1.0], mat: leafDark },
    { pos: [0.54, 1.54, -0.14], r: 0.56, scale: [1.08, 0.90, 0.96], mat: leafLit },
    { pos: [0.14, 2.08, 0.06], r: 0.44, scale: [1.1, 0.85, 1.0], mat: leafLit },
    { pos: [-0.18, 1.56, -0.44], r: 0.48, scale: [1.0, 0.88, 0.98], mat: leafDark },
  ];

  for (const c of crowns) {
    const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(c.r, 1), c.mat);
    mesh.position.set(c.pos[0], c.pos[1], c.pos[2]);
    mesh.scale.set(c.scale[0], c.scale[1], c.scale[2]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  return group;
}

function buildFallbackBush(look) {
  const group = new THREE.Group();
  group.name = 'bush-shrub-fallback';

  const darkMat = look.toon(0x355453, { outline: true, stroke: 0.0024 });
  const litMat = look.toon(0x4f7268, { outline: true, stroke: 0.0024 });

  const puffs = [
    { pos: [0, 0.13, 0], r: 0.16, mat: darkMat },
    { pos: [-0.11, 0.10, 0.05], r: 0.12, mat: darkMat },
    { pos: [0.11, 0.11, -0.04], r: 0.13, mat: litMat },
    { pos: [0.02, 0.17, 0.02], r: 0.10, mat: litMat },
  ];
  for (const p of puffs) {
    const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(p.r, 1), p.mat);
    mesh.position.set(p.pos[0], p.pos[1], p.pos[2]);
    mesh.scale.set(1.1, 0.82, 1.0);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  return group;
}

function buildFallbackLantern(look) {
  const group = new THREE.Group();
  group.name = 'lamp-post-fallback';

  const timberMat = look.toon(0x5d4942, { outline: true, stroke: 0.0024 });
  const ironMat = look.toon(0x2f3547, { outline: true, stroke: 0.0024 });
  const glassMat = look.flat(0xffe7a6, {
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const flameMat = look.flat(0xfff9e2);

  // Vertical timber post flush at y = 0
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.86, 0.055), timberMat);
  post.position.set(0, 0.43, 0);
  post.castShadow = true;
  post.receiveShadow = true;
  post.name = 'post-bracket';
  group.add(post);

  // Horizontal iron bracket arm
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.032, 0.18), ironMat);
  arm.position.set(0, 0.82, 0.075);
  arm.castShadow = true;
  group.add(arm);

  // Hanging lantern pivot
  const pivot = new THREE.Group();
  pivot.name = 'lantern';
  pivot.position.set(0, 0.79, 0.145);

  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.055, 4), ironMat);
  cap.position.set(0, -0.04, 0);
  cap.rotation.y = Math.PI / 4;
  cap.castShadow = true;
  pivot.add(cap);

  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.036, 0.11, 4), glassMat);
  glass.name = 'glass';
  glass.position.set(0, -0.12, 0);
  glass.rotation.y = Math.PI / 4;
  pivot.add(glass);

  const flames = new THREE.Mesh(new THREE.OctahedronGeometry(0.022, 0), flameMat);
  flames.name = 'flames';
  flames.position.set(0, -0.125, 0);
  flames.scale.set(0.85, 1.35, 0.85);
  pivot.add(flames);

  const baseCap = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.02, 0.08), ironMat);
  baseCap.position.set(0, -0.185, 0);
  baseCap.castShadow = true;
  pivot.add(baseCap);

  group.add(pivot);
  return group;
}

function buildLanternGroundPool(look) {
  const poolGroup = new THREE.Group();
  poolGroup.name = 'lantern-ground-pool';

  // Positioned above dirt trail ribbons (max y = 0.014) and below stepping-stone tops (y ~ 0.047)
  // so translucent warm light washes smoothly over both meadow grass and dirt trails without Z-fighting.
  const outerGeom = new THREE.CircleGeometry(0.56, 24);
  outerGeom.rotateX(-Math.PI / 2);
  const outerMat = look.flat(0xf0a84c, {
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const outer = new THREE.Mesh(outerGeom, outerMat);
  outer.name = 'lantern-pool-outer';
  outer.position.y = 0.016;
  poolGroup.add(outer);

  const innerGeom = new THREE.CircleGeometry(0.28, 20);
  innerGeom.rotateX(-Math.PI / 2);
  const innerMat = look.flat(0xffe7a6, {
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const inner = new THREE.Mesh(innerGeom, innerMat);
  inner.name = 'lantern-pool-inner';
  inner.position.y = 0.018;
  poolGroup.add(inner);

  poolGroup.userData.outerMat = outerMat;
  poolGroup.userData.innerMat = innerMat;
  return poolGroup;
}

async function tryLoadGlb(loader, url) {
  return new Promise((resolve) => {
    try {
      loader.load(
        url,
        (gltf) => resolve(gltf?.scene ?? null),
        undefined,
        () => resolve(null)
      );
    } catch {
      resolve(null);
    }
  });
}

function normalizeBaseUrl(baseUrl) {
  if (!baseUrl) return './models/';
  return baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
}

function getWorldCenter(object, fallbackPos) {
  if (!object) return fallbackPos.clone();
  object.updateWorldMatrix(true, false);
  const box = new THREE.Box3().setFromObject(object);
  if (!box.isEmpty()) {
    const center = new THREE.Vector3();
    box.getCenter(center);
    if (Number.isFinite(center.x) && Number.isFinite(center.y) && Number.isFinite(center.z)) {
      return center;
    }
  }
  const pos = new THREE.Vector3();
  object.getWorldPosition(pos);
  return pos;
}

function makeOakLeafGeometry() {
  const positions = [];
  const normals = [];
  const pushTri = (a, b, c) => {
    const abx = b[0] - a[0], aby = b[1] - a[1], abz = b[2] - a[2];
    const acx = c[0] - a[0], acy = c[1] - a[1], acz = c[2] - a[2];
    let nx = aby * acz - abz * acy;
    let ny = abz * acx - abx * acz;
    let nz = abx * acy - aby * acx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len; ny /= len; nz /= len;
    positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    normals.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
  };
  const base = [0, 0, 0];
  const mid = [0, 0.52, 0.14];
  const left = [-0.44, 0.36, 0.04];
  const right = [0.44, 0.36, 0.04];
  const tip = [0, 1.0, -0.06];
  pushTri(base, left, mid);
  pushTri(left, tip, mid);
  pushTri(base, mid, right);
  pushTri(right, mid, tip);

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return geom;
}

function makeFourPointStarGeometry() {
  // Crisp 3D 4-point star sparkle (two crossed slender diamond spindles + central glint)
  const positions = [];
  const pushTri = (a, b, c) => {
    positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  };
  const addSpindle = (tipA, tipB, r1, r2) => {
    const ring = [
      [r1[0], r1[1], r1[2]],
      [r2[0], r2[1], r2[2]],
      [-r1[0], -r1[1], -r1[2]],
      [-r2[0], -r2[1], -r2[2]],
    ];
    for (let i = 0; i < 4; i++) {
      const p0 = ring[i];
      const p1 = ring[(i + 1) % 4];
      pushTri(tipA, p0, p1);
      pushTri(tipB, p1, p0);
    }
  };
  // Tall vertical flare + wide horizontal flare + gentle Z flare so it sparkles from every orbit angle
  addSpindle([0, 1.0, 0], [0, -1.0, 0], [0.16, 0, 0], [0, 0, 0.16]);
  addSpindle([0.82, 0, 0], [-0.82, 0, 0], [0, 0.15, 0], [0, 0, 0.15]);
  addSpindle([0, 0, 0.68], [0, 0, -0.68], [0.14, 0, 0], [0, 0.14, 0]);

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.computeVertexNormals();
  return geom;
}

function buildOakClickableTwinkles(look, oakScale, { snapshotMode = false } = {}) {
  const group = new THREE.Group();
  group.name = 'oak-clickable-twinkles';
  // Only shown in interactive 3D explorer to gently cue that the oak is clickable
  group.visible = !snapshotMode;

  const starGeom = makeFourPointStarGeometry();
  const haloGeom = new THREE.SphereGeometry(0.11, 8, 8);

  // Staggered constellation framing the oak canopy & lower trunk (distinct from Tier 5 crown fireflies)
  const specs = [
    // [x, y, z, scale, phase, speed, isMoonSilver]
    [0.98, 1.48, 0.62, 0.095, 0.2, 2.3, false],
    [-0.92, 1.62, 0.56, 0.088, 1.4, 2.7, true],
    [0.44, 2.38, 0.42, 0.090, 2.6, 2.1, false],
    [-0.52, 2.28, -0.48, 0.082, 3.8, 2.5, true],
    [1.04, 1.92, -0.38, 0.086, 4.9, 2.4, false],
    [-0.86, 1.18, -0.52, 0.078, 5.7, 2.8, true],
    [0.54, 0.78, 0.44, 0.076, 0.9, 2.6, false],
    [-0.48, 0.86, 0.46, 0.072, 3.1, 2.2, true],
  ];

  const actors = [];
  specs.forEach(([lx, ly, lz, scale, phase, speed, silver], idx) => {
    const basePos = new THREE.Vector3(lx * oakScale, ly * oakScale, lz * oakScale);
    const holder = new THREE.Group();
    holder.name = `oak-twinkle-${idx}`;
    holder.position.copy(basePos);

    const starMat = look.flat(silver ? 0xe8f3ff : 0xfff4cc, {
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    });
    const starMesh = new THREE.Mesh(starGeom, starMat);
    starMesh.scale.setScalar(scale * oakScale);
    holder.add(starMesh);

    const haloMat = look.flat(silver ? 0x9ec4ff : 0xffdf8e, {
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    });
    const haloMesh = new THREE.Mesh(haloGeom, haloMat);
    haloMesh.scale.setScalar((scale / 0.085) * oakScale);
    holder.add(haloMesh);

    group.add(holder);
    actors.push({
      group: holder,
      starMesh,
      starMat,
      haloMesh,
      haloMat,
      basePos,
      baseStarScale: scale * oakScale,
      baseHaloScale: (scale / 0.085) * oakScale,
      phase,
      speed,
    });
  });

  return { twinkleGroup: group, twinkleActors: actors };
}

function buildOakGrowthAccents(look, oak, { snapshotMode = false } = {}) {
  const oakScale = oak?.scale ?? 1.0;
  const accentGroup = new THREE.Group();
  accentGroup.name = 'oak-growth-accents';
  const crownFireflyActors = [];
  const crownFireflyAnchors = [];

  // Tier 3+ (150+ commits): climbing ivy vine spiraling up the oak trunk (clear of Frieren's staff at front-left)
  if (oak?.hasVine) {
    const vineGroup = new THREE.Group();
    vineGroup.name = 'oak-climbing-vine';

    const stemMat = look.toon(0x2e4a4c, { outline: false });
    const leafMats = [
      look.toon(0x3a5d58, { outline: false, side: THREE.DoubleSide }),
      look.toon(0x4f7668, { outline: false, side: THREE.DoubleSide }),
      look.toon(0x658e7b, { outline: false, side: THREE.DoubleSide }),
    ];
    const leafGeom = makeOakLeafGeometry();
    const upVec = new THREE.Vector3(0, 1, 0);

    // Spirals from right-front root -> right -> back -> left -> upper crown collar, staying off staff contact
    const vinePts = [];
    const steps = 11;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const angle = 0.65 + t * 3.85; // radians around Y (starts +X/+Z, wraps back -Z to -X)
      const y = (0.04 + t * 0.98) * oakScale;
      const r = (0.28 - 0.085 * Math.sin(t * Math.PI * 0.85)) * oakScale;
      vinePts.push(new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r));
    }
    const curve = new THREE.CatmullRomCurve3(vinePts);
    const tubeGeom = new THREE.TubeGeometry(curve, 24, 0.015 * oakScale, 5, false);
    const stem = new THREE.Mesh(tubeGeom, stemMat);
    stem.name = 'oak-vine-stem';
    vineGroup.add(stem);

    const pos = new THREE.Vector3();
    const outDir = new THREE.Vector3();
    const leafCount = 16;
    for (let i = 0; i < leafCount; i++) {
      const t = 0.08 + (i / (leafCount - 1)) * 0.88;
      curve.getPointAt(t, pos);
      outDir.set(pos.x, 0.15, pos.z).normalize();
      const leaf = new THREE.Mesh(leafGeom, leafMats[i % leafMats.length]);
      leaf.name = `oak-vine-leaf-${i}`;
      leaf.position.copy(pos).addScaledVector(outDir, 0.014 * oakScale);
      const sideSign = i % 2 === 0 ? 1 : -1;
      const dir = outDir.clone().add(new THREE.Vector3(sideSign * 0.35, 0.12 - 0.25 * (i % 3) * 0.3, -sideSign * 0.25)).normalize();
      leaf.quaternion.setFromUnitVectors(upVec, dir);
      const ls = (0.082 + (i % 3) * 0.014) * oakScale;
      leaf.scale.set(ls, ls * 1.15, ls);
      vineGroup.add(leaf);
    }
    accentGroup.add(vineGroup);
  }

  // Tier 4+ (400+ commits): pale moon-flower buds tucked into the lower canopy & vine
  if (oak?.hasBlossoms) {
    const blossomsGroup = new THREE.Group();
    blossomsGroup.name = 'oak-moon-blossoms';
    const petalMat = look.toon(0xb8d4ff, { outline: false });
    const coreMat = look.flat(0xfff0b8);
    const budGeom = new THREE.DodecahedronGeometry(1, 0);

    const budSpecs = [
      [0.42, 1.38, 0.48, 0.048],
      [-0.46, 1.46, 0.44, 0.052],
      [0.18, 1.72, 0.62, 0.046],
      [-0.22, 1.24, 0.52, 0.044],
      [0.64, 1.56, -0.18, 0.050],
      [-0.62, 1.62, -0.22, 0.048],
      [0.08, 1.98, 0.38, 0.046],
      [-0.34, 1.88, -0.36, 0.044],
      [0.48, 1.28, -0.44, 0.042],
      [0.24, 0.84, 0.18, 0.036],
    ];
    budSpecs.forEach(([x, y, z, s], idx) => {
      const bud = new THREE.Mesh(budGeom, petalMat);
      bud.name = `oak-blossom-${idx}`;
      bud.position.set(x * oakScale, y * oakScale, z * oakScale);
      bud.scale.set(s * oakScale, s * 0.78 * oakScale, s * oakScale);
      bud.rotation.set(0.2 * idx, idx * 0.7, 0.15 * idx);
      blossomsGroup.add(bud);

      const core = new THREE.Mesh(budGeom, coreMat);
      core.name = `oak-blossom-core-${idx}`;
      const outward = new THREE.Vector3(x, 0.25, z).normalize();
      core.position.copy(bud.position).addScaledVector(outward, s * 0.55 * oakScale);
      core.scale.setScalar(s * 0.38 * oakScale);
      blossomsGroup.add(core);
    });
    accentGroup.add(blossomsGroup);
  }

  // Tier 5 (900+ commits): crown fireflies orbiting gently around the Heart of the Meadow canopy
  if (oak?.hasCrownFireflies) {
    const firefliesGroup = new THREE.Group();
    firefliesGroup.name = 'oak-crown-fireflies';
    firefliesGroup.visible = !snapshotMode;

    const coreGeom = new THREE.SphereGeometry(0.022, 8, 8);
    const haloGeom = new THREE.SphereGeometry(0.068, 10, 10);
    const coreMat = look.flat(0xfff7d6);

    const treeWorld = uvToWorld(TREE_SITE[0], TREE_SITE[1], 0);
    const crownSpecs = [
      [0.82, 1.56, 0.55, 0.90, 0.4],
      [-0.78, 1.68, 0.52, 0.84, 1.2],
      [0.35, 2.26, 0.62, 0.88, 2.1],
      [-0.44, 2.18, -0.58, 0.80, 3.0],
      [0.92, 1.88, -0.34, 0.86, 3.9],
      [-0.86, 1.44, -0.42, 0.78, 4.8],
      [0.12, 2.42, -0.22, 0.92, 5.5],
    ];
    crownSpecs.forEach(([lx, ly, lz, scale, phase], idx) => {
      const localPos = new THREE.Vector3(lx * oakScale, ly * oakScale, lz * oakScale);
      const actor = new THREE.Group();
      actor.name = `oak-crown-firefly-${idx}`;
      actor.position.copy(localPos);
      actor.scale.setScalar(scale);

      const core = new THREE.Mesh(coreGeom, coreMat);
      actor.add(core);

      const haloMat = look.flat(0xffe7a6, {
        transparent: true,
        opacity: 0.30,
        depthWrite: false,
      });
      const halo = new THREE.Mesh(haloGeom, haloMat);
      actor.add(halo);
      firefliesGroup.add(actor);

      crownFireflyActors.push({
        group: actor,
        halo,
        haloMat,
        basePos: localPos.clone(),
        phase,
      });
      crownFireflyAnchors.push({
        id: `oak-crown-firefly-${idx}`,
        u: TREE_SITE[0],
        v: TREE_SITE[1],
        worldPos: new THREE.Vector3(
          treeWorld.x + localPos.x,
          localPos.y,
          treeWorld.z + localPos.z
        ),
        scale,
        opacity: 0.9,
        phase,
      });
    });

    accentGroup.add(firefliesGroup);
  }

  return { accentGroup, crownFireflyActors, crownFireflyAnchors };
}

/**
 * Assembles the hybrid landscape landmarks: ruin, living profile oak, optional sapling,
 * commit-unlocked rim shrubs, and pull-request-unlocked glowing trail lanterns.
 */
export async function buildLandmarks(
  look,
  layout,
  { loadModels = true, baseUrl = './models/', snapshotMode = false } = {}
) {
  const group = new THREE.Group();
  group.name = 'meadow-landmarks';

  const loadedModels = [];
  const templates = { ruin: null, tree: null, bush: null, lantern: null };

  if (loadModels) {
    const loader = new GLTFLoader();
    const prefix = normalizeBaseUrl(baseUrl);
    const roles = ['ruin', 'tree', 'bush', 'lantern'];
    const results = await Promise.all(
      roles.map((role) => tryLoadGlb(loader, `${prefix}${role}.glb`))
    );
    roles.forEach((role, idx) => {
      if (results[idx]) {
        templates[role] = results[idx];
        loadedModels.push(role);
      }
    });
  }

  // 1. Ruined Stone Cottage (Archway + collapsed house walls, flagstones, and debris) at RUIN_SITE
  const ruinWorld = uvToWorld(RUIN_SITE[0], RUIN_SITE[1], 0);
  const ruinCompound = new THREE.Group();
  ruinCompound.name = 'ruin-compound';
  ruinCompound.position.set(ruinWorld.x, 0, ruinWorld.z);
  ruinCompound.rotation.y = 22 * DEG2RAD;

  let ruinObj;
  if (templates.ruin) {
    ruinObj = adaptImportedModelToToon(templates.ruin.clone(true), look, {
      retintMap: 'ruin',
      outline: true,
      stroke: 0.0032,
    });
    ruinObj.scale.setScalar(MODEL_UNIT_SCALE);
  } else {
    ruinObj = buildFallbackRuin(look);
  }
  ruinObj.name = 'ruin-main';
  ruinCompound.add(ruinObj);
  ruinCompound.add(buildRuinHouseDebris(look));

  // Himmel's Hero Sword stuck in cracked stone debris inside the collapsed cottage (framed through archway)
  const RELIC_SCALE = 0.44;
  const himmelSword = buildHimmelSwordInStone(look);
  himmelSword.scale.setScalar(RELIC_SCALE);
  himmelSword.position.set(-0.08, 0.02, -0.44);
  himmelSword.rotation.y = 0.36;
  ruinCompound.add(himmelSword);

  group.add(ruinCompound);

  // 2. Living Profile Meadow Oak + Frieren's Staff leaning against the trunk at TREE_SITE
  const oak = layout?.oak ?? {
    commits: 0,
    botCommits: 0,
    totalCommits: 0,
    tierIndex: 2,
    tierName: 'Full Meadow Oak',
    scale: 1.0,
    hasVine: false,
    hasBlossoms: false,
    hasCrownFireflies: false,
    nextTierName: 'Lush Ancient Oak',
    nextTierCommits: 150,
    repo: null,
  };
  const oakScale = Number.isFinite(oak.scale) ? oak.scale : 1.0;

  const treeWorld = uvToWorld(TREE_SITE[0], TREE_SITE[1], 0);
  const treeCompound = new THREE.Group();
  treeCompound.name = 'tree-compound';
  treeCompound.position.set(treeWorld.x, 0, treeWorld.z);
  treeCompound.userData.oak = oak;

  let treeObj;
  if (templates.tree) {
    treeObj = adaptImportedModelToToon(templates.tree.clone(true), look, {
      retintMap: 'tree',
      outline: true,
      stroke: 0.0032,
    });
    treeObj.scale.setScalar(MODEL_UNIT_SCALE * oakScale);
  } else {
    treeObj = buildFallbackTree(look);
    treeObj.scale.setScalar(oakScale);
  }
  treeObj.name = 'tree-main';
  treeObj.rotation.y = -18 * DEG2RAD;
  treeCompound.add(treeObj);

  const {
    accentGroup: oakAccents,
    crownFireflyActors,
    crownFireflyAnchors,
  } = buildOakGrowthAccents(look, oak, { snapshotMode });
  if (oakAccents.children.length > 0) {
    treeCompound.add(oakAccents);
  }

  const { twinkleGroup, twinkleActors } = buildOakClickableTwinkles(look, oakScale, { snapshotMode });
  treeCompound.add(twinkleGroup);

  // Frieren's Staff propped gently in front of the oak trunk; both base & bark contact scale
  // proportionally with oakScale so the shaft stays flush against the bark at every tier (0.78x..1.15x).
  const frierenStaff = buildFrierenStaff(look);
  frierenStaff.scale.setScalar(RELIC_SCALE);
  const staffBase = new THREE.Vector3(-0.14 * oakScale, 0.0, 0.25 * oakScale);
  const staffContact = new THREE.Vector3(0.015 * oakScale, 0.62 * oakScale, 0.105 * oakScale);
  const staffAxis = staffContact.clone().sub(staffBase).normalize();
  const leanQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), staffAxis);
  const faceTwist = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0.52);
  frierenStaff.position.copy(staffBase);
  frierenStaff.quaternion.copy(leanQuat).multiply(faceTwist);
  frierenStaff.updateMatrixWorld(true);
  const staffBox = new THREE.Box3().setFromObject(frierenStaff);
  if (staffBox.min.y < 0) frierenStaff.position.y -= staffBox.min.y;
  treeCompound.add(frierenStaff);

  // Collect clickable oak meshes & materials for inspector hover/selection feedback
  const oakHitMeshes = [];
  const oakMaterials = new Set();
  treeObj.traverse((node) => {
    if (!node.isMesh) return;
    node.userData.oakId = 'living-profile-oak';
    node.userData.oak = oak;
    oakHitMeshes.push(node);
    if (node.material && node.material.emissive) {
      oakMaterials.add(node.material);
    }
  });
  let oakHovered = false;
  let oakSelected = false;
  let oakTwinkleBoost = 1.0;
  const applyOakHighlight = () => {
    oakTwinkleBoost = oakSelected ? 1.42 : (oakHovered ? 1.28 : 1.0);
    for (const mat of oakMaterials) {
      if (oakSelected) {
        mat.emissive.setHex(0x4b5c34);
        mat.emissiveIntensity = 0.52;
      } else if (oakHovered) {
        mat.emissive.setHex(0x364428);
        mat.emissiveIntensity = 0.34;
      } else {
        mat.emissive.setHex(0x000000);
        mat.emissiveIntensity = 0;
      }
    }
  };

  const oakEntry = {
    id: 'living-profile-oak',
    kind: 'oak',
    group: treeCompound,
    hitMeshes: oakHitMeshes,
    baseX: treeWorld.x,
    baseY: 0,
    baseZ: treeWorld.z,
    focusHeight: 1.15 * oakScale,
    oak,
    repo: oak.repo,
    setHover(active) {
      const next = Boolean(active);
      if (next === oakHovered) return;
      oakHovered = next;
      applyOakHighlight();
    },
    setSelected(active) {
      const next = Boolean(active);
      if (next === oakSelected) return;
      oakSelected = next;
      applyOakHighlight();
    },
  };

  group.add(treeCompound);

  // 3. Optional Back-Left Sapling at SAPLING_SITE
  if (layout?.showSapling) {
    const saplingWorld = uvToWorld(SAPLING_SITE[0], SAPLING_SITE[1], 0);
    let saplingObj;
    if (templates.tree) {
      saplingObj = adaptImportedModelToToon(templates.tree.clone(true), look, {
        retintMap: 'tree',
        outline: true,
        stroke: 0.0032,
      });
      saplingObj.scale.setScalar(MODEL_UNIT_SCALE * 0.65);
    } else {
      saplingObj = buildFallbackTree(look);
      saplingObj.scale.setScalar(0.65);
    }
    saplingObj.name = 'tree-sapling';
    saplingObj.position.set(saplingWorld.x, 0, saplingWorld.z);
    saplingObj.rotation.y = 42 * DEG2RAD;
    group.add(saplingObj);
  }

  // 4. Rim Shrubs
  const shrubsGroup = new THREE.Group();
  shrubsGroup.name = 'meadow-shrubs';
  const shrubYaws = [0.4, -0.9, 1.6, -2.1, 0.95, -0.35];
  for (const shrub of layout?.shrubs ?? []) {
    let bushObj;
    if (templates.bush) {
      bushObj = adaptImportedModelToToon(templates.bush.clone(true), look, {
        retintMap: 'bush',
        outline: true,
        stroke: 0.0024,
      });
      bushObj.scale.setScalar(MODEL_UNIT_SCALE * shrub.scaleMultiplier);
    } else {
      bushObj = buildFallbackBush(look);
      bushObj.scale.setScalar(shrub.scaleMultiplier);
    }
    bushObj.name = shrub.id;
    bushObj.position.set(shrub.x, 0, shrub.z);
    bushObj.rotation.y = shrubYaws[shrub.index % shrubYaws.length];
    shrubsGroup.add(bushObj);
  }
  group.add(shrubsGroup);

  // 5. Trail Lanterns + Warm Ground Pools + Local PointLights
  const lanternsGroup = new THREE.Group();
  lanternsGroup.name = 'meadow-lanterns';
  const lanternGlows = [];
  const lanternYaws = [-0.65, 0.45, 0.72, -0.30, 0.35, -1.15];

  for (const lantern of layout?.lanterns ?? []) {
    const holder = new THREE.Group();
    holder.name = lantern.id;
    holder.position.set(lantern.x, 0, lantern.z);

    let lanternObj;
    if (templates.lantern) {
      lanternObj = adaptImportedModelToToon(templates.lantern.clone(true), look, {
        retintMap: 'lantern',
        outline: true,
        stroke: 0.0024,
        emissiveNodes: {
          glass: {
            color: 0xffe7a6,
            transparent: true,
            opacity: 0.54,
            depthWrite: false,
            side: THREE.DoubleSide,
          },
          flames: {
            color: 0xfff9e2,
          },
        },
      });
      lanternObj.scale.setScalar(MODEL_UNIT_SCALE);
    } else {
      lanternObj = buildFallbackLantern(look);
    }
    lanternObj.rotation.y = lanternYaws[lantern.index % lanternYaws.length];
    holder.add(lanternObj);

    // Warm ground pool (un-outlined)
    const poolMesh = buildLanternGroundPool(look);
    holder.add(poolMesh);

    lanternsGroup.add(holder);
    holder.updateMatrixWorld(true);

    const pivot = lanternObj.getObjectByName('lantern') ?? null;
    const flameMesh = lanternObj.getObjectByName('flames') ?? lanternObj.getObjectByName('glass') ?? null;
    if (flameMesh && flameMesh.name === 'flames') {
      recenterMeshGeometry(flameMesh);
      holder.updateMatrixWorld(true);
    }
    const baseFlameScale = flameMesh ? flameMesh.scale.clone() : new THREE.Vector3(1, 1, 1);
    const fallbackFlamePos = new THREE.Vector3(lantern.x, 0.65, lantern.z);
    const flameWorldPos = getWorldCenter(flameMesh, fallbackFlamePos);

    const localFlameOffset = holder.worldToLocal(flameWorldPos.clone());
    const light = new THREE.PointLight(0xffcf78, 1.35, 2.8, 1.6);
    light.position.copy(localFlameOffset);
    holder.add(light);

    lanternGlows.push({
      id: lantern.id,
      u: lantern.u,
      v: lantern.v,
      pos: flameWorldPos,
      light,
      mesh: holder,
      pivot,
      flameMesh,
      baseFlameScale,
      poolMesh,
      phase: lantern.index * 1.37,
    });
  }
  group.add(lanternsGroup);

  function update(t = 0, reducedMotion = false) {
    for (const item of lanternGlows) {
      if (reducedMotion || t === 0) {
        if (item.pivot) {
          item.pivot.rotation.z = 0;
          item.pivot.rotation.x = 0;
        }
        if (item.flameMesh) {
          item.flameMesh.scale.copy(item.baseFlameScale);
        }
        if (item.light) {
          item.light.intensity = 1.35;
        }
        if (item.poolMesh?.userData?.outerMat) {
          item.poolMesh.userData.outerMat.opacity = 0.16;
          item.poolMesh.userData.innerMat.opacity = 0.24;
        }
        continue;
      }

      const phase = item.phase;
      if (item.pivot) {
        item.pivot.rotation.z = Math.sin(t * 1.45 + phase) * 0.045;
        item.pivot.rotation.x = Math.cos(t * 1.05 + phase) * 0.022;
      }
      const flicker = Math.sin(t * 6.2 + phase) * 0.10 + Math.sin(t * 11.4 + phase * 1.9) * 0.05;
      if (item.flameMesh) {
        const sx = 1 + flicker * 0.2;
        const sy = 1 + flicker * 0.45;
        item.flameMesh.scale.set(
          item.baseFlameScale.x * sx,
          item.baseFlameScale.y * sy,
          item.baseFlameScale.z * sx
        );
      }
      if (item.light) {
        item.light.intensity = 1.35 + flicker * 1.1;
      }
      if (item.poolMesh?.userData?.outerMat) {
        item.poolMesh.userData.outerMat.opacity = 0.16 + flicker * 0.035;
        item.poolMesh.userData.innerMat.opacity = 0.24 + flicker * 0.05;
      }
    }

    for (const f of crownFireflyActors) {
      if (reducedMotion || t === 0) {
        f.group.position.copy(f.basePos);
        f.halo.scale.setScalar(1);
        f.haloMat.opacity = 0.30;
        continue;
      }
      const pulse = 0.55 + 0.45 * Math.sin(t * 2.2 + f.phase);
      f.group.position.set(
        f.basePos.x + Math.sin(t * 0.6 + f.phase) * 0.08,
        f.basePos.y + Math.sin(t * 1.1 + f.phase * 1.3) * 0.05,
        f.basePos.z + Math.cos(t * 0.55 + f.phase) * 0.08
      );
      f.halo.scale.setScalar(0.84 + pulse * 0.38);
      f.haloMat.opacity = 0.16 + pulse * 0.26;
    }

    for (const tw of twinkleActors) {
      if (reducedMotion || t === 0) {
        tw.group.position.copy(tw.basePos);
        tw.starMesh.rotation.y = tw.phase;
        const staticScale = 0.86 * oakTwinkleBoost;
        tw.starMesh.scale.setScalar(tw.baseStarScale * staticScale);
        tw.haloMesh.scale.setScalar(tw.baseHaloScale * staticScale);
        tw.starMat.opacity = Math.min(1, 0.78 * oakTwinkleBoost);
        tw.haloMat.opacity = Math.min(0.48, 0.22 * oakTwinkleBoost);
        continue;
      }

      // Crisp star twinkle wave (sharp bright gleam tapering down to a soft glint)
      const wave = 0.5 + 0.5 * Math.sin(t * tw.speed + tw.phase);
      const gleam = Math.pow(wave, 1.8);
      const starMul = (0.38 + 0.84 * gleam) * oakTwinkleBoost;
      const haloMul = (0.55 + 0.75 * gleam) * oakTwinkleBoost;

      tw.group.position.set(
        tw.basePos.x + Math.sin(t * 0.55 + tw.phase) * 0.045,
        tw.basePos.y + Math.sin(t * 0.95 + tw.phase * 1.4) * 0.055,
        tw.basePos.z + Math.cos(t * 0.50 + tw.phase) * 0.045
      );
      tw.starMesh.rotation.y = tw.phase + t * 0.7;
      tw.starMesh.scale.setScalar(tw.baseStarScale * starMul);
      tw.haloMesh.scale.setScalar(tw.baseHaloScale * haloMul);
      tw.starMat.opacity = Math.min(1, (0.28 + 0.72 * gleam) * oakTwinkleBoost);
      tw.haloMat.opacity = Math.min(0.52, (0.08 + 0.28 * gleam) * oakTwinkleBoost);
    }
  }

  return { group, lanternGlows, oakEntry, crownFireflyAnchors, loadedModels, update };
}
