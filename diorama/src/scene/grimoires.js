import * as THREE from 'three';

export const BOOK_PALETTE = Object.freeze([
  0x81679b, // plum
  0x4f7879, // teal
  0x925e78, // rosewood
  0x546d96, // slate blue
  0x9a7b58, // ochre
  0x865f56, // chestnut
]);

const RIBBON_COLORS = Object.freeze([
  0xa84252, // crimson silk
  0xc99c4e, // antique gold silk
  0x4c7c9b, // sapphire silk
]);

const LANGUAGE_ACCENT_HEX = Object.freeze({
  Python: 0x4b8bbe,
  Rust: 0xdea584,
  JavaScript: 0xf1e05a,
  TypeScript: 0x3178c6,
  Java: 0xb07219,
  HTML: 0xe34c26,
  CSS: 0x563d7c,
  'C++': 0xf34b7d,
  C: 0x7b8499,
  Go: 0x00add8,
  Shell: 0x89e051,
});

function blendHex(baseHex, accentHex, amount = 0.35) {
  const c = new THREE.Color(baseHex);
  c.lerp(new THREE.Color(accentHex), amount);
  return c.getHex();
}

function makeUnitBevelBoardGeometry() {
  const w = 0.96;
  const d = 0.96;
  const r = 0.04;
  const hw = w * 0.5;
  const hd = d * 0.5;

  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hd);
  shape.lineTo(hw - r, -hd);
  shape.quadraticCurveTo(hw, -hd, hw, -hd + r);
  shape.lineTo(hw, hd - r);
  shape.quadraticCurveTo(hw, hd, hw - r, hd);
  shape.lineTo(-hw + r, hd);
  shape.quadraticCurveTo(-hw, hd, -hw, hd - r);
  shape.lineTo(-hw, -hd + r);
  shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: 0.76,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.02,
    bevelThickness: 0.12,
    curveSegments: 4,
  });

  // Rotate extrusion (+Z -> +Y) and normalize to exact X/Z in [-0.5, 0.5], Y in [0, 1]
  geom.rotateX(-Math.PI / 2);
  geom.computeBoundingBox();
  const bb = geom.boundingBox;
  const sx = 1 / Math.max(1e-6, bb.max.x - bb.min.x);
  const sy = 1 / Math.max(1e-6, bb.max.y - bb.min.y);
  const sz = 1 / Math.max(1e-6, bb.max.z - bb.min.z);
  const cx = (bb.min.x + bb.max.x) * 0.5;
  const cz = (bb.min.z + bb.max.z) * 0.5;
  geom.translate(-cx, -bb.min.y, -cz);
  geom.scale(sx, sy, sz);
  geom.computeVertexNormals();
  return geom;
}

function makeUnitLongSpineGeometry() {
  // Cylinder along X (long book binding axis), radius 0.5 in Y/Z,
  // normalized so X in [-0.5, 0.5], Y in [0, 1], Z in [-0.5, 0.5].
  const geom = new THREE.CylinderGeometry(0.5, 0.5, 1.0, 14);
  geom.rotateZ(Math.PI / 2);
  geom.translate(0, 0.5, 0);
  geom.computeVertexNormals();
  return geom;
}

function makeUnitDiamondGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.5);
  shape.lineTo(0.5, 0);
  shape.lineTo(0, 0.5);
  shape.lineTo(-0.5, 0);
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: 1.0,
    bevelEnabled: false,
    steps: 1,
  });
  geom.rotateX(-Math.PI / 2);
  geom.computeBoundingBox();
  const bb = geom.boundingBox;
  geom.translate(0, -bb.min.y, 0);
  geom.computeVertexNormals();
  return geom;
}

function makeUnitMedallionRingGeometry() {
  const outer = new THREE.Shape();
  outer.absarc(0, 0, 0.5, 0, Math.PI * 2, false);
  const hole = new THREE.Path();
  hole.absarc(0, 0, 0.33, 0, Math.PI * 2, true);
  outer.holes.push(hole);

  const geom = new THREE.ExtrudeGeometry(outer, {
    depth: 1.0,
    bevelEnabled: false,
    steps: 1,
    curveSegments: 18,
  });
  geom.rotateX(-Math.PI / 2);
  geom.computeBoundingBox();
  const bb = geom.boundingBox;
  geom.translate(0, -bb.min.y, 0);
  geom.computeVertexNormals();
  return geom;
}

function makeUnitCornerBracketGeometry() {
  // L-shaped antique brass corner protector in XZ covering [0..1] along +X and +Z, Y in [0..1]
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(1.0, 0);
  shape.lineTo(1.0, 0.28);
  shape.lineTo(0.42, 0.28);
  shape.lineTo(0.28, 0.42);
  shape.lineTo(0.28, 1.0);
  shape.lineTo(0, 1.0);
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: 1.0,
    bevelEnabled: false,
    steps: 1,
  });
  geom.rotateX(-Math.PI / 2);
  geom.computeBoundingBox();
  const bb = geom.boundingBox;
  geom.translate(0, -bb.min.y, 0);
  geom.computeVertexNormals();
  return geom;
}

function darkenHex(hex, factor = 0.78) {
  const c = new THREE.Color(hex);
  c.multiplyScalar(factor);
  return c.getHex();
}

function makeUnitVerticalSpineGeometry() {
  // Cylinder along Y (upright book spine axis), radius 0.5 in X/Z,
  // normalized so X in [-0.5, 0.5], Y in [0, 1], Z in [-0.5, 0.5].
  const geom = new THREE.CylinderGeometry(0.5, 0.5, 1.0, 14);
  geom.translate(0, 0.5, 0);
  geom.computeVertexNormals();
  return geom;
}

function makeChiseledStoneGeometry() {
  // Crisp flat-shaded chamfered ashlar stone block matching ruin.glb's faceted polygonal masonry
  // (unlike rounded leather-board geometry). Normalized to X,Z in [-0.5, 0.5], Y in [0, 1].
  const hw = 0.48;
  const hd = 0.48;
  const ch = 0.045;

  const shape = new THREE.Shape();
  shape.moveTo(-hw + ch, -hd);
  shape.lineTo(hw - ch, -hd);
  shape.lineTo(hw, -hd + ch);
  shape.lineTo(hw, hd - ch);
  shape.lineTo(hw - ch, hd);
  shape.lineTo(-hw + ch, hd);
  shape.lineTo(-hw, hd - ch);
  shape.lineTo(-hw, -hd + ch);
  shape.closePath();

  const extruded = new THREE.ExtrudeGeometry(shape, {
    depth: 0.88,
    bevelEnabled: true,
    bevelSegments: 1,
    steps: 1,
    bevelSize: 0.02,
    bevelThickness: 0.06,
    curveSegments: 1,
  });
  extruded.rotateX(-Math.PI / 2);
  extruded.computeBoundingBox();
  const bb = extruded.boundingBox;
  const sx = 1 / Math.max(1e-6, bb.max.x - bb.min.x);
  const sy = 1 / Math.max(1e-6, bb.max.y - bb.min.y);
  const sz = 1 / Math.max(1e-6, bb.max.z - bb.min.z);
  const cx = (bb.min.x + bb.max.x) * 0.5;
  const cz = (bb.min.z + bb.max.z) * 0.5;
  extruded.translate(-cx, -bb.min.y, -cz);
  extruded.scale(sx, sy, sz);

  // Ensure non-indexed flat-shaded faces so every chamfer facet catches the 4-step toon ramp like ruin.glb
  let flat = extruded;
  if (extruded.index) {
    flat = extruded.toNonIndexed();
    extruded.dispose();
  }
  flat.computeVertexNormals();
  return flat;
}

function makeIvyLeafGeometry() {
  // Pointed, subtly folded botanical ivy leaf rooted at stem origin (0, 0, 0) extending along +Y
  // with slight organic camber along +Z so it reads crisply from every orbit angle.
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
  const midSpine = [0, 0.52, 0.14];
  const leftLobe = [-0.46, 0.34, 0.04];
  const rightLobe = [0.46, 0.34, 0.04];
  const leftShoulder = [-0.30, 0.68, 0.06];
  const rightShoulder = [0.30, 0.68, 0.06];
  const tip = [0, 1.0, -0.06];

  // Left half (folded along central vein)
  pushTri(base, leftLobe, midSpine);
  pushTri(leftLobe, leftShoulder, midSpine);
  pushTri(leftShoulder, tip, midSpine);
  // Right half
  pushTri(base, midSpine, rightLobe);
  pushTri(rightLobe, midSpine, rightShoulder);
  pushTri(rightShoulder, midSpine, tip);

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return geom;
}

function makeRuinMossySlabGeometry(w, h, d, worldBaseY, baseHex = 0xb8bfd2, seed = 0) {
  // Builds a flat-shaded structural stone slab with ruin.glb's exact vertex-color limestone
  // & lower-base moss gradient (matching retintRuinColor in landmarks.js: y < 0.55 blends to 0x4c695e).
  const segX = Math.max(1, Math.round(w / 0.24));
  const segY = Math.max(1, Math.round(h / 0.16));
  const segZ = Math.max(1, Math.round(d / 0.24));
  const indexed = new THREE.BoxGeometry(w, h, d, segX, segY, segZ);
  indexed.translate(0, h * 0.5, 0);
  const geom = indexed.toNonIndexed();
  indexed.dispose();
  geom.computeVertexNormals();

  const pos = geom.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const baseCol = new THREE.Color(baseHex);
  const highCol = new THREE.Color(0xc8cfe0);
  const midCol = new THREE.Color(0x9ca4ba);
  const mossCol = new THREE.Color(0x4c695e);
  const scratch = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const lx = pos.getX(i);
    const ly = pos.getY(i);
    const lz = pos.getZ(i);
    const wy = worldBaseY + ly;

    // Subtle limestone course tone variation matching ruin.glb's dominant lit/high band
    const courseBand = Math.floor(wy / 0.16);
    const blockWave = Math.sin((lx + seed * 0.37) * 4.2 + courseBand * 1.9 + lz * 3.1);
    scratch.copy(baseCol);
    if (blockWave > 0.25) {
      scratch.lerp(highCol, (blockWave - 0.25) * 0.55);
    } else if (blockWave < -0.35) {
      scratch.lerp(midCol, (-blockWave - 0.35) * 0.35);
    }

    // Smooth mossy footing tint near the meadow grass (exact retintRuinColor formula)
    if (wy < 0.52) {
      const patch = 0.5 + 0.5 * Math.sin((lx + seed) * 3.1 + lz * 2.7);
      const mossMix = Math.max(0, Math.min(1, (0.52 - wy) / 0.52)) * 0.42 * patch;
      scratch.lerp(mossCol, mossMix);
    }

    colors[i * 3 + 0] = scratch.r;
    colors[i * 3 + 1] = scratch.g;
    colors[i * 3 + 2] = scratch.b;
  }

  geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geom;
}

function makeTaperedVineTubeGeometry(curve, tubularSegments, rStart, rEnd, radialSegments = 5) {
  const geom = new THREE.TubeGeometry(curve, tubularSegments, 1.0, radialSegments, false);
  const pos = geom.attributes.position;
  const ringStride = radialSegments + 1;
  const center = new THREE.Vector3();
  const v = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    curve.getPointAt(t, center);
    const radius = rStart + (rEnd - rStart) * t;
    for (let j = 0; j < ringStride; j++) {
      const idx = i * ringStride + j;
      v.fromBufferAttribute(pos, idx);
      v.sub(center).multiplyScalar(radius).add(center);
      pos.setXYZ(idx, v.x, v.y, v.z);
    }
  }
  const flat = geom.toNonIndexed();
  geom.dispose();
  flat.computeVertexNormals();
  return flat;
}

/**
 * Builds the centerpiece ruined stone & timber library shelf sculpted in the exact style
 * and 0.16-course masonry grammar of ruin.glb (monolithic flat-shaded vertex-colored limestone
 * silhouette, flush un-outlined ashlar stone relief, stepped crenelated capstones, weathered
 * timber planks with wrought-iron brackets & alcove sconce, sculpted moss cushions, and
 * organic climbing/cascading vines with pointed botanical leaves).
 */
function buildRuinedLibraryShelf(look, shelf, chiseledStoneGeom, boxUnitGeom) {
  const shelfGroup = new THREE.Group();
  shelfGroup.name = 'ruined-library-shelf';
  shelfGroup.position.set(shelf.x, 0, shelf.z);
  shelfGroup.rotation.y = shelf.yaw;

  // Monolithic structural stone material (vertex-colored limestone + mossy base, matching ruin.glb)
  const monolithMat = look.toon(0xffffff, {
    vertexColors: true,
    outline: true,
    stroke: 0.0030,
  });

  // Flush ashlar surface stones (NO internal black outlines so wall reads cohesive like ruin.glb!)
  const ashlarHighMat = look.toon(0xc8cfe0, { outline: false });
  const ashlarLitMat = look.toon(0xbac1d4, { outline: false });
  const ashlarSoftMat = look.toon(0xadb5c9, { outline: false });
  const ashlarMidMat = look.toon(0x98a1b7, { outline: false });
  const ashlarMossMat = look.toon(0x6d847d, { outline: false });

  // Standalone silhouette blocks (broken capstones, plinth steps, corner quoins, ground rubble)
  const capHighMat = look.toon(0xc8cfe0, { outline: true, stroke: 0.0028 });
  const capLitMat = look.toon(0xb6bdd0, { outline: true, stroke: 0.0028 });
  const capMidMat = look.toon(0x959db4, { outline: true, stroke: 0.0026 });
  const trimDeepMat = look.toon(0x677089, { outline: false });

  // Weathered timber planks matching C_BARK (oak tree & lantern posts)
  const woodMidMat = look.toon(0x634b46, { outline: true, stroke: 0.0022 });
  const woodLitMat = look.toon(0x765b53, { outline: false });
  const woodDarkMat = look.toon(0x473632, { outline: true, stroke: 0.0020 });

  // Wrought iron & sconce lantern glow matching lantern.glb
  const ironDarkMat = look.toon(0x2f3547, { outline: true, stroke: 0.0018 });
  const ironLitMat = look.toon(0x484f69, { outline: false });
  const flameMat = look.flat(0xfff9e2);
  const glassMat = look.flat(0xffe7a6, { transparent: true, opacity: 0.56 });

  // Exact oak/bush/ruin-moss foliage palette for organic vines & moss cushions
  // Note: vine stems & leaves stay un-outlined (like flora.js) so thin vines never render as black wire!
  const vineStemMat = look.toon(0x2e4a4c, { outline: false });
  const mossDarkMat = look.toon(0x3a5a52, { outline: true, stroke: 0.0016 });
  const mossMidMat = look.toon(0x4f7467, { outline: true, stroke: 0.0014 });
  const leafMats = [
    look.toon(0x335353, { outline: false, side: THREE.DoubleSide }),
    look.toon(0x446a60, { outline: false, side: THREE.DoubleSide }),
    look.toon(0x587f70, { outline: false, side: THREE.DoubleSide }),
    look.toon(0x6e9581, { outline: false, side: THREE.DoubleSide }),
  ];
  const mortarJointMat = look.toon(0x7c849d, { outline: false });
  const blossomMat = look.toon(0xb8d4ff, { outline: false, side: THREE.DoubleSide });
  const blossomCenterMat = look.flat(0xfff0b8);

  const ashlarPalette = [ashlarLitMat, ashlarHighMat, ashlarLitMat, ashlarSoftMat, ashlarHighMat, ashlarMidMat];
  const rubbleGeom = new THREE.DodecahedronGeometry(1, 0);
  const ivyLeafGeom = makeIvyLeafGeometry();

  const addMonolith = (name, w, h, d, x, y, z, { baseHex = 0xb8bfd2, seed = 0, rotY = 0, rotZ = 0 } = {}) => {
    const geom = makeRuinMossySlabGeometry(w, h, d, y, baseHex, seed);
    const mesh = new THREE.Mesh(geom, monolithMat);
    mesh.name = name;
    mesh.position.set(x, y, z);
    mesh.rotation.set(0, rotY, rotZ);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    shelfGroup.add(mesh);
    return mesh;
  };

  const addStone = (name, w, h, d, x, y, z, mat, { rotX = 0, rotY = 0, rotZ = 0, chiseled = true, cast = true } = {}) => {
    const mesh = new THREE.Mesh(chiseled ? chiseledStoneGeom : boxUnitGeom, mat);
    mesh.name = name;
    mesh.scale.set(w, h, d);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rotX, rotY, rotZ);
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    shelfGroup.add(mesh);
    return mesh;
  };

  const fillRatio = Number.isFinite(shelf.fillRatio) ? shelf.fillRatio : 0.3;
  const rowEndX = shelf.rowEndX || {};
  const isWornState = fillRatio < 0.55;
  const topShelfEmpty = rowEndX[2] === null || rowEndX[2] === undefined;
  const courseH = 0.16; // EXACT ruin.glb course height!

  // -------------------------------------------------------------------------
  // 1. Grounded Stepped Plinth Footing + Entrance Flagstones (y = 0 .. 0.12)
  // -------------------------------------------------------------------------
  addMonolith('shelf-plinth-main', 1.96, 0.12, 0.46, 0, 0, -0.01, { baseHex: 0xb0b8cc, seed: 1 });
  // Weathered front entrance threshold flagstones (flush at y = 0, cleanly clear of plinth maxZ=0.22 and each other)
  addStone('shelf-step-left', 0.48, 0.052, 0.20, -0.47, 0, 0.35, capLitMat, { rotY: 0.02, cast: false });
  addStone('shelf-step-mid', 0.50, 0.056, 0.21, 0.08, 0, 0.36, capHighMat, { rotY: -0.03, cast: false });
  if (!isWornState) {
    addStone('shelf-step-right', 0.34, 0.048, 0.18, 0.56, 0, 0.35, capMidMat, { rotY: 0.05, cast: false });
  } else {
    addStone('shelf-step-right-broken', 0.22, 0.044, 0.15, 0.53, 0, 0.35, capMidMat, { rotY: 0.10, cast: false });
  }

  // -------------------------------------------------------------------------
  // 2. Monolithic Ruined Stone Piers & Stepped Back Wall (0.16 course rhythm)
  // -------------------------------------------------------------------------
  const leftPierH = isWornState ? 7 * courseH : 8 * courseH; // 1.12 (top y=1.24) or 1.28 (top y=1.40)
  const rightPierH = isWornState ? 3.5 * courseH : 4.5 * courseH; // 0.56 (top y=0.68) or 0.72 (top y=0.84)

  // Left intact stone pier + stepped pilaster cheek (exact ruin.glb cool-limestone luminance)
  // Pier spans X in [-0.95, -0.73], Z in [-0.23, +0.21]
  addMonolith('shelf-pier-left', 0.22, leftPierH, 0.44, -0.84, 0.12, -0.01, { baseHex: 0xb1b8cb, seed: 2 });
  // Subtle chamfered vertical pilaster trim along outer front edge of left pier (echoes ruin.glb piers)
  addStone('shelf-pilaster-l', 0.050, leftPierH * 0.92, 0.036, -0.945, 0.12, 0.195, ashlarLitMat, { chiseled: false, cast: false });

  // Right broken stone pier (spans X in [+0.73, +0.95], Z in [-0.23, +0.21])
  addMonolith('shelf-pier-right', 0.22, rightPierH, 0.44, 0.84, 0.12, -0.01, { baseHex: 0xb1b8cb, seed: 3 });

  // Stepped solid stone back wall flush with pier rear face (Z in [-0.23, -0.11]) and strictly between piers (X in [-0.73, +0.73])
  // Tier 1: lower full-width wall (y = 0.12 .. 0.60)
  addMonolith('shelf-back-tier-0', 1.46, 0.48, 0.12, 0.0, 0.12, -0.17, { baseHex: 0xb2b9cc, seed: 4 });
  // Tier 2: middle wall stepping down on the broken right (y = 0.60 .. 0.92)
  const tier1W = isWornState ? 1.16 : 1.42;
  const tier1X = -0.73 + tier1W * 0.5;
  addMonolith('shelf-back-tier-1', tier1W, 0.32, 0.12, tier1X, 0.60, -0.17, { baseHex: 0xb6bdd0, seed: 5 });
  // Tier 3: upper-left wall (y = 0.92 .. 1.16 / 1.24)
  const tier2W = isWornState ? 0.82 : 1.10;
  const tier2X = -0.73 + tier2W * 0.5;
  addMonolith('shelf-back-tier-2', tier2W, isWornState ? 0.24 : 0.32, 0.12, tier2X, 0.92, -0.17, { baseHex: 0xbac1d4, seed: 6 });

  // Subtle recessed mid-grey horizontal & running-bond mortar seams placed strictly flush on each wall face
  // (back face z = -0.231, interior face z = -0.109 — zero floating sticks behind piers or inside book bays!)
  const addSurfaceMortar = (prefix, x0, x1, y, zFace, seed) => {
    const span = x1 - x0;
    if (span < 0.18) return;
    addStone(`${prefix}-h`, span, 0.009, 0.004, (x0 + x1) * 0.5, y - 0.0045, zFace, mortarJointMat, { chiseled: false, cast: false });
    const count = Math.max(1, Math.round(span / 0.34));
    const step = span / count;
    const offset = (seed % 2) * (step * 0.45);
    for (let i = 1; i < count; i++) {
      const vx = x0 + i * step - offset * 0.5;
      if (vx > x0 + 0.08 && vx < x1 - 0.08) {
        addStone(`${prefix}-v-${i}`, 0.009, courseH - 0.010, 0.004, vx, y + 0.005, zFace, mortarJointMat, { chiseled: false, cast: false });
      }
    }
  };
  const backRows = [
    ['c1', -0.73, 0.73, 0.28, 1],
    ['c2', -0.73, 0.73, 0.44, 2],
    ['c3', -0.73, -0.73 + tier1W, 0.60, 3],
    ['c4', -0.73, -0.73 + tier1W, 0.76, 4],
    ['c5', -0.73, -0.73 + tier2W, 0.92, 5],
    ['c6', -0.73, -0.73 + tier2W, 1.08, 6],
  ];
  for (const [tag, x0, x1, y, seed] of backRows) {
    addSurfaceMortar(`mortar-rear-${tag}`, x0, x1, y, -0.232, seed);
    addSurfaceMortar(`mortar-bay-${tag}`, x0, x1, y, -0.108, seed);
  }
  // Subtle horizontal mortar seams wrapping the piers cleanly
  for (let c = 1; c < Math.floor(leftPierH / courseH); c++) {
    addStone(`mortar-pl-${c}`, 0.224, 0.008, 0.444, -0.84, 0.12 + c * courseH - 0.004, -0.01, mortarJointMat, { chiseled: false, cast: false });
  }
  for (let c = 1; c < Math.floor(rightPierH / courseH); c++) {
    addStone(`mortar-pr-${c}`, 0.224, 0.008, 0.444, 0.84, 0.12 + c * courseH - 0.004, -0.01, mortarJointMat, { chiseled: false, cast: false });
  }

  // Subtle recessed Gothic arched niche molding flush on intact upper-left inside back wall (front face at z = -0.100, clear of all books!)
  addStone('shelf-niche-jamb-l', 0.042, 0.46, 0.012, -0.58, 0.60, -0.106, trimDeepMat, { chiseled: false, cast: false });
  addStone('shelf-niche-jamb-r', 0.042, 0.46, 0.012, -0.18, 0.60, -0.106, trimDeepMat, { chiseled: false, cast: false });
  addStone('shelf-niche-arch-l', 0.22, 0.040, 0.012, -0.48, 1.055, -0.106, trimDeepMat, { rotZ: 0.42, chiseled: false, cast: false });
  addStone('shelf-niche-arch-r', 0.22, 0.040, 0.012, -0.28, 1.055, -0.106, trimDeepMat, { rotZ: -0.42, chiseled: false, cast: false });

  // Flush, UN-OUTLINED chiseled ashlar relief strictly on the REAR face (z <= -0.232)
  // Gives subtle cohesive limestone masonry articulation from rear orbit without dark missing-stone holes or clipping into books!
  const addRearAshlarRelief = (prefix, x0, x1, y, seed, lowMoss = false) => {
    const span = x1 - x0;
    if (span < 0.20) return;
    const count = Math.max(1, Math.round(span / 0.34));
    const seam = 0.014;
    const bw = (span - seam * (count - 1)) / count;
    for (let i = 0; i < count; i++) {
      const bx = x0 + bw * 0.5 + i * (bw + seam);
      const proud = 0.006 + ((seed + i * 7) % 3) * 0.003;
      const mat = lowMoss && (seed + i) % 4 === 0
        ? ashlarMossMat
        : ashlarPalette[(seed * 2 + i * 3) % ashlarPalette.length];
      addStone(`${prefix}-${i}`, bw, courseH - 0.014, proud, bx, y + 0.007, -0.231 - proud * 0.45, mat, { cast: false });
    }
  };

  addRearAshlarRelief('ashlar-b0', -0.71, 0.71, 0.12, 1, true);
  addRearAshlarRelief('ashlar-b1', -0.71, 0.71, 0.28, 2, true);
  addRearAshlarRelief('ashlar-b2', -0.71, 0.71, 0.44, 3, false);
  addRearAshlarRelief('ashlar-b3', -0.71, -0.73 + tier1W - 0.02, 0.60, 4, false);
  addRearAshlarRelief('ashlar-b4', -0.71, -0.73 + tier1W - 0.04, 0.76, 5, false);
  addRearAshlarRelief('ashlar-b5', -0.71, -0.73 + tier2W - 0.02, 0.92, 6, false);

  // Corner quoins wrapping the left & right piers at 0.16 course intervals (un-outlined flush stones)
  const leftQuoinCourses = Math.floor(leftPierH / courseH);
  for (let c = 0; c < leftQuoinCourses; c++) {
    if (c % 2 === 1) continue;
    const cy = 0.12 + c * courseH;
    const mat = c === 0 ? ashlarMossMat : ashlarPalette[c % ashlarPalette.length];
    addStone(`quoin-l-${c}`, 0.234, courseH - 0.012, 0.22, -0.84, cy + 0.006, 0.095, mat, { cast: false });
  }
  const rightQuoinCourses = Math.floor(rightPierH / courseH);
  for (let c = 0; c < rightQuoinCourses; c++) {
    if (c % 2 === 1) continue;
    const cy = 0.12 + c * courseH;
    const mat = c === 0 ? ashlarMossMat : ashlarPalette[(c + 2) % ashlarPalette.length];
    addStone(`quoin-r-${c}`, 0.234, courseH - 0.012, 0.22, 0.84, cy + 0.006, 0.095, mat, { cast: false });
  }

  // Stepped crenelated capstones crowning the ruined silhouette — strictly horizontal, flush, and non-overlapping
  const leftTopY = 0.12 + leftPierH;
  const tier2TopY = 0.92 + (isWornState ? 0.24 : 0.32);
  addStone('shelf-cap-l0', 0.23, 0.14, 0.44, -0.84, leftTopY - 0.010, -0.01, capHighMat);
  addStone('shelf-cap-l1', 0.32, 0.15, 0.14, -0.55, tier2TopY - 0.010, -0.17, capLitMat);
  addStone('shelf-cap-l2', 0.28, 0.11, 0.14, -0.23, tier2TopY - 0.010, -0.17, capHighMat);
  if (!isWornState) {
    addStone('shelf-cap-l3', 0.24, 0.10, 0.14, 0.06, tier2TopY - 0.010, -0.17, capLitMat);
    addStone('shelf-cap-mid', 0.26, 0.13, 0.14, 0.44, 0.910, -0.17, capMidMat);
  } else {
    addStone('shelf-cap-step-a', 0.28, 0.13, 0.14, 0.20, 0.910, -0.17, capLitMat);
    addStone('shelf-cap-step-b', 0.24, 0.12, 0.14, 0.54, 0.590, -0.17, capMidMat);
  }
  // Stepped broken cap crowning the right crumbled pier (cleanly separated in Z with zero overlap)
  const rightTopY = 0.12 + rightPierH;
  addStone('shelf-cap-r0', 0.22, 0.13, 0.24, 0.84, rightTopY - 0.010, -0.105, capLitMat);
  addStone('shelf-cap-r1', 0.16, 0.08, 0.16, 0.83, rightTopY - 0.010, 0.115, capMidMat);

  // -------------------------------------------------------------------------
  // 3. Weathered Timber Bookshelves, Stone Corbels & Wrought-Iron Straps
  // -------------------------------------------------------------------------
  const addTimberShelf = (prefix, width, xCenter, yBase, { brokenRight = false, sagZ = 0, includeCleat = true } = {}) => {
    // Primary weathered oak shelf plank spanning Z in [-0.11, +0.20] (flush against back wall, zero overlap)
    addStone(`${prefix}-plank`, width, 0.042, 0.31, xCenter, yBase, 0.045, woodMidMat, { chiseled: false, rotZ: sagZ });
    addStone(`${prefix}-lip`, width - 0.02, 0.022, 0.020, xCenter, yBase + 0.009, 0.206, woodLitMat, { chiseled: false, cast: false, rotZ: sagZ });
    if (includeCleat) {
      addStone(`${prefix}-cleat`, width - 0.06, 0.020, 0.06, xCenter, yBase - 0.020, -0.055, woodDarkMat, { chiseled: false, cast: false, rotZ: sagZ });
    }

    if (brokenRight) {
      // Splintered snapped end-piece kept above y = 0.945 so tall books underneath stay completely clear
      const breakX = xCenter + width * 0.5 + 0.055;
      addStone(`${prefix}-splinter-a`, 0.14, 0.032, 0.22, breakX, yBase - 0.018, 0.03, woodDarkMat, { chiseled: false, rotZ: -0.22, rotY: 0.06 });
      addStone(`${prefix}-splinter-b`, 0.09, 0.024, 0.12, breakX + 0.04, yBase - 0.028, -0.04, woodMidMat, { chiseled: false, rotZ: -0.30, rotY: -0.10 });
    }
  };

  // Bottom full shelf resting directly on plinth (top at y = 0.16)
  addTimberShelf('shelf-plank-0', 1.46, 0, 0.118, { includeCleat: false });
  // Middle eye-level shelf (top at y = 0.60)
  addTimberShelf('shelf-plank-1', 1.46, 0, 0.558);

  // Compact timber corbel brackets tucked cleanly against piers (y in [0.503, 0.558], inner X at ±0.686 -> clears all 0.33-tall books!)
  addStone('shelf-corbel-l', 0.052, 0.055, 0.24, -0.712, 0.503, 0.04, woodDarkMat, { chiseled: false });
  addStone('shelf-corbel-r', 0.052, 0.055, 0.24, 0.712, 0.503, 0.04, woodDarkMat, { chiseled: false });
  // Wrought-iron corner straps flush on the front lip face (zero Z-fighting with plank)
  addStone('shelf-iron-strap-l', 0.075, 0.026, 0.012, -0.685, 0.566, 0.214, ironDarkMat, { chiseled: false, cast: false });
  addStone('shelf-iron-strap-r', 0.075, 0.026, 0.012, 0.685, 0.566, 0.214, ironDarkMat, { chiseled: false, cast: false });

  // Top broken timber shelf (top at y = 1.04 when intact; shorter & snapped when empty)
  if (topShelfEmpty) {
    addTimberShelf('shelf-plank-2', 0.76, -0.35, 0.996, { brokenRight: true, sagZ: -0.022 });
    addStone('shelf-corbel-top-l', 0.052, 0.054, 0.24, -0.712, 0.942, 0.04, woodDarkMat, { chiseled: false });
    // Fallen weathered timber plank resting cleanly on the meadow past the right rubble (zero overlap!)
    addStone('shelf-fallen-plank', 0.42, 0.032, 0.14, 1.14, 0, 0.38, woodDarkMat, { chiseled: false, rotY: -0.42 });
  } else {
    addTimberShelf('shelf-plank-2', 1.02, -0.22, 0.998, { brokenRight: true, sagZ: 0 });
    addStone('shelf-corbel-top-l', 0.052, 0.054, 0.24, -0.712, 0.944, 0.04, woodDarkMat, { chiseled: false });
  }

  // Fallen weathered rubble shards on EMPTY right-hand shelf spaces (strictly past rowEndX + 0.16)
  if (typeof rowEndX[0] === 'number' && rowEndX[0] < 0.24) {
    addStone('shelf-debris-s0-a', 0.14, 0.075, 0.12, 0.52, 0.16, 0.05, capLitMat, { rotY: 0.36 });
    addStone('shelf-debris-s0-b', 0.09, 0.052, 0.085, 0.37, 0.16, -0.01, capMidMat, { rotY: -0.48 });
  }
  if (typeof rowEndX[1] === 'number' && rowEndX[1] < 0.24) {
    addStone('shelf-debris-s1-a', 0.13, 0.07, 0.11, 0.48, 0.60, 0.01, capHighMat, { rotY: -0.30 });
    addStone('shelf-debris-s1-b', 0.085, 0.05, 0.08, 0.60, 0.60, 0.08, capMidMat, { rotY: 0.54 });
  }

  // -------------------------------------------------------------------------
  // 4. Proportional Wrought-Iron Alcove Sconce Lantern (mounted cleanly on front-left pier, clear of all books & vines)
  // -------------------------------------------------------------------------
  addStone('shelf-sconce-arm', 0.024, 0.022, 0.13, -0.77, 1.15, 0.24, ironDarkMat, { chiseled: false, cast: false });
  addStone('shelf-sconce-cap', 0.088, 0.026, 0.088, -0.77, 1.115, 0.28, ironLitMat, { chiseled: false, cast: false });
  addStone('shelf-sconce-glass', 0.064, 0.082, 0.064, -0.77, 1.035, 0.28, glassMat, { chiseled: false, cast: false });
  addStone('shelf-sconce-flame', 0.028, 0.042, 0.028, -0.77, 1.05, 0.28, flameMat, { chiseled: false, cast: false });
  addStone('shelf-sconce-base', 0.082, 0.020, 0.082, -0.77, 1.016, 0.28, ironDarkMat, { chiseled: false, cast: false });

  const alcoveLight = new THREE.PointLight(0xffdca0, 0.58, 3.4, 1.6);
  alcoveLight.name = 'shelf-alcove-light';
  alcoveLight.position.set(-0.14, 0.92, 0.66);
  shelfGroup.add(alcoveLight);

  // -------------------------------------------------------------------------
  // 5. Fallen Ruined Limestone Blocks & Chipped Rubble (matching ruin-house-debris)
  // -------------------------------------------------------------------------
  addStone('shelf-rubble-0', 0.22, 0.12, 0.15, 1.08, 0, 0.08, capLitMat, { rotY: 0.36 });
  addStone('shelf-rubble-1', 0.18, 0.10, 0.14, 1.04, 0, -0.17, capHighMat, { rotY: -0.52 });
  addStone('shelf-rubble-2', 0.15, 0.09, 0.12, 1.26, 0, -0.02, capMidMat, { rotY: 0.78 });
  addStone('shelf-rubble-3', 0.15, 0.09, 0.12, 1.09, 0.122, 0.07, capLitMat, { rotY: -0.24, rotZ: 0.06 });
  addStone('shelf-rubble-4', 0.14, 0.08, 0.11, -1.06, 0, 0.15, capMidMat, { rotY: 0.62 });
  if (isWornState) {
    addStone('shelf-rubble-worn-0', 0.16, 0.09, 0.12, 0.79, 0, 0.37, capLitMat, { rotY: 0.22 });
  }

  // Small chipped polygonal rubble stones nestled along base & rubble piles
  const pebbleSpecs = [
    [0.98, 0.032, 0.22, 0.055, 0.038, 0.048, capMidMat, 0.5],
    [1.18, 0.028, 0.16, 0.046, 0.032, 0.042, capLitMat, 1.4],
    [-0.98, 0.030, -0.18, 0.052, 0.036, 0.044, capMidMat, 2.1],
    [0.74, 0.026, -0.28, 0.048, 0.034, 0.044, capHighMat, 0.9],
  ];
  pebbleSpecs.forEach(([x, y, z, sx, sy, sz, mat, ry], idx) => {
    const pebble = new THREE.Mesh(rubbleGeom, mat);
    pebble.name = `shelf-pebble-${idx}`;
    pebble.scale.set(sx, sy, sz);
    pebble.position.set(x, y, z);
    pebble.rotation.set(0.2 * idx, ry, 0.12 * idx);
    pebble.updateMatrixWorld(true);
    const pb = new THREE.Box3().setFromObject(pebble);
    if (pb.min.y < 0) pebble.position.y -= pb.min.y;
    pebble.castShadow = true;
    pebble.receiveShadow = true;
    shelfGroup.add(pebble);
  });

  // -------------------------------------------------------------------------
  // 6. Sculpted Low-Poly Moss Cushions & Organic Climbing/Cascading Vines
  // -------------------------------------------------------------------------
  const addMossCluster = (prefix, x, y, z, scale = 1.0, seed = 0) => {
    const puffs = [
      [0, 0, 0, 0.095, 0.042, 0.082, mossMidMat],
      [0.055, -0.004, 0.024, 0.068, 0.034, 0.062, mossDarkMat],
      [-0.048, -0.005, -0.022, 0.064, 0.032, 0.058, mossMidMat],
    ];
    puffs.forEach(([dx, dy, dz, sx, sy, sz, mat], idx) => {
      const m = new THREE.Mesh(rubbleGeom, mat);
      m.name = `${prefix}-${idx}`;
      m.position.set(x + dx * scale, y + dy * scale + sy * scale * 0.65, z + dz * scale);
      m.scale.set(sx * scale, sy * scale, sz * scale);
      m.rotation.set(0.12 * (seed + idx), (seed * 0.7 + idx * 1.1), 0.08 * idx);
      m.updateMatrixWorld(true);
      const mb = new THREE.Box3().setFromObject(m);
      if (mb.min.y < 0) m.position.y -= mb.min.y;
      m.castShadow = false;
      m.receiveShadow = true;
      shelfGroup.add(m);
    });
  };

  // Sculpted moss cushions tucked organically on pier tops, base footings, broken steps, and rubble
  addMossCluster('shelf-moss-l-top', -0.83, leftTopY + 0.11, 0.04, 1.32, 1);
  addMossCluster('shelf-moss-l-step', -0.55, tier2TopY + 0.12, -0.15, 1.12, 2);
  addMossCluster('shelf-moss-r-top', 0.84, rightTopY + 0.10, -0.04, 1.25, 3);
  addMossCluster('shelf-moss-l-base', -0.94, 0.005, 0.22, 1.15, 4);
  addMossCluster('shelf-moss-r-rubble', 1.06, 0.115, 0.06, 0.95, 5);
  addMossCluster('shelf-moss-step-mid', 0.20, 1.02, -0.15, 0.90, 8);
  if (isWornState) {
    addMossCluster('shelf-moss-s0', 0.62, 0.16, -0.06, 0.78, 6);
    addMossCluster('shelf-moss-s1', 0.56, 0.60, 0.04, 0.74, 7);
  }

  // Organic curved vine helper: CatmullRomCurve3 tapered stem + lush fanned botanical ivy leaves + optional moon-flower buds
  const upVec = new THREE.Vector3(0, 1, 0);
  const addOrganicVine = (
    prefix,
    rawPoints,
    {
      rStart = 0.014,
      rEnd = 0.006,
      leafCount = 16,
      leafScale = 0.095,
      outNormal = [0, 0, 1],
      seed = 1,
      blossoms = false,
    } = {}
  ) => {
    const pts = rawPoints.map(([x, y, z]) => new THREE.Vector3(x, y, z));
    const curve = new THREE.CatmullRomCurve3(pts);
    const tubeGeom = makeTaperedVineTubeGeometry(curve, Math.max(12, rawPoints.length * 4), rStart, rEnd, 5);
    const stemMesh = new THREE.Mesh(tubeGeom, vineStemMat);
    stemMesh.name = `${prefix}-stem`;
    stemMesh.castShadow = false;
    stemMesh.receiveShadow = true;
    shelfGroup.add(stemMesh);

    const outDir = new THREE.Vector3(outNormal[0], outNormal[1], outNormal[2]).normalize();
    const pos = new THREE.Vector3();
    const tangent = new THREE.Vector3();
    const sideDir = new THREE.Vector3();
    const leafDir = new THREE.Vector3();

    for (let i = 0; i < leafCount; i++) {
      const t = 0.06 + (i / Math.max(1, leafCount - 1)) * 0.92;
      curve.getPointAt(t, pos);
      curve.getTangentAt(t, tangent).normalize();

      sideDir.crossVectors(tangent, outDir);
      if (sideDir.lengthSq() < 1e-4) {
        sideDir.set(1, 0, 0);
      } else {
        sideDir.normalize();
      }

      const side = (i + seed) % 2 === 0 ? 1 : -1;
      const taper = 1.0 - 0.34 * Math.pow(t, 1.3);
      const jitter = 0.85 + (((i * 11 + seed * 7) % 5) / 5) * 0.34;
      const ls = leafScale * taper * jitter;

      // Orient primary leaf outward from stem with graceful botanical splay & gravity droop
      leafDir
        .copy(sideDir)
        .multiplyScalar(side * 0.74)
        .addScaledVector(outDir, 0.56)
        .addScaledVector(tangent, 0.22)
        .add(new THREE.Vector3(0, -0.34, 0))
        .normalize();

      const leafMat = leafMats[(i * 3 + seed) % leafMats.length];
      const leaf = new THREE.Mesh(ivyLeafGeom, leafMat);
      leaf.name = `${prefix}-leaf-${i}`;
      leaf.position.copy(pos).addScaledVector(outDir, 0.008).addScaledVector(sideDir, side * 0.008);
      leaf.quaternion.setFromUnitVectors(upVec, leafDir);
      leaf.rotateY(side * (0.28 + ((i + seed) % 3) * 0.14));
      leaf.scale.set(ls * 0.96, ls * 1.18, ls);
      if (pos.y < 0.14) {
        leaf.updateMatrixWorld(true);
        const lb = new THREE.Box3().setFromObject(leaf);
        if (lb.min.y < 0.002) leaf.position.y += 0.002 - lb.min.y;
      }
      leaf.castShadow = false;
      leaf.receiveShadow = true;
      shelfGroup.add(leaf);

      // Pair lush opposing & forward-fanning secondary leaves so foliage reads as rich hanging ivy garlands
      if (t < 0.84) {
        const subDir = sideDir
          .clone()
          .multiplyScalar(-side * 0.58)
          .addScaledVector(outDir, 0.72)
          .add(new THREE.Vector3(0, -0.26, 0))
          .normalize();
        const subLeaf = new THREE.Mesh(ivyLeafGeom, leafMats[(i + seed + 2) % leafMats.length]);
        subLeaf.name = `${prefix}-leaf-sub-${i}`;
        subLeaf.position.copy(pos).addScaledVector(outDir, 0.011);
        subLeaf.quaternion.setFromUnitVectors(upVec, subDir);
        subLeaf.scale.set(ls * 0.78, ls * 0.96, ls * 0.84);
        if (pos.y < 0.14) {
          subLeaf.updateMatrixWorld(true);
          const sb = new THREE.Box3().setFromObject(subLeaf);
          if (sb.min.y < 0.002) subLeaf.position.y += 0.002 - sb.min.y;
        }
        shelfGroup.add(subLeaf);
      }

      // Subtle tiny pale-blue moon-flower bud nestled in lush upper vine clusters
      if (blossoms && (i === Math.floor(leafCount * 0.42) || i === Math.floor(leafCount * 0.72))) {
        const bud = new THREE.Mesh(rubbleGeom, blossomMat);
        bud.name = `${prefix}-bud-${i}`;
        bud.position.copy(pos).addScaledVector(outDir, 0.028).addScaledVector(sideDir, side * 0.020);
        bud.scale.set(0.026, 0.020, 0.026);
        shelfGroup.add(bud);

        const core = new THREE.Mesh(rubbleGeom, blossomCenterMat);
        core.name = `${prefix}-bud-core-${i}`;
        core.position.copy(bud.position).addScaledVector(outDir, 0.012);
        core.scale.setScalar(0.010);
        shelfGroup.add(core);
      }
    }
  };

  // Vine 1: Lush hero vine climbing from ground up left stone pier & wrapping across the ruined crest
  addOrganicVine(
    'shelf-vine-left-climb',
    [
      [-0.98, 0.02, 0.22],
      [-0.96, 0.34, 0.24],
      [-0.95, 0.68, 0.21],
      [-0.93, 1.02, 0.23],
      [-0.86, leftTopY + 0.12, 0.18],
      [-0.60, tier2TopY + 0.13, -0.05],
      [-0.32, tier2TopY + 0.09, -0.10],
    ],
    { rStart: 0.015, rEnd: 0.007, leafCount: 24, leafScale: 0.098, outNormal: [-0.35, 0.25, 0.90], seed: 1, blossoms: true }
  );

  // Vine 2: Graceful hanging tendril cascading down the outer-left stone pier face (strictly clear of sconce lantern & books)
  addOrganicVine(
    'shelf-vine-left-drape',
    [
      [-0.92, leftTopY + 0.10, 0.14],
      [-0.95, leftTopY - 0.16, 0.18],
      [-0.94, leftTopY - 0.42, 0.20],
      [-0.92, leftTopY - 0.66, 0.18],
    ],
    { rStart: 0.010, rEnd: 0.005, leafCount: 12, leafScale: 0.078, outNormal: [-0.45, -0.05, 0.89], seed: 3 }
  );

  // Vine 3: Cascading tendril draping over the empty broken upper-right bay (strictly past rowEndX[1] so it never clips books)
  const midRowEnd = typeof rowEndX[1] === 'number' ? rowEndX[1] : -0.15;
  const breakVineX = Math.min(0.46, Math.max(0.24, midRowEnd + 0.20));
  if (midRowEnd < 0.36) {
    addOrganicVine(
      'shelf-vine-top-break-a',
      [
        [Math.min(0.08, breakVineX - 0.14), tier2TopY + 0.04, -0.10],
        [breakVineX - 0.02, 1.00, 0.01],
        [breakVineX + 0.04, 0.84, 0.08],
        [breakVineX + 0.01, 0.68, 0.09],
      ],
      { rStart: 0.011, rEnd: 0.005, leafCount: 12, leafScale: 0.076, outNormal: [0.2, 0.0, 0.98], seed: 5, blossoms: true }
    );
  }

  // Vine 4: Shorter secondary tendril trailing down the stepped broken masonry far-right (behind the empty bay)
  if (midRowEnd < 0.40) {
    const breakVineBX = Math.min(0.58, Math.max(0.38, breakVineX + 0.16));
    addOrganicVine(
      'shelf-vine-top-break-b',
      [
        [breakVineBX - 0.06, 0.98, -0.10],
        [breakVineBX, 0.82, -0.07],
        [breakVineBX - 0.02, 0.65, -0.06],
      ],
      { rStart: 0.009, rEnd: 0.004, leafCount: 9, leafScale: 0.072, outNormal: [0.1, 0.0, 1.0], seed: 7 }
    );
  }

  // Vine 5: Climbing & spilling vine rooted in the right rubble pile wrapping the broken right pier
  addOrganicVine(
    'shelf-vine-right-pier',
    [
      [1.04, 0.03, 0.12],
      [0.98, 0.28, 0.16],
      [0.94, 0.54, 0.19],
      [0.86, rightTopY + 0.11, 0.12],
      [0.76, rightTopY - 0.04, 0.22],
      [0.79, rightTopY - 0.24, 0.23],
    ],
    { rStart: 0.014, rEnd: 0.006, leafCount: 16, leafScale: 0.086, outNormal: [0.45, 0.2, 0.87], seed: 9 }
  );

  // Vine 6 & 7: Natural cascading ivy curtains draping down the rear masonry (instead of a diagonal wire)
  addOrganicVine(
    'shelf-vine-back-left',
    [
      [-0.74, leftTopY + 0.08, -0.22],
      [-0.68, 0.98, -0.26],
      [-0.72, 0.70, -0.26],
      [-0.64, 0.44, -0.25],
      [-0.69, 0.18, -0.25],
    ],
    { rStart: 0.012, rEnd: 0.005, leafCount: 16, leafScale: 0.088, outNormal: [0, 0.05, -1.0], seed: 11, blossoms: true }
  );
  addOrganicVine(
    'shelf-vine-back-mid',
    [
      [-0.22, tier2TopY + 0.08, -0.22],
      [-0.14, 0.92, -0.26],
      [0.06, 0.74, -0.26],
      [0.18, 0.52, -0.25],
      [0.14, 0.30, -0.25],
    ],
    { rStart: 0.011, rEnd: 0.005, leafCount: 14, leafScale: 0.082, outNormal: [0, 0.05, -1.0], seed: 13 }
  );

  return shelfGroup;
}

/**
 * Builds the interactive stroked-toon ruined library shelf and antique leather grimoires
 * (standing upright on the shelves, with overflow floor stacks for very large profiles).
 */
export function buildGrimoires(look, layout) {
  const group = new THREE.Group();
  group.name = 'meadow-grimoires';

  const bookEntries = [];
  const books = layout?.books ?? [];
  if (books.length === 0) {
    return { group, bookEntries, update() {} };
  }

  // Shared unit geometries across all books & shelf masonry
  const boardGeom = makeUnitBevelBoardGeometry();
  const chiseledStoneGeom = makeChiseledStoneGeometry();
  const pageGeom = new THREE.BoxGeometry(1, 1, 1);
  pageGeom.translate(0, 0.5, 0);
  const spineGeom = makeUnitLongSpineGeometry();
  const verticalSpineGeom = makeUnitVerticalSpineGeometry();
  const diamondGeom = makeUnitDiamondGeometry();
  const ringGeom = makeUnitMedallionRingGeometry();
  const cornerGeom = makeUnitCornerBracketGeometry();
  const boxUnitGeom = new THREE.BoxGeometry(1, 1, 1);
  boxUnitGeom.translate(0, 0.5, 0);

  if (layout?.shelf) {
    group.add(buildRuinedLibraryShelf(look, layout.shelf, chiseledStoneGeom, boxUnitGeom));
  }

  // Shared page materials (unchanged on hover/select)
  const pageMat = look.toon(0xeadab7, { outline: true, stroke: 0.0020 });
  const pageLineMat = look.toon(0xc8b28c, { outline: false });
  const ribbonMats = RIBBON_COLORS.map((hex) => look.toon(hex, { outline: false }));

  for (let bookIdx = 0; bookIdx < books.length; bookIdx++) {
    const book = books[bookIdx];
    const bookGroup = new THREE.Group();
    bookGroup.name = book.id;
    bookGroup.position.set(book.x, book.y, book.z);
    bookGroup.rotation.y = book.yaw;
    bookGroup.rotation.z = book.leanZ || 0;
    bookGroup.userData.bookId = book.id;
    bookGroup.userData.repo = book.repo;
    bookGroup.userData.stackIndex = book.stackIndex;
    bookGroup.userData.slotIndex = book.slotIndex;

    const isShelfBook = book.placement === 'shelf';
    const w = book.bookWidth;
    const h = book.bookHeight;
    const d = book.bookDepth;

    const bindingColor = BOOK_PALETTE[book.colorIndex % BOOK_PALETTE.length];
    const insetColor = darkenHex(bindingColor, 0.72);
    const langHex = book.repo?.language ? LANGUAGE_ACCENT_HEX[book.repo.language] : null;
    const isStarred = Number(book.repo?.stars) > 0;
    const jewelColor = langHex ? blendHex(0xfff0be, langHex, isStarred ? 0.30 : 0.42) : 0xfff0be;

    // Per-book materials so hover/selection never mutates sibling books
    const coverMat = look.toon(bindingColor, { outline: true, stroke: 0.0021 });
    const insetMat = look.toon(insetColor, { outline: false });
    const giltMat = look.toon(isStarred ? 0xffe29a : 0xf3d48c, { outline: false });
    const brassMat = look.toon(0xd8ae5c, { outline: true, stroke: 0.0014 });
    const emblemMat = look.toon(jewelColor, {
      outline: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    const hitMeshes = [];

    const registerMesh = (mesh, { cast = true, receive = true, parent = bookGroup } = {}) => {
      mesh.castShadow = cast;
      mesh.receiveShadow = receive;
      mesh.userData.bookId = book.id;
      mesh.userData.repo = book.repo;
      mesh.userData.stackIndex = book.stackIndex;
      mesh.userData.slotIndex = book.slotIndex;
      parent.add(mesh);
      hitMeshes.push(mesh);
      return mesh;
    };

    // Shared ornate leather grimoire cover builder (recessed inset panel, gilt border frame,
    // hinge line, 4 antique brass corner brackets, circular arcane medallion ring, crossed gilt
    // rays, and layered outer gilt + luminous language-tinted inner diamond jewel).
    // Expects parent local plane: X = cover length, Z = cover depth (+Z = spine), +Y = outward normal.
    const addOrnateCoverFace = (parent, prefix, coverLen, coverDepth, baseY, reliefH) => {
      const insetH = reliefH * 0.24;
      const outerEmblemH = reliefH * 0.42;
      const innerEmblemH = reliefH * 0.34;
      const giltBaseY = baseY + insetH;
      const coverCenterZ = -coverDepth * 0.03;

      const panelW = coverLen * 0.74;
      const panelD = coverDepth * 0.68;
      const insetPanel = new THREE.Mesh(boxUnitGeom, insetMat);
      insetPanel.name = `${prefix}-cover-panel`;
      insetPanel.scale.set(panelW, insetH, panelD);
      insetPanel.position.set(0, baseY, coverCenterZ);
      registerMesh(insetPanel, { cast: false, receive: true, parent });

      const barThick = Math.max(0.008, coverLen * 0.028);
      const frontBorder = new THREE.Mesh(boxUnitGeom, giltMat);
      frontBorder.name = `${prefix}-trim-spine-side`;
      frontBorder.scale.set(panelW + barThick, outerEmblemH, barThick);
      frontBorder.position.set(0, giltBaseY, coverCenterZ + panelD * 0.5);
      registerMesh(frontBorder, { cast: false, receive: true, parent });

      const backBorder = new THREE.Mesh(boxUnitGeom, giltMat);
      backBorder.name = `${prefix}-trim-fore-side`;
      backBorder.scale.set(panelW + barThick, outerEmblemH, barThick);
      backBorder.position.set(0, giltBaseY, coverCenterZ - panelD * 0.5);
      registerMesh(backBorder, { cast: false, receive: true, parent });

      const leftBorder = new THREE.Mesh(boxUnitGeom, giltMat);
      leftBorder.name = `${prefix}-trim-head`;
      leftBorder.scale.set(barThick, outerEmblemH, panelD);
      leftBorder.position.set(-panelW * 0.5, giltBaseY, coverCenterZ);
      registerMesh(leftBorder, { cast: false, receive: true, parent });

      const rightBorder = new THREE.Mesh(boxUnitGeom, giltMat);
      rightBorder.name = `${prefix}-trim-tail`;
      rightBorder.scale.set(barThick, outerEmblemH, panelD);
      rightBorder.position.set(panelW * 0.5, giltBaseY, coverCenterZ);
      registerMesh(rightBorder, { cast: false, receive: true, parent });

      const hingeLine = new THREE.Mesh(boxUnitGeom, giltMat);
      hingeLine.name = `${prefix}-hinge-line`;
      hingeLine.scale.set(coverLen * 0.90, outerEmblemH, barThick * 0.85);
      hingeLine.position.set(0, giltBaseY, coverDepth * 0.405);
      registerMesh(hingeLine, { cast: false, receive: true, parent });

      const cornerSize = Math.min(coverLen, coverDepth) * 0.21;
      const cornerMarginX = coverLen * 0.455;
      const cornerMarginZ = coverDepth * 0.445;
      const corners = [
        [-cornerMarginX, cornerMarginZ, 0],
        [cornerMarginX, cornerMarginZ, Math.PI / 2],
        [cornerMarginX, -cornerMarginZ, Math.PI],
        [-cornerMarginX, -cornerMarginZ, -Math.PI / 2],
      ];
      for (let ci = 0; ci < corners.length; ci++) {
        const [cx, cz, ry] = corners[ci];
        const bracket = new THREE.Mesh(cornerGeom, giltMat);
        bracket.name = `${prefix}-corner-${ci}`;
        bracket.scale.set(cornerSize, outerEmblemH * 1.15, cornerSize);
        bracket.position.set(cx, giltBaseY, cz);
        bracket.rotation.y = ry;
        registerMesh(bracket, { cast: false, receive: true, parent });
      }

      const medallion = new THREE.Mesh(ringGeom, giltMat);
      medallion.name = `${prefix}-emblem-ring`;
      const ringDia = Math.min(coverLen, coverDepth) * 0.50;
      medallion.scale.set(ringDia, outerEmblemH, ringDia);
      medallion.position.set(0, giltBaseY, coverCenterZ);
      registerMesh(medallion, { cast: false, receive: true, parent });

      const rayLong = new THREE.Mesh(boxUnitGeom, giltMat);
      rayLong.name = `${prefix}-emblem-ray-x`;
      rayLong.scale.set(ringDia * 1.24, outerEmblemH, barThick * 0.9);
      rayLong.position.set(0, giltBaseY, coverCenterZ);
      registerMesh(rayLong, { cast: false, receive: true, parent });

      const rayShort = new THREE.Mesh(boxUnitGeom, giltMat);
      rayShort.name = `${prefix}-emblem-ray-z`;
      rayShort.scale.set(barThick * 0.9, outerEmblemH, ringDia * 1.24);
      rayShort.position.set(0, giltBaseY, coverCenterZ);
      registerMesh(rayShort, { cast: false, receive: true, parent });

      const outerDiamond = new THREE.Mesh(diamondGeom, giltMat);
      outerDiamond.name = `${prefix}-emblem-outer`;
      outerDiamond.scale.set(coverLen * 0.25, outerEmblemH, coverDepth * 0.33);
      outerDiamond.position.set(0, giltBaseY, coverCenterZ);
      registerMesh(outerDiamond, { cast: false, receive: true, parent });

      const innerDiamond = new THREE.Mesh(diamondGeom, emblemMat);
      innerDiamond.name = `${prefix}-emblem-inner`;
      innerDiamond.scale.set(coverLen * 0.13, innerEmblemH, coverDepth * 0.18);
      innerDiamond.position.set(0, giltBaseY + outerEmblemH, coverCenterZ);
      registerMesh(innerDiamond, { cast: false, receive: true, parent });
    };

    if (isShelfBook) {
      // --- UPRIGHT STANDING GRIMOIRE ON LIBRARY SHELF ---
      // X = spine thickness (w), Y = upright height (h, rooted at 0), Z = depth (d, spine at +Z)
      // Scales cleanly down to slim low-commit volumes (w ~ 0.024..0.044) without page/board bleed.
      const coverReliefH = Math.min(0.0040, w * 0.05);
      const innerW = Math.max(0.012, w - coverReliefH * 2);
      const boardT = Math.min(innerW * 0.24, Math.max(0.0045, innerW * 0.19));
      const pageT = Math.max(0.005, innerW - boardT * 2);

      // Left / Front bevelled leather cover (facing -X) with full ornate grimoire metalwork & crest
      const frontCoverGroup = new THREE.Group();
      frontCoverGroup.name = `${book.id}-front-cover`;
      frontCoverGroup.position.set(-w * 0.5 + coverReliefH + boardT, h * 0.5, 0);
      frontCoverGroup.rotation.z = Math.PI / 2;
      bookGroup.add(frontCoverGroup);

      const leftBoard = new THREE.Mesh(boardGeom, coverMat);
      leftBoard.name = `${book.id}-left-board`;
      leftBoard.scale.set(h, boardT, d);
      leftBoard.position.set(0, 0, 0);
      registerMesh(leftBoard, { parent: frontCoverGroup });
      addOrnateCoverFace(frontCoverGroup, `${book.id}-front`, h, d, boardT, coverReliefH);

      // Right / Back bevelled leather cover (facing +X) with matching ornate grimoire cover
      const backCoverGroup = new THREE.Group();
      backCoverGroup.name = `${book.id}-back-cover`;
      backCoverGroup.position.set(w * 0.5 - coverReliefH - boardT, h * 0.5, 0);
      backCoverGroup.rotation.z = -Math.PI / 2;
      bookGroup.add(backCoverGroup);

      const rightBoard = new THREE.Mesh(boardGeom, coverMat);
      rightBoard.name = `${book.id}-right-board`;
      rightBoard.scale.set(h, boardT, d);
      rightBoard.position.set(0, 0, 0);
      registerMesh(rightBoard, { parent: backCoverGroup });
      addOrnateCoverFace(backCoverGroup, `${book.id}-back`, h, d, boardT, coverReliefH);

      // Recessed cream page block (visible from top +Y and back -Z fore-edge)
      const pageH = h * 0.92;
      const pageD = d * 0.90;
      const pageOffsetZ = -d * 0.025;
      const pageBlock = new THREE.Mesh(pageGeom, pageMat);
      pageBlock.name = `${book.id}-pages`;
      pageBlock.scale.set(pageT, pageH, pageD);
      pageBlock.position.set(0, h * 0.04, pageOffsetZ);
      registerMesh(pageBlock);

      // Subtle parchment page score line along the visible top & fore-edge of the page block
      const pageScore = new THREE.Mesh(boxUnitGeom, pageLineMat);
      pageScore.name = `${book.id}-page-score`;
      pageScore.scale.set(Math.max(0.002, pageT * 0.14), pageH + 0.003, pageD + 0.003);
      pageScore.position.set(0, h * 0.038, pageOffsetZ);
      registerMesh(pageScore, { cast: false, receive: true });

      // Rounded vertical leather spine facing +Z (front of shelf, toward camera)
      const spineW = Math.max(0.014, w - coverReliefH * 1.4);
      const spineDepth = Math.min(d * 0.24, Math.max(0.018, spineW * 0.72));
      const spineZ = d * 0.5 - spineDepth * 0.22;
      const spineMesh = new THREE.Mesh(verticalSpineGeom, coverMat);
      spineMesh.name = `${book.id}-spine`;
      spineMesh.scale.set(spineW, h * 0.995, spineDepth);
      spineMesh.position.set(0, 0, spineZ);
      registerMesh(spineMesh);

      // 5 raised antique gilt spine hubs along the upright spine
      const hubFrac = [0.14, 0.30, 0.50, 0.70, 0.86];
      for (let bi = 0; bi < hubFrac.length; bi++) {
        const band = new THREE.Mesh(verticalSpineGeom, giltMat);
        band.name = `${book.id}-spine-band-${bi}`;
        band.scale.set(spineW * 1.05, Math.max(0.006, h * 0.030), spineDepth * 1.18);
        band.position.set(0, h * hubFrac[bi], spineZ + spineDepth * 0.03);
        registerMesh(band, { cast: false, receive: true });
      }

      // Spine arcane crest panel + luminous language-tinted jewel right on the visible +Z spine
      const spineEmblemY = h * 0.58;
      const spineCrest = new THREE.Mesh(boxUnitGeom, insetMat);
      spineCrest.name = `${book.id}-spine-panel`;
      spineCrest.scale.set(spineW * 0.58, h * 0.14, 0.008);
      spineCrest.position.set(0, spineEmblemY - h * 0.07, spineZ + spineDepth * 0.45);
      registerMesh(spineCrest, { cast: false, receive: true });

      const spineOuter = new THREE.Mesh(boxUnitGeom, giltMat);
      spineOuter.name = `${book.id}-emblem-outer`;
      spineOuter.scale.set(Math.min(spineW * 0.46, 0.038), Math.min(h * 0.09, 0.026), 0.007);
      spineOuter.position.set(0, spineEmblemY - Math.min(h * 0.045, 0.013), spineZ + spineDepth * 0.49);
      registerMesh(spineOuter, { cast: false, receive: true });

      const spineInner = new THREE.Mesh(boxUnitGeom, emblemMat);
      spineInner.name = `${book.id}-emblem-inner`;
      spineInner.scale.set(Math.min(spineW * 0.26, 0.022), Math.min(h * 0.05, 0.015), 0.007);
      spineInner.position.set(0, spineEmblemY - Math.min(h * 0.025, 0.0075), spineZ + spineDepth * 0.53);
      registerMesh(spineInner, { cast: false, receive: true });

      // Two brass fore-edge clasp straps on the back (-Z) edge (matching flat grimoire clasps)
      for (const [ci, yf] of [[0, 0.28], [1, 0.72]]) {
        const clasp = new THREE.Mesh(boxUnitGeom, brassMat);
        clasp.name = `${book.id}-clasp-${ci}`;
        clasp.scale.set(spineW * 0.76, h * 0.065, 0.012);
        clasp.position.set(0, h * yf - h * 0.032, -d * 0.49);
        registerMesh(clasp, { cast: false, receive: true });
      }

      // Language-tinted silk bookmark ribbon draping cleanly over the top page edge
      if (langHex || bookIdx % 2 === 0) {
        const ribbonMat = langHex
          ? look.toon(langHex, { outline: false })
          : ribbonMats[bookIdx % ribbonMats.length];
        const ribbon = new THREE.Mesh(boxUnitGeom, ribbonMat);
        ribbon.name = `${book.id}-ribbon`;
        ribbon.scale.set(Math.min(spineW * 0.34, 0.022), h * 0.16, 0.007);
        ribbon.position.set(0, h * 0.86, spineZ + spineDepth * 0.48);
        ribbon.rotation.x = 0.08;
        registerMesh(ribbon, { cast: false, receive: true });
      }
    } else {
      // --- HORIZONTAL STACKED GRIMOIRE (overflow floor stacks) ---
      const emblemHeadroom = Math.min(0.009, h * 0.08);
      const bodyH = h - emblemHeadroom;
      const boardT = bodyH * 0.18;
      const pageH = Math.max(0.004, bodyH - boardT * 2);

      // 1. Bottom overhanging bevelled leather board: y in [0, boardT]
      const bottomBoard = new THREE.Mesh(boardGeom, coverMat);
      bottomBoard.name = `${book.id}-bottom-board`;
      bottomBoard.scale.set(w, boardT, d);
      bottomBoard.position.set(0, 0, 0);
      registerMesh(bottomBoard);

      // 2. Top overhanging bevelled leather board: y in [bodyH - boardT, bodyH]
      const topBoard = new THREE.Mesh(boardGeom, coverMat);
      topBoard.name = `${book.id}-top-board`;
      topBoard.scale.set(w, boardT, d);
      topBoard.position.set(0, bodyH - boardT, 0);
      registerMesh(topBoard);

      // 3. Recessed cream page block shifted slightly away from the +Z spine toward the -Z fore-edge
      const pageW = w * 0.91;
      const pageD = d * 0.89;
      const pageOffsetZ = -d * 0.028;
      const pageBlock = new THREE.Mesh(pageGeom, pageMat);
      pageBlock.name = `${book.id}-pages`;
      pageBlock.scale.set(pageW, pageH, pageD);
      pageBlock.position.set(0, boardT, pageOffsetZ);
      registerMesh(pageBlock);

      // Subtle horizontal parchment score line on the exposed page edges
      const pageScore = new THREE.Mesh(boxUnitGeom, pageLineMat);
      pageScore.name = `${book.id}-page-score`;
      pageScore.scale.set(pageW + 0.004, Math.max(0.0025, pageH * 0.14), pageD + 0.004);
      pageScore.position.set(0, boardT + pageH * 0.43, pageOffsetZ);
      registerMesh(pageScore, { cast: false, receive: true });

      // 4. Rounded leather spine along the LONG +Z edge (spanning X = w * 0.99, facing front-left)
      const spineDepth = bodyH * 0.74;
      const spineZ = d * 0.5 - spineDepth * 0.16;
      const spineMesh = new THREE.Mesh(spineGeom, coverMat);
      spineMesh.name = `${book.id}-spine`;
      spineMesh.scale.set(w * 0.99, bodyH, spineDepth);
      spineMesh.position.set(0, 0, spineZ);
      registerMesh(spineMesh);

      // 5 raised leather/gilt spine hubs wrapping around the long +Z spine
      const bandOffsets = [-0.37, -0.185, 0, 0.185, 0.37];
      for (let bi = 0; bi < bandOffsets.length; bi++) {
        const band = new THREE.Mesh(spineGeom, giltMat);
        band.name = `${book.id}-spine-band-${bi}`;
        band.scale.set(w * 0.032, bodyH * 0.96, spineDepth * 1.16);
        band.position.set(bandOffsets[bi] * w, bodyH * 0.02, spineZ + spineDepth * 0.03);
        registerMesh(band, { cast: false, receive: true });
      }

      // Two brass fore-edge clasp straps on the opposite -Z edge
      const claspOffsets = [-0.24, 0.24];
      for (let ci = 0; ci < claspOffsets.length; ci++) {
        const clasp = new THREE.Mesh(boxUnitGeom, brassMat);
        clasp.name = `${book.id}-clasp-${ci}`;
        clasp.scale.set(w * 0.055, bodyH * 0.74, d * 0.055);
        clasp.position.set(claspOffsets[ci] * w, bodyH * 0.13, -d * 0.485);
        registerMesh(clasp, { cast: false, receive: true });
      }

      // Tucked silk bookmark ribbon peeking from the +X head/tail page edge (language-tinted when available)
      if (langHex || bookIdx % 2 === 0) {
        const ribbonMat = langHex
          ? look.toon(langHex, { outline: false })
          : ribbonMats[bookIdx % ribbonMats.length];
        const ribbon = new THREE.Mesh(boxUnitGeom, ribbonMat);
        ribbon.name = `${book.id}-ribbon`;
        const ribLen = w * (isStarred ? 0.14 : 0.11);
        ribbon.scale.set(ribLen, Math.max(0.004, pageH * 0.24), d * 0.085);
        ribbon.position.set(w * 0.475, boardT + pageH * 0.26, -d * 0.12);
        ribbon.rotation.y = (bookIdx % 4 === 0 ? 1 : -1) * 0.14;
        registerMesh(ribbon, { cast: false, receive: true });
      }

      // 5. Ornate Grimoire Cover Details on top cover (strictly inside y in [bodyH, bodyH + emblemHeadroom])
      addOrnateCoverFace(bookGroup, book.id, w, d, bodyH, emblemHeadroom);
    }

    group.add(bookGroup);

    const baseX = book.x;
    const baseY = book.y;
    const baseZ = book.z;
    const baseYaw = book.yaw;
    const baseLeanZ = book.leanZ || 0;
    const isTopOfStack = Boolean(book.isTopOfStack);
    const slideDirX = Math.sin(book.yaw);
    const slideDirZ = Math.cos(book.yaw);
    let targetX = baseX;
    let targetY = baseY;
    let targetZ = baseZ;
    let targetYaw = baseYaw;
    let targetLeanZ = baseLeanZ;
    let isHovered = false;
    let isSelected = false;

    const computeTargets = () => {
      const slide = isShelfBook
        ? (isSelected ? 0.24 : (isHovered ? 0.11 : 0))
        : (isSelected ? 0.23 : (isHovered ? 0.11 : 0));
      const lift = !isShelfBook && isTopOfStack ? (isSelected ? 0.05 : (isHovered ? 0.03 : 0)) : 0;
      targetX = baseX + slideDirX * slide;
      targetY = baseY + lift;
      targetZ = baseZ + slideDirZ * slide;
      // Gently angle selected shelf book toward the viewer so its ornate front cover shines!
      targetYaw = isShelfBook && isSelected ? baseYaw + 0.34 : baseYaw;
      targetLeanZ = (isSelected || isHovered) ? 0 : baseLeanZ;
    };

    const snapToTarget = () => {
      bookGroup.position.set(targetX, targetY, targetZ);
      bookGroup.rotation.y = targetYaw;
      bookGroup.rotation.z = targetLeanZ;
    };

    const applyVisualState = (immediate = false) => {
      computeTargets();
      if (immediate) {
        snapToTarget();
      }

      if (isSelected) {
        coverMat.emissive.setHex(0x524024);
        coverMat.emissiveIntensity = 0.65;
        insetMat.emissive.setHex(0x3a2c18);
        insetMat.emissiveIntensity = 0.55;
        giltMat.emissive.setHex(0xffe7a6);
        giltMat.emissiveIntensity = 0.85;
        brassMat.emissive.setHex(0xffdc88);
        brassMat.emissiveIntensity = 0.65;
        emblemMat.emissive.setHex(0xfff4c9);
        emblemMat.emissiveIntensity = 1.0;
      } else if (isHovered) {
        coverMat.emissive.setHex(0x3a2e1d);
        coverMat.emissiveIntensity = 0.45;
        insetMat.emissive.setHex(0x282014);
        insetMat.emissiveIntensity = 0.35;
        giltMat.emissive.setHex(0xffe3a1);
        giltMat.emissiveIntensity = 0.60;
        brassMat.emissive.setHex(0xf6cf7c);
        brassMat.emissiveIntensity = 0.45;
        emblemMat.emissive.setHex(0xfff0be);
        emblemMat.emissiveIntensity = 0.75;
      } else {
        coverMat.emissive.setHex(0x000000);
        coverMat.emissiveIntensity = 0;
        insetMat.emissive.setHex(0x000000);
        insetMat.emissiveIntensity = 0;
        giltMat.emissive.setHex(0x000000);
        giltMat.emissiveIntensity = 0;
        brassMat.emissive.setHex(0x000000);
        brassMat.emissiveIntensity = 0;
        emblemMat.emissive.setHex(0x000000);
        emblemMat.emissiveIntensity = 0;
      }
    };

    bookEntries.push({
      id: book.id,
      group: bookGroup,
      hitMeshes,
      baseX,
      baseY,
      baseZ,
      isTopOfStack,
      repo: book.repo,
      stackIndex: book.stackIndex,
      slotIndex: book.slotIndex,
      bookHeight: book.bookHeight,
      setHover(active, { immediate = false } = {}) {
        const next = Boolean(active);
        if (next === isHovered) return;
        isHovered = next;
        applyVisualState(immediate);
      },
      setSelected(active, { immediate = false } = {}) {
        const next = Boolean(active);
        if (next === isSelected) return;
        isSelected = next;
        applyVisualState(immediate);
      },
      stepMotion(alpha) {
        if (alpha >= 1) {
          snapToTarget();
          return;
        }
        bookGroup.position.x += (targetX - bookGroup.position.x) * alpha;
        bookGroup.position.y += (targetY - bookGroup.position.y) * alpha;
        bookGroup.position.z += (targetZ - bookGroup.position.z) * alpha;
        bookGroup.rotation.y += (targetYaw - bookGroup.rotation.y) * alpha;
        bookGroup.rotation.z += (targetLeanZ - bookGroup.rotation.z) * alpha;
      },
    });
  }

  let lastTime = null;
  function update(t = 0, reducedMotion = false) {
    if (reducedMotion || lastTime === null) {
      lastTime = t;
      const alpha = reducedMotion ? 1 : 0.25;
      for (const entry of bookEntries) {
        entry.stepMotion(alpha);
      }
      return;
    }
    const dt = Math.max(0, Math.min(0.1, t - lastTime));
    lastTime = t;
    const alpha = 1 - Math.exp(-12 * dt);
    for (const entry of bookEntries) {
      entry.stepMotion(alpha);
    }
  }

  return { group, bookEntries, update };
}
