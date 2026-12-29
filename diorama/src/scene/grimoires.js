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

/**
 * Builds the centerpiece ruined stone & timber library shelf using coursed ashlar limestone bricks
 * in the exact ruin.glb / ruin-house-debris palette (0xc8cfe0 / 0xb3bacd / 0x7c849d / 0x5b647d),
 * stepped broken-brick top courses, weathered timber planks (C_BARK), and wrought-iron sconce (C_IRON).
 */
function buildRuinedLibraryShelf(look, shelf, boardGeom, boxUnitGeom) {
  const shelfGroup = new THREE.Group();
  shelfGroup.name = 'ruined-library-shelf';
  shelfGroup.position.set(shelf.x, 0, shelf.z);
  shelfGroup.rotation.y = shelf.yaw;

  // Exact ruin.glb & lantern.glb palettes from landmarks.js
  const brickHighMat = look.toon(0xc8cfe0, { outline: true, stroke: 0.0024 });
  const brickLitMat = look.toon(0xb3bacd, { outline: true, stroke: 0.0024 });
  const brickSoftMat = look.toon(0x9ca4ba, { outline: true, stroke: 0.0024 });
  const brickMidMat = look.toon(0x7c849d, { outline: true, stroke: 0.0024 });
  const brickDeepMat = look.toon(0x5b647d, { outline: true, stroke: 0.0022 });
  const brickMossMat = look.toon(0x6e857e, { outline: true, stroke: 0.0022 });
  const mortarMat = look.toon(0x5b647d, { outline: false });

  const woodMidMat = look.toon(0x634b46, { outline: true, stroke: 0.0022 });
  const woodLitMat = look.toon(0x7a5e56, { outline: true, stroke: 0.0020 });
  const woodDarkMat = look.toon(0x453431, { outline: true, stroke: 0.0020 });

  const ironDarkMat = look.toon(0x2f3547, { outline: true, stroke: 0.0018 });
  const ironLitMat = look.toon(0x484f69, { outline: true, stroke: 0.0018 });
  const flameMat = look.flat(0xfff9e2);
  const glassMat = look.flat(0xffe7a6, { transparent: true, opacity: 0.54 });

  // Exact oak/bush foliage & ruin-moss palette for crisp low-poly vines & moss ledges
  const vineStemMat = look.toon(0x2d484b, { outline: false });
  const vineLeafDarkMat = look.toon(0x3f615b, { outline: false });
  const vineLeafMidMat = look.toon(0x557a6d, { outline: false });
  const vineLeafLitMat = look.toon(0x688d7c, { outline: false });

  const brickPalette = [brickLitMat, brickHighMat, brickSoftMat, brickLitMat, brickMidMat];

  const addBlock = (name, w, h, d, x, y, z, mat, { rotX = 0, rotY = 0, rotZ = 0, bevel = true, cast = true } = {}) => {
    const mesh = new THREE.Mesh(bevel ? boardGeom : boxUnitGeom, mat);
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
  const isWornState = fillRatio < 0.55; // more crumbled & overgrown when fewer repos
  const topShelfEmpty = rowEndX[2] === null || rowEndX[2] === undefined;

  // Helper to lay a crisp coursed running-bond brick wall with optional missing-brick ruin gaps
  const addBrickCourse = (
    prefix,
    xStart,
    xEnd,
    y,
    h,
    z,
    d,
    seed,
    { lowMoss = false, skipIndices = null, jaggedTop = false } = {}
  ) => {
    const span = xEnd - xStart;
    if (span <= 0.08) return;
    const count = Math.max(1, Math.round(span / 0.34));
    const seam = 0.016;
    const bw = (span - seam * (count - 1)) / count;
    for (let i = 0; i < count; i++) {
      if (skipIndices && skipIndices.has(i)) continue;
      const bx = xStart + bw * 0.5 + i * (bw + seam);
      const jitterD = (((seed * 7 + i * 13) % 5) - 2) * 0.010;
      const tiltZ = y <= 0.001
        ? 0
        : (jaggedTop ? ((((seed + i) % 3) - 1) * 0.035) : ((((seed * 5 + i) % 5) - 2) * 0.008));
      const mat =
        lowMoss && (seed + i) % 3 === 0
          ? brickMossMat
          : brickPalette[(seed * 3 + i * 5) % brickPalette.length];
      addBlock(`${prefix}-${i}`, bw, h, d + jitterD, bx, y, z, mat, { rotZ: tiltZ });
    }
  };

  // 1. Coursed stone foundation plinth + weathered entrance threshold stones (y = 0 .. 0.16)
  addBrickCourse('shelf-base-course', -1.48, 1.48, 0, 0.16, 0.0, 0.76, 1, { lowMoss: true });
  addBrickCourse('shelf-step-stones', -1.16, 1.12, 0, 0.075, 0.46, 0.22, 4, {
    lowMoss: true,
    skipIndices: isWornState ? new Set([5]) : null,
  });

  // 2. Left stone wall/pillar built from crisp individual ashlar brick courses
  // Shorter & more jagged when worn (fewer repos), progressively restored as repos grow
  const courseH = 0.18;
  const leftCourses = isWornState ? 9 : 10;
  for (let c = 0; c < leftCourses; c++) {
    const cy = 0.16 + c * courseH;
    const bh = courseH - 0.008;
    const lowMoss = c <= 1;
    const isTop = c === leftCourses - 1;
    if (isTop && isWornState) {
      // Cracked, eroded top brick on left pillar in worn state
      addBlock(`shelf-pl-worn-top`, 0.27, bh * 0.9, 0.44, -1.33, cy, -0.08, brickHighMat, { rotZ: 0.04 });
    } else if (c % 2 === 0) {
      addBlock(
        `shelf-pl-front-${c}`,
        0.30,
        bh,
        0.34,
        -1.33,
        cy,
        0.17,
        lowMoss && c === 0 ? brickMossMat : brickPalette[(c * 2) % brickPalette.length],
        { rotZ: isTop ? 0.025 : 0 }
      );
      addBlock(
        `shelf-pl-back-${c}`,
        0.30,
        bh,
        0.32,
        -1.33,
        cy,
        -0.17,
        brickPalette[(c * 2 + 1) % brickPalette.length]
      );
    } else {
      addBlock(
        `shelf-pl-mid-${c}`,
        0.31,
        bh,
        0.66,
        -1.33,
        cy,
        0.0,
        brickPalette[(c * 3 + 1) % brickPalette.length]
      );
    }
  }
  // Stepped crenelated top bricks crowning the intact left corner (more broken when worn)
  if (isWornState) {
    addBlock('shelf-crown-0', 0.30, 0.14, 0.34, -1.32, 0.16 + leftCourses * courseH - 0.02, -0.14, brickLitMat, { rotZ: -0.05 });
    addBlock('shelf-crown-1', 0.28, 0.11, 0.28, -0.94, 0.16 + (leftCourses - 1) * courseH, -0.22, brickSoftMat, { rotZ: 0.04 });
  } else {
    addBlock('shelf-crown-0', 0.34, 0.16, 0.44, -1.32, 1.96, -0.06, brickHighMat);
    addBlock('shelf-crown-1', 0.36, 0.18, 0.40, -0.96, 1.96, -0.14, brickLitMat);
    addBlock('shelf-crown-2', 0.34, 0.12, 0.34, -0.58, 1.96, -0.18, brickSoftMat);
  }

  // 3. Right broken-down stone pillar (crumbles lower when worn)
  const rightCourses = isWornState ? 5 : 6;
  for (let c = 0; c < rightCourses; c++) {
    const cy = 0.16 + c * courseH;
    const bh = courseH - 0.008;
    const lowMoss = c <= 1;
    if (c === rightCourses - 1) {
      addBlock(`shelf-pr-top-${c}`, 0.24, bh * 0.80, 0.34, 1.32, cy, -0.15, brickHighMat, { rotZ: -0.07 });
    } else if (c % 2 === 0) {
      addBlock(
        `shelf-pr-front-${c}`,
        0.30,
        bh,
        0.34,
        1.33,
        cy,
        0.17,
        lowMoss && c === 0 ? brickMossMat : brickPalette[(c * 3 + 2) % brickPalette.length]
      );
      addBlock(
        `shelf-pr-back-${c}`,
        0.30,
        bh,
        0.32,
        1.33,
        cy,
        -0.17,
        brickPalette[(c * 2 + 3) % brickPalette.length]
      );
    } else {
      addBlock(
        `shelf-pr-mid-${c}`,
        0.31,
        bh,
        0.66,
        1.33,
        cy,
        0.0,
        brickPalette[(c * 2 + 1) % brickPalette.length]
      );
    }
  }

  // 4. Stepped coursed ashlar stone back wall with open missing-brick ruin gaps!
  // Only back lower courses with mortar so upper missing bricks reveal true open sky gaps
  addBlock('shelf-mortar-low', isWornState ? 1.85 : 2.36, 0.72, 0.05, isWornState ? -0.24 : 0.0, 0.16, -0.31, mortarMat, { bevel: false });
  if (!isWornState) {
    addBlock('shelf-mortar-high', 1.48, 0.78, 0.05, -0.44, 0.98, -0.31, mortarMat, { bevel: false });
  }

  const backCourses = isWornState
    ? [
        { c: 0, x0: -1.18, x1: 1.18, lowMoss: true },
        { c: 1, x0: -1.18, x1: 1.18, lowMoss: true },
        { c: 2, x0: -1.18, x1: 1.12, skip: new Set([5]) },
        { c: 3, x0: -1.18, x1: 0.94, skip: new Set([4]) },
        { c: 4, x0: -1.18, x1: 0.76, skip: new Set([3]) },
        { c: 5, x0: -1.18, x1: 0.56, skip: new Set([2]), jagged: true },
        { c: 6, x0: -1.18, x1: 0.24, skip: new Set([2]), jagged: true },
        { c: 7, x0: -1.18, x1: -0.20, jagged: true },
      ]
    : [
        { c: 0, x0: -1.18, x1: 1.18, lowMoss: true },
        { c: 1, x0: -1.18, x1: 1.18, lowMoss: true },
        { c: 2, x0: -1.18, x1: 1.18 },
        { c: 3, x0: -1.18, x1: 1.18 },
        { c: 4, x0: -1.18, x1: 1.18 },
        { c: 5, x0: -1.18, x1: 0.94, skip: new Set([5]) },
        { c: 6, x0: -1.18, x1: 0.72, skip: new Set([4]) },
        { c: 7, x0: -1.18, x1: 0.56, jagged: true },
        { c: 8, x0: -1.18, x1: 0.36, jagged: true },
        { c: 9, x0: -1.18, x1: 0.04, jagged: true },
      ];
  for (const row of backCourses) {
    const cy = 0.16 + row.c * courseH;
    const offset = (row.c % 2) * 0.08;
    addBrickCourse(
      `shelf-back-c${row.c}`,
      row.x0,
      row.x1 - offset * 0.5,
      cy,
      courseH - 0.01,
      -0.30,
      0.16,
      10 + row.c,
      { lowMoss: Boolean(row.lowMoss), skipIndices: row.skip || null, jaggedTop: Boolean(row.jagged) }
    );
  }

  // Dark charcoal-slate Gothic arch trim frame recessed on the upper-left back wall (when upper wall intact)
  if (!isWornState) {
    addBlock('shelf-arch-jamb-l', 0.08, 0.76, 0.18, -0.84, 1.02, -0.29, brickDeepMat, { bevel: false });
    addBlock('shelf-arch-jamb-r', 0.08, 0.76, 0.18, -0.22, 1.02, -0.29, brickDeepMat, { bevel: false });
    addBlock('shelf-arch-head', 0.70, 0.09, 0.18, -0.53, 1.76, -0.29, brickDeepMat, { bevel: false });
  }

  // 5. Weathered timber shelf planks matching C_BARK wood tones (oak tree & lantern posts)
  // Bottom plank (y = 0.16 .. 0.22)
  addBlock('shelf-plank-0', 2.40, 0.06, 0.58, 0, 0.16, 0.02, woodMidMat);
  addBlock('shelf-lip-0', 2.38, 0.03, 0.04, 0, 0.16, 0.31, woodLitMat, { bevel: false });
  // Middle eye-level plank (y = 0.84 .. 0.90)
  addBlock('shelf-plank-1', 2.40, 0.06, 0.58, 0, 0.84, 0.02, woodMidMat);
  addBlock('shelf-lip-1', 2.38, 0.03, 0.04, 0, 0.84, 0.31, woodLitMat, { bevel: false });
  // Carved timber corbel brackets under middle shelf
  addBlock('shelf-corbel-l', 0.09, 0.14, 0.44, -1.14, 0.70, 0.02, woodDarkMat, { bevel: false });
  addBlock('shelf-corbel-r', 0.09, 0.14, 0.44, 1.14, 0.70, 0.02, woodDarkMat, { bevel: false });

  // Top broken timber shelf: snapped shorter & sagging when empty (worn state), extended when holding books
  if (topShelfEmpty) {
    addBlock('shelf-plank-2', 1.12, 0.058, 0.52, -0.62, 1.49, 0.01, woodMidMat, { rotZ: -0.04 });
    addBlock('shelf-plank-2-break', 0.34, 0.05, 0.36, 0.06, 1.41, -0.02, woodDarkMat, { rotZ: -0.34, rotY: 0.10 });
    // Fallen broken timber plank piece resting cleanly on the grass in front-right
    addBlock('shelf-fallen-plank', 0.62, 0.045, 0.22, 1.38, 0, 0.48, woodDarkMat, { rotY: -0.46 });
  } else {
    addBlock('shelf-plank-2', 1.66, 0.06, 0.56, -0.35, 1.50, 0.01, woodMidMat);
    addBlock('shelf-lip-2', 1.62, 0.03, 0.04, -0.37, 1.50, 0.29, woodLitMat, { bevel: false });
    addBlock('shelf-plank-2-break', 0.26, 0.05, 0.36, 0.58, 1.46, -0.04, woodDarkMat, { rotZ: -0.22, rotY: 0.08 });
  }

  // Fallen weathered rubble stones resting on the EMPTY right side of shelves 0 & 1 when worn
  // (strictly placed past rowEndX + 0.24 so they clear out automatically as books fill the shelf!)
  if (typeof rowEndX[0] === 'number' && rowEndX[0] < 0.46) {
    addBlock('shelf-debris-s0-a', 0.22, 0.12, 0.18, 0.84, 0.22, 0.04, brickSoftMat, { rotY: 0.35 });
    addBlock('shelf-debris-s0-b', 0.14, 0.08, 0.13, 0.62, 0.22, -0.08, brickMossMat, { rotY: -0.48 });
  }
  if (typeof rowEndX[1] === 'number' && rowEndX[1] < 0.46) {
    addBlock('shelf-debris-s1-a', 0.20, 0.11, 0.16, 0.78, 0.90, -0.04, brickLitMat, { rotY: -0.30 });
    addBlock('shelf-debris-s1-b', 0.13, 0.08, 0.12, 0.98, 0.90, 0.08, brickMidMat, { rotY: 0.55 });
  }

  // 6. Wrought-iron hanging sconce lantern on left inner pillar (matching lantern.glb!)
  addBlock('shelf-sconce-arm', 0.18, 0.03, 0.03, -1.12, 1.44, 0.28, ironDarkMat, { bevel: false, cast: false });
  addBlock('shelf-sconce-cap', 0.12, 0.035, 0.12, -1.05, 1.39, 0.28, ironLitMat, { bevel: false, cast: false });
  addBlock('shelf-sconce-glass', 0.085, 0.11, 0.085, -1.05, 1.28, 0.28, glassMat, { bevel: false, cast: false });
  addBlock('shelf-sconce-flame', 0.038, 0.055, 0.038, -1.05, 1.30, 0.28, flameMat, { bevel: false, cast: false });
  addBlock('shelf-sconce-base', 0.11, 0.028, 0.11, -1.05, 1.255, 0.28, ironDarkMat, { bevel: false, cast: false });

  // Warm subtle point light inside the alcove so book spines glow evenly without a hotspot
  const alcoveLight = new THREE.PointLight(0xffdca0, 0.65, 4.2, 1.6);
  alcoveLight.name = 'shelf-alcove-light';
  alcoveLight.position.set(-0.20, 1.35, 0.92);
  shelfGroup.add(alcoveLight);

  // 7. Crisp fallen limestone bricks & rubble blocks around the broken right & left corners
  addBlock('shelf-rubble-0', 0.30, 0.16, 0.20, 1.64, 0, 0.14, brickLitMat, { rotY: 0.38 });
  addBlock('shelf-rubble-1', 0.26, 0.15, 0.18, 1.56, 0, -0.20, brickHighMat, { rotY: -0.52 });
  addBlock('shelf-rubble-2', 0.20, 0.12, 0.16, 1.84, 0, -0.02, brickSoftMat, { rotY: 0.82 });
  addBlock('shelf-rubble-3', 0.22, 0.13, 0.16, 1.66, 0.155, 0.12, brickMidMat, { rotY: -0.22, rotZ: 0.08 });
  addBlock('shelf-rubble-4', 0.18, 0.10, 0.15, -1.58, 0, 0.22, brickMossMat, { rotY: 0.62 });
  if (isWornState) {
    addBlock('shelf-rubble-worn-0', 0.24, 0.13, 0.17, 1.18, 0, 0.56, brickSoftMat, { rotY: 0.28 });
    addBlock('shelf-rubble-worn-1', 0.16, 0.09, 0.14, -1.46, 0, 0.44, brickLitMat, { rotY: -0.40 });
  }

  // 8. Crisp angular low-poly moss ledges & cascading vine strands (matching C_LEAF / C_RUIN_MOSS)
  const addMossPatch = (name, w, h, d, x, y, z, mat, rotY = 0) => {
    addBlock(name, w, h, d, x, y, z, mat, { rotY, bevel: false, cast: false });
  };

  // Moss patches tucked cleanly onto brick ledges, broken pillar top, and rubble
  addMossPatch('shelf-moss-crown-a', 0.32, 0.04, 0.26, -1.30, isWornState ? 1.88 : 2.12, -0.10, vineLeafMidMat, 0.06);
  addMossPatch('shelf-moss-crown-b', 0.22, 0.035, 0.20, -0.94, isWornState ? 1.71 : 2.14, -0.18, vineLeafLitMat, -0.12);
  addMossPatch('shelf-moss-pr-top', 0.24, 0.04, 0.28, 1.32, isWornState ? 1.03 : 1.22, -0.10, vineLeafMidMat, 0.08);
  addMossPatch('shelf-moss-rubble', 0.18, 0.035, 0.15, 1.64, 0.16, 0.14, vineLeafLitMat, 0.38);
  addMossPatch('shelf-moss-base-l', 0.34, 0.035, 0.16, -1.24, 0.16, 0.30, vineLeafDarkMat, 0.04);
  if (isWornState) {
    addMossPatch('shelf-moss-shelf0', 0.18, 0.03, 0.16, 0.94, 0.22, -0.06, vineLeafMidMat, 0.25);
    addMossPatch('shelf-moss-shelf1', 0.16, 0.03, 0.14, 0.86, 0.90, 0.04, vineLeafLitMat, -0.18);
  }

  // Helper for a crisp stepped hanging vine strand (thin stem + alternating angled angular leaf clusters)
  const addVineStrand = (prefix, x, topY, z, length, seed) => {
    addBlock(`${prefix}-stem`, 0.018, length, 0.018, x, topY - length, z, vineStemMat, { bevel: false, cast: false });
    const leaves = Math.max(3, Math.round(length / 0.13));
    for (let li = 0; li < leaves; li++) {
      const frac = (li + 0.5) / leaves;
      const ly = topY - frac * length;
      const side = (li + seed) % 2 === 0 ? 1 : -1;
      const leafW = 0.055 + ((li * 7 + seed) % 3) * 0.014;
      const leafH = 0.045 + ((li * 5 + seed) % 3) * 0.012;
      const mat = li % 3 === 0 ? vineLeafLitMat : (li % 3 === 1 ? vineLeafMidMat : vineLeafDarkMat);
      addBlock(
        `${prefix}-leaf-${li}`,
        leafW,
        leafH,
        0.028,
        x + side * 0.032,
        ly,
        z + 0.014,
        mat,
        { rotZ: side * 0.38, rotY: side * 0.22, bevel: false, cast: false }
      );
    }
  };

  // Cascading vines down left pillar, broken upper wall gap, and broken right pillar
  addVineStrand('shelf-vine-pl-a', -1.42, isWornState ? 1.84 : 2.04, 0.24, isWornState ? 0.86 : 0.72, 1);
  addVineStrand('shelf-vine-pl-b', -1.24, isWornState ? 1.72 : 1.92, 0.33, isWornState ? 0.52 : 0.44, 3);
  addVineStrand('shelf-vine-top-gap', isWornState ? 0.10 : 0.54, isWornState ? 1.48 : 1.54, 0.22, isWornState ? 0.56 : 0.42, 5);
  addVineStrand('shelf-vine-pr', 1.38, isWornState ? 1.04 : 1.22, 0.22, isWornState ? 0.58 : 0.48, 7);
  if (isWornState) {
    addVineStrand('shelf-vine-worn-mid', 0.46, 1.18, -0.21, 0.46, 9);
  }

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

  // Shared unit geometries across all books
  const boardGeom = makeUnitBevelBoardGeometry();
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
    group.add(buildRuinedLibraryShelf(look, layout.shelf, boardGeom, boxUnitGeom));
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
    const coverMat = look.toon(bindingColor, { outline: true, stroke: 0.0028 });
    const insetMat = look.toon(insetColor, { outline: false });
    const giltMat = look.toon(isStarred ? 0xffe29a : 0xf3d48c, { outline: false });
    const brassMat = look.toon(0xd8ae5c, { outline: true, stroke: 0.0016 });
    const emblemMat = look.toon(jewelColor, {
      outline: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    const hitMeshes = [];

    const registerMesh = (mesh, { cast = true, receive = true } = {}) => {
      mesh.castShadow = cast;
      mesh.receiveShadow = receive;
      mesh.userData.bookId = book.id;
      mesh.userData.repo = book.repo;
      mesh.userData.stackIndex = book.stackIndex;
      mesh.userData.slotIndex = book.slotIndex;
      bookGroup.add(mesh);
      hitMeshes.push(mesh);
      return mesh;
    };

    if (isShelfBook) {
      // --- UPRIGHT STANDING GRIMOIRE ON LIBRARY SHELF ---
      // X = spine thickness (w), Y = upright height (h, rooted at 0), Z = depth (d, spine at +Z)
      const boardT = Math.max(0.012, w * 0.18);
      const pageT = Math.max(0.02, w - boardT * 2);

      // Left & right leather boards standing vertically
      const leftBoard = new THREE.Mesh(boxUnitGeom, coverMat);
      leftBoard.name = `${book.id}-left-board`;
      leftBoard.scale.set(boardT, h, d);
      leftBoard.position.set(-w * 0.5 + boardT * 0.5, 0, 0);
      registerMesh(leftBoard);

      const rightBoard = new THREE.Mesh(boxUnitGeom, coverMat);
      rightBoard.name = `${book.id}-right-board`;
      rightBoard.scale.set(boardT, h, d);
      rightBoard.position.set(w * 0.5 - boardT * 0.5, 0, 0);
      registerMesh(rightBoard);

      // Recessed cream page block (visible from top +Y and back -Z fore-edge)
      const pageBlock = new THREE.Mesh(pageGeom, pageMat);
      pageBlock.name = `${book.id}-pages`;
      pageBlock.scale.set(pageT, h * 0.94, d * 0.92);
      pageBlock.position.set(0, h * 0.03, -d * 0.02);
      registerMesh(pageBlock);

      // Rounded vertical leather spine facing +Z (front of shelf, toward camera)
      const spineDepth = Math.min(d * 0.24, w * 0.72);
      const spineZ = d * 0.5 - spineDepth * 0.22;
      const spineMesh = new THREE.Mesh(verticalSpineGeom, coverMat);
      spineMesh.name = `${book.id}-spine`;
      spineMesh.scale.set(w * 0.98, h * 0.995, spineDepth);
      spineMesh.position.set(0, 0, spineZ);
      registerMesh(spineMesh);

      // 5 raised antique gilt spine hubs along the upright spine
      const hubFrac = [0.14, 0.30, 0.50, 0.70, 0.86];
      for (let bi = 0; bi < hubFrac.length; bi++) {
        const band = new THREE.Mesh(verticalSpineGeom, giltMat);
        band.name = `${book.id}-spine-band-${bi}`;
        band.scale.set(w * 1.03, Math.max(0.011, h * 0.032), spineDepth * 1.18);
        band.position.set(0, h * hubFrac[bi], spineZ + spineDepth * 0.03);
        registerMesh(band, { cast: false, receive: true });
      }

      // Spine arcane crest panel + luminous language-tinted jewel right on the visible +Z spine
      const spineEmblemY = h * 0.58;
      const spineCrest = new THREE.Mesh(boxUnitGeom, insetMat);
      spineCrest.name = `${book.id}-spine-panel`;
      spineCrest.scale.set(w * 0.56, h * 0.14, 0.012);
      spineCrest.position.set(0, spineEmblemY - h * 0.07, spineZ + spineDepth * 0.45);
      registerMesh(spineCrest, { cast: false, receive: true });

      const spineOuter = new THREE.Mesh(boxUnitGeom, giltMat);
      spineOuter.name = `${book.id}-emblem-outer`;
      spineOuter.scale.set(Math.min(w * 0.44, 0.06), Math.min(h * 0.09, 0.042), 0.010);
      spineOuter.position.set(0, spineEmblemY - Math.min(h * 0.045, 0.021), spineZ + spineDepth * 0.49);
      registerMesh(spineOuter, { cast: false, receive: true });

      const spineInner = new THREE.Mesh(boxUnitGeom, emblemMat);
      spineInner.name = `${book.id}-emblem-inner`;
      spineInner.scale.set(Math.min(w * 0.24, 0.034), Math.min(h * 0.05, 0.024), 0.010);
      spineInner.position.set(0, spineEmblemY - Math.min(h * 0.025, 0.012), spineZ + spineDepth * 0.53);
      registerMesh(spineInner, { cast: false, receive: true });

      // Brass fore-edge clasps on the back (-Z) edge
      const clasp = new THREE.Mesh(boxUnitGeom, brassMat);
      clasp.name = `${book.id}-clasp-0`;
      clasp.scale.set(w * 0.72, h * 0.08, 0.022);
      clasp.position.set(0, h * 0.46, -d * 0.49);
      registerMesh(clasp, { cast: false, receive: true });

      // Language-tinted silk bookmark ribbon draping cleanly over the top page edge
      if (langHex || bookIdx % 2 === 0) {
        const ribbonMat = langHex
          ? look.toon(langHex, { outline: false })
          : ribbonMats[bookIdx % ribbonMats.length];
        const ribbon = new THREE.Mesh(boxUnitGeom, ribbonMat);
        ribbon.name = `${book.id}-ribbon`;
        ribbon.scale.set(Math.min(w * 0.34, 0.036), h * 0.16, 0.012);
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

      // 5. Ornate Grimoire Cover Details (strictly inside y in [bodyH, bodyH + emblemHeadroom])
      const insetH = emblemHeadroom * 0.24;
      const outerEmblemH = emblemHeadroom * 0.42;
      const innerEmblemH = emblemHeadroom * 0.34;
      const giltBaseY = bodyH + insetH;
      const coverCenterZ = -d * 0.03;

      const panelW = w * 0.74;
      const panelD = d * 0.68;
      const insetPanel = new THREE.Mesh(boxUnitGeom, insetMat);
      insetPanel.name = `${book.id}-cover-panel`;
      insetPanel.scale.set(panelW, insetH, panelD);
      insetPanel.position.set(0, bodyH, coverCenterZ);
      registerMesh(insetPanel, { cast: false, receive: true });

      const barThick = Math.max(0.022, w * 0.028);
      const frontBorder = new THREE.Mesh(boxUnitGeom, giltMat);
      frontBorder.name = `${book.id}-trim-spine-side`;
      frontBorder.scale.set(panelW + barThick, outerEmblemH, barThick);
      frontBorder.position.set(0, giltBaseY, coverCenterZ + panelD * 0.5);
      registerMesh(frontBorder, { cast: false, receive: true });

      const backBorder = new THREE.Mesh(boxUnitGeom, giltMat);
      backBorder.name = `${book.id}-trim-fore-side`;
      backBorder.scale.set(panelW + barThick, outerEmblemH, barThick);
      backBorder.position.set(0, giltBaseY, coverCenterZ - panelD * 0.5);
      registerMesh(backBorder, { cast: false, receive: true });

      const leftBorder = new THREE.Mesh(boxUnitGeom, giltMat);
      leftBorder.name = `${book.id}-trim-head`;
      leftBorder.scale.set(barThick, outerEmblemH, panelD);
      leftBorder.position.set(-panelW * 0.5, giltBaseY, coverCenterZ);
      registerMesh(leftBorder, { cast: false, receive: true });

      const rightBorder = new THREE.Mesh(boxUnitGeom, giltMat);
      rightBorder.name = `${book.id}-trim-tail`;
      rightBorder.scale.set(barThick, outerEmblemH, panelD);
      rightBorder.position.set(panelW * 0.5, giltBaseY, coverCenterZ);
      registerMesh(rightBorder, { cast: false, receive: true });

      const hingeLine = new THREE.Mesh(boxUnitGeom, giltMat);
      hingeLine.name = `${book.id}-hinge-line`;
      hingeLine.scale.set(w * 0.90, outerEmblemH, barThick * 0.85);
      hingeLine.position.set(0, giltBaseY, d * 0.405);
      registerMesh(hingeLine, { cast: false, receive: true });

      const cornerSize = Math.min(w, d) * 0.20;
      const cornerMarginX = w * 0.455;
      const cornerMarginZ = d * 0.445;
      const corners = [
        [-cornerMarginX, -cornerMarginZ, 1, -1],
        [cornerMarginX, -cornerMarginZ, -1, -1],
        [-cornerMarginX, cornerMarginZ, 1, 1],
        [cornerMarginX, cornerMarginZ, -1, 1],
      ];
      for (let ci = 0; ci < corners.length; ci++) {
        const [cx, cz, sx, sz] = corners[ci];
        const bracket = new THREE.Mesh(cornerGeom, giltMat);
        bracket.name = `${book.id}-corner-${ci}`;
        bracket.scale.set(cornerSize * sx, outerEmblemH * 1.15, cornerSize * sz);
        bracket.position.set(cx, giltBaseY, cz);
        registerMesh(bracket, { cast: false, receive: true });
      }

      const medallion = new THREE.Mesh(ringGeom, giltMat);
      medallion.name = `${book.id}-emblem-ring`;
      const ringDia = Math.min(w, d) * 0.50;
      medallion.scale.set(ringDia, outerEmblemH, ringDia);
      medallion.position.set(0, giltBaseY, coverCenterZ);
      registerMesh(medallion, { cast: false, receive: true });

      const rayLong = new THREE.Mesh(boxUnitGeom, giltMat);
      rayLong.name = `${book.id}-emblem-ray-x`;
      rayLong.scale.set(ringDia * 1.24, outerEmblemH, barThick * 0.9);
      rayLong.position.set(0, giltBaseY, coverCenterZ);
      registerMesh(rayLong, { cast: false, receive: true });

      const rayShort = new THREE.Mesh(boxUnitGeom, giltMat);
      rayShort.name = `${book.id}-emblem-ray-z`;
      rayShort.scale.set(barThick * 0.9, outerEmblemH, ringDia * 1.24);
      rayShort.position.set(0, giltBaseY, coverCenterZ);
      registerMesh(rayShort, { cast: false, receive: true });

      const outerDiamond = new THREE.Mesh(diamondGeom, giltMat);
      outerDiamond.name = `${book.id}-emblem-outer`;
      outerDiamond.scale.set(w * 0.25, outerEmblemH, d * 0.33);
      outerDiamond.position.set(0, giltBaseY, coverCenterZ);
      registerMesh(outerDiamond, { cast: false, receive: true });

      const innerDiamond = new THREE.Mesh(diamondGeom, emblemMat);
      innerDiamond.name = `${book.id}-emblem-inner`;
      innerDiamond.scale.set(w * 0.13, innerEmblemH, d * 0.18);
      innerDiamond.position.set(0, giltBaseY + outerEmblemH, coverCenterZ);
      registerMesh(innerDiamond, { cast: false, receive: true });
    }

    group.add(bookGroup);

    const baseX = book.x;
    const baseY = book.y;
    const baseZ = book.z;
    const baseLeanZ = book.leanZ || 0;
    const isTopOfStack = Boolean(book.isTopOfStack);
    const slideDirX = Math.sin(book.yaw);
    const slideDirZ = Math.cos(book.yaw);
    let targetX = baseX;
    let targetY = baseY;
    let targetZ = baseZ;
    let targetLeanZ = baseLeanZ;
    let isHovered = false;
    let isSelected = false;

    const computeTargets = () => {
      const slide = isShelfBook
        ? (isSelected ? 0.26 : (isHovered ? 0.13 : 0))
        : (isSelected ? 0.24 : (isHovered ? 0.13 : 0));
      const lift = !isShelfBook && isTopOfStack ? (isSelected ? 0.07 : (isHovered ? 0.04 : 0)) : 0;
      targetX = baseX + slideDirX * slide;
      targetY = baseY + lift;
      targetZ = baseZ + slideDirZ * slide;
      targetLeanZ = (isSelected || isHovered) ? 0 : baseLeanZ;
    };

    const snapToTarget = () => {
      bookGroup.position.set(targetX, targetY, targetZ);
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
