import * as THREE from 'three';
import { SLAB, RUIN_SITE, TREE_SITE } from './layout.js';

function createMulberry32(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6D2B79F5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function normalizeTopDeckUVs(geom, width, depth) {
  const pos = geom.attributes.position;
  if (!pos) return;
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    uvs[i * 2 + 0] = Math.max(0, Math.min(1, x / width + 0.5));
    uvs[i * 2 + 1] = Math.max(0, Math.min(1, 0.5 - z / depth));
  }
  geom.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
}

/**
 * Draws a closed organic multi-lobed cel-shaded contour shape on the 2D turf canvas.
 */
function traceOrganicContour(ctx, cx, cy, rx, ry, rot, lobes, phase, wobble) {
  const steps = 48;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const mod =
      1 +
      wobble * Math.sin(a * lobes + phase) +
      wobble * 0.45 * Math.cos(a * (lobes + 2) - phase * 1.3);
    const x = Math.cos(a) * rx * mod;
    const y = Math.sin(a) * ry * mod;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.restore();
}

/**
 * Generates a deterministic crisp cel-shaded meadow turf texture (1024x1024)
 * matching the diorama's stroked-toon aesthetic: clean stepped organic contour zones
 * (no airbrush/watercolor noise, no geometric circle disc) and sparse anime grass marks.
 * Returns null in headless Node tests.
 */
function makeMeadowTurfTexture() {
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') {
    return null;
  }
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const rng = createMulberry32(2026);
  const toCanvas = (u, v) => [u * size, (1 - v) * size];

  // 1. Clean flat base meadow cel color
  ctx.fillStyle = '#4a685c';
  ctx.fillRect(0, 0, size, size);

  // 2. Crisp stepped moss-shadow contours tucked around the ruins & oak tree
  ctx.fillStyle = '#425e54';
  const [ruinX, ruinY] = toCanvas(RUIN_SITE[0] + 0.05, RUIN_SITE[1] + 0.02);
  traceOrganicContour(ctx, ruinX, ruinY, size * 0.22, size * 0.20, 0.35, 3, 0.8, 0.14);
  ctx.fill();

  const [treeX, treeY] = toCanvas(TREE_SITE[0] - 0.02, TREE_SITE[1] - 0.03);
  traceOrganicContour(ctx, treeX, treeY, size * 0.23, size * 0.19, -0.45, 3, 2.1, 0.13);
  ctx.fill();

  // Subtle corner contour accents so the slab corners feel grounded
  const [flX, flY] = toCanvas(0.08, 0.10);
  traceOrganicContour(ctx, flX, flY, size * 0.16, size * 0.13, 0.5, 3, 1.4, 0.12);
  ctx.fill();

  // 3. Organic stepped cel-shaded moonlit clearing (centered around the library shelf & front meadow)
  ctx.fillStyle = '#537364';
  const [clearX, clearY] = toCanvas(0.58, 0.45);
  traceOrganicContour(ctx, clearX, clearY, size * 0.28, size * 0.22, -0.30, 3, 0.4, 0.15);
  ctx.fill();

  const [midX, midY] = toCanvas(0.35, 0.34);
  traceOrganicContour(ctx, midX, midY, size * 0.16, size * 0.12, 0.42, 3, 2.6, 0.14);
  ctx.fill();

  // Inner cel highlight band inside the clearing
  ctx.fillStyle = '#5b7d6c';
  const [hiX, hiY] = toCanvas(0.60, 0.43);
  traceOrganicContour(ctx, hiX, hiY, size * 0.16, size * 0.12, -0.24, 3, 1.7, 0.13);
  ctx.fill();

  // 4. Sparse, crisp stylized anime grass marks (clean 2-3 blade V-clusters, flat cel tones)
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const markCount = 68;
  for (let i = 0; i < markCount; i++) {
    const u = 0.06 + 0.88 * rng();
    const v = 0.06 + 0.88 * rng();
    const [mx, my] = toCanvas(u, v);
    const s = 6.5 + rng() * 5.5;
    const isLight = rng() > 0.45;
    ctx.strokeStyle = isLight ? '#618573' : '#3d584f';
    ctx.lineWidth = 2.1;

    // 2 or 3 crisp curved cel grass blades fanning from a shared root
    const blades = rng() > 0.4 ? 3 : 2;
    for (let b = 0; b < blades; b++) {
      const spread = blades === 3 ? (b - 1) * 0.65 : (b === 0 ? -0.45 : 0.45);
      const h = s * (b === 1 && blades === 3 ? 1.15 : 0.88);
      ctx.beginPath();
      ctx.moveTo(mx, my);
      ctx.quadraticCurveTo(mx + spread * s * 0.55, my - h * 0.55, mx + spread * s, my - h);
      ctx.stroke();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

function createRoundedRectShape(width, depth, radius) {
  const hw = width * 0.5;
  const hd = depth * 0.5;
  const r = Math.min(radius, hw * 0.5, hd * 0.5);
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
  return shape;
}

function makeExtrudedSlabTier(width, depth, height, cornerRadius, bevelSize, bevelThickness) {
  const innerW = Math.max(0.2, width - bevelSize * 2);
  const innerD = Math.max(0.2, depth - bevelSize * 2);
  const innerH = Math.max(0.005, height - bevelThickness * 2);
  const shape = createRoundedRectShape(innerW, innerD, cornerRadius);
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: innerH,
    bevelEnabled: bevelSize > 0 && bevelThickness > 0,
    bevelSegments: 2,
    steps: 1,
    bevelSize,
    bevelThickness,
    curveSegments: 8,
  });
  // Rotate so extrusion axis (+Z) becomes +Y, centered in X and Z, resting at y=0..height
  geom.rotateX(-Math.PI / 2);
  geom.translate(0, bevelThickness, 0);
  geom.computeVertexNormals();
  return geom;
}

function makeTrailRibbonGeometry(
  points,
  halfWidth,
  yOffset,
  { seed = 1, roundStart = true, roundEnd = true } = {}
) {
  if (!points || points.length < 2) return null;

  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  const n = points.length;
  const capSamples = Math.min(4, Math.floor((n - 1) / 3));

  for (let i = 0; i < n; i++) {
    const prev = points[Math.max(0, i - 1)];
    const next = points[Math.min(n - 1, i + 1)];
    const tx = next.x - prev.x;
    const tz = next.z - prev.z;
    const len = Math.max(1e-6, Math.hypot(tx, tz));
    const nx = -tz / len;
    const nz = tx / len;

    const t = i / (n - 1);

    // Smooth elliptical end-cap taper over several samples (no harsh pointy arrow tip!)
    let capFactor = 1.0;
    if (roundStart && i < capSamples) {
      const f = i / capSamples; // 0..1
      capFactor = Math.min(capFactor, 0.38 + 0.62 * Math.sqrt(Math.max(0, 1 - (1 - f) * (1 - f))));
    }
    if (roundEnd && i > n - 1 - capSamples) {
      const f = (n - 1 - i) / capSamples; // 0..1
      capFactor = Math.min(capFactor, 0.36 + 0.64 * Math.sqrt(Math.max(0, 1 - (1 - f) * (1 - f))));
    }

    // Subtle organic asymmetric edge wear so the footpath feels naturally trodden into meadow turf
    const leftWobble = 1.0 + 0.13 * Math.sin(t * 11.5 + seed * 1.7) + 0.06 * Math.cos(t * 19.0 + seed);
    const rightWobble = 1.0 + 0.13 * Math.cos(t * 10.2 + seed * 2.3) + 0.06 * Math.sin(t * 17.5 - seed);
    const hwL = halfWidth * capFactor * leftWobble;
    const hwR = halfWidth * capFactor * rightWobble;

    const p = points[i];
    positions.push(p.x - nx * hwL, yOffset, p.z - nz * hwL);
    positions.push(p.x + nx * hwR, yOffset, p.z + nz * hwR);
    normals.push(0, 1, 0, 0, 1, 0);
    uvs.push(0, t, 1, t);

    if (i > 0) {
      const base = (i - 1) * 2;
      indices.push(base, base + 1, base + 2);
      indices.push(base + 1, base + 3, base + 2);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  return geom;
}

function makeNaturalFlagstoneGeometry(variant = 0) {
  // 3 irregular flat-shaded bevelled flagstone silhouettes (pentagonal / hexagonal / asymmetric)
  // matching the faceted stroked-toon limestone language of ruin.glb & library steps.
  const contours = [
    [
      [-0.86, -0.48],
      [0.14, -0.92],
      [0.92, -0.34],
      [0.78, 0.62],
      [-0.18, 0.90],
      [-0.94, 0.36],
    ],
    [
      [-0.78, -0.68],
      [0.42, -0.86],
      [0.95, -0.10],
      [0.64, 0.78],
      [-0.48, 0.84],
      [-0.92, 0.08],
    ],
    [
      [-0.90, -0.32],
      [-0.14, -0.94],
      [0.74, -0.64],
      [0.94, 0.24],
      [0.24, 0.92],
      [-0.66, 0.68],
    ],
  ];
  const pts = contours[variant % contours.length];
  const shape = new THREE.Shape();
  shape.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    shape.lineTo(pts[i][0], pts[i][1]);
  }
  shape.closePath();

  const extruded = new THREE.ExtrudeGeometry(shape, {
    depth: 0.74,
    bevelEnabled: true,
    bevelSegments: 1,
    steps: 1,
    bevelSize: 0.08,
    bevelThickness: 0.13,
    curveSegments: 1,
  });
  extruded.rotateX(-Math.PI / 2);
  extruded.computeBoundingBox();
  const bb = extruded.boundingBox;
  const sy = 1 / Math.max(1e-6, bb.max.y - bb.min.y);
  extruded.translate(0, -bb.min.y, 0);
  extruded.scale(1, sy, 1);

  let geom = extruded;
  if (extruded.index) {
    geom = extruded.toNonIndexed();
    extruded.dispose();
  }
  geom.computeVertexNormals();
  return geom;
}

/**
 * Builds the bevelled meadow plinth slab, moonlit ground pool, dirt trails, and stepping stones.
 * Top meadow deck rests flush at y = 0.0; plinth descends to y = -SLAB.height (-0.55).
 */
export function buildTerrain(look, layout) {
  const group = new THREE.Group();
  group.name = 'meadow-terrain';

  // 1. Extruded bevelled meadow slab (total height 0.55, top flush at y = 0.0)
  const slabGroup = new THREE.Group();
  slabGroup.name = 'meadow-slab';

  const baseTierH = 0.24;
  const upperSlateH = 0.245;
  const turfRimH = 0.05;
  const topDeckH = 0.015; // 0.24 + 0.245 + 0.05 + 0.015 = 0.55

  const baseGeom = makeExtrudedSlabTier(SLAB.width, SLAB.depth, baseTierH, 0.20, 0.025, 0.02);
  const baseMat = look.toon(0x2a3547, { outline: true, stroke: 0.0032 });
  const baseMesh = new THREE.Mesh(baseGeom, baseMat);
  baseMesh.position.y = -SLAB.height; // -0.55 .. -0.31
  baseMesh.castShadow = true;
  baseMesh.receiveShadow = true;
  baseMesh.name = 'slab-slate-base';
  slabGroup.add(baseMesh);

  const upperGeom = makeExtrudedSlabTier(SLAB.width - 0.06, SLAB.depth - 0.06, upperSlateH, 0.18, 0.02, 0.015);
  const upperMat = look.toon(0x3f4f63, { outline: true, stroke: 0.0032 });
  const upperMesh = new THREE.Mesh(upperGeom, upperMat);
  upperMesh.position.y = -SLAB.height + baseTierH; // -0.31 .. -0.065
  upperMesh.castShadow = true;
  upperMesh.receiveShadow = true;
  upperMesh.name = 'slab-slate-upper';
  slabGroup.add(upperMesh);

  const rimGeom = makeExtrudedSlabTier(SLAB.width + 0.04, SLAB.depth + 0.04, turfRimH, 0.20, 0.022, 0.014);
  const rimMat = look.toon(0x5e7969, { outline: true, stroke: 0.0032 });
  const rimMesh = new THREE.Mesh(rimGeom, rimMat);
  rimMesh.position.y = -topDeckH - turfRimH; // -0.065 .. -0.015
  rimMesh.castShadow = true;
  rimMesh.receiveShadow = true;
  rimMesh.name = 'slab-turf-rim';
  slabGroup.add(rimMesh);

  const topGeom = makeExtrudedSlabTier(SLAB.width, SLAB.depth, topDeckH, 0.18, 0.015, 0.004);
  normalizeTopDeckUVs(topGeom, SLAB.width, SLAB.depth);
  const turfTexture = makeMeadowTurfTexture();
  const topMat = look.toon(turfTexture ? 0xffffff : 0x4a685c, {
    outline: false,
    ...(turfTexture ? { map: turfTexture } : {}),
  });
  const topMesh = new THREE.Mesh(topGeom, topMat);
  topMesh.position.y = -topDeckH; // -0.015 .. 0.000
  topMesh.receiveShadow = true;
  topMesh.name = 'slab-meadow-top';
  slabGroup.add(topMesh);

  group.add(slabGroup);

  // 2. Winding organic worn-earth main trail + optional curved ruin branch ribbon (outline off)
  const trailsGroup = new THREE.Group();
  trailsGroup.name = 'meadow-trails';

  const trailEdgeMat = look.toon(0x3a5454, { outline: false });
  const trailDirtMat = look.toon(0xc5b48b, { outline: false });

  const mainUnderGeom = makeTrailRibbonGeometry(layout?.mainTrail, 0.21, 0.008, { seed: 1, roundStart: true, roundEnd: true });
  const mainDirtGeom = makeTrailRibbonGeometry(layout?.mainTrail, 0.158, 0.014, { seed: 1, roundStart: true, roundEnd: true });
  if (mainUnderGeom && mainDirtGeom) {
    const mainUnder = new THREE.Mesh(mainUnderGeom, trailEdgeMat);
    mainUnder.receiveShadow = true;
    mainUnder.name = 'main-trail-edge';
    trailsGroup.add(mainUnder);

    const mainDirt = new THREE.Mesh(mainDirtGeom, trailDirtMat);
    mainDirt.receiveShadow = true;
    mainDirt.name = 'main-trail-dirt';
    trailsGroup.add(mainDirt);
  }

  if (layout?.showBranch && layout?.branchTrail?.length >= 2) {
    const branchUnderGeom = makeTrailRibbonGeometry(layout.branchTrail, 0.165, 0.007, { seed: 4, roundStart: false, roundEnd: true });
    const branchDirtGeom = makeTrailRibbonGeometry(layout.branchTrail, 0.120, 0.013, { seed: 4, roundStart: false, roundEnd: true });
    if (branchUnderGeom && branchDirtGeom) {
      const branchUnder = new THREE.Mesh(branchUnderGeom, trailEdgeMat);
      branchUnder.receiveShadow = true;
      branchUnder.name = 'branch-trail-edge';
      trailsGroup.add(branchUnder);

      const branchDirt = new THREE.Mesh(branchDirtGeom, trailDirtMat);
      branchDirt.receiveShadow = true;
      branchDirt.name = 'branch-trail-dirt';
      trailsGroup.add(branchDirt);

      // Soft organic worn-earth pad right at the Y-fork so the branch merges smoothly into the main trail
      const forkPt = layout.branchTrail[0];
      const forkEdgeGeom = new THREE.CircleGeometry(0.24, 16);
      forkEdgeGeom.rotateX(-Math.PI / 2);
      const forkEdge = new THREE.Mesh(forkEdgeGeom, trailEdgeMat);
      forkEdge.position.set(forkPt.x, 0.0075, forkPt.z);
      forkEdge.receiveShadow = true;
      forkEdge.name = 'branch-fork-edge';
      trailsGroup.add(forkEdge);

      const forkDirtGeom = new THREE.CircleGeometry(0.185, 16);
      forkDirtGeom.rotateX(-Math.PI / 2);
      const forkDirt = new THREE.Mesh(forkDirtGeom, trailDirtMat);
      forkDirt.position.set(forkPt.x, 0.0135, forkPt.z);
      forkDirt.receiveShadow = true;
      forkDirt.name = 'branch-fork-dirt';
      trailsGroup.add(forkDirt);
    }
  }

  group.add(trailsGroup);

  // 4. Natural flat-shaded faceted stepping flagstones (warm meadow limestone -> weathered ruin stone)
  if (layout?.stones?.length > 0) {
    const stonesGroup = new THREE.Group();
    stonesGroup.name = 'stepping-stones';
    const stoneGeoms = [
      makeNaturalFlagstoneGeometry(0),
      makeNaturalFlagstoneGeometry(1),
      makeNaturalFlagstoneGeometry(2),
    ];
    const stoneMats = [
      look.toon(0xdfd5ba, { outline: true, stroke: 0.0022 }), // warm meadow sandstone
      look.toon(0xd0c9b7, { outline: true, stroke: 0.0022 }), // weathered limestone
      look.toon(0xbec2c4, { outline: true, stroke: 0.0022 }), // cool ruin-transition flagstone
    ];

    for (const stone of layout.stones) {
      const geom = stoneGeoms[(stone.shapeIndex ?? stone.index ?? 0) % stoneGeoms.length];
      const mat = stoneMats[(stone.toneIndex ?? 0) % stoneMats.length];
      const aspect = Number.isFinite(stone.aspect) ? stone.aspect : 0.80;
      const mesh = new THREE.Mesh(geom, mat);
      mesh.position.set(stone.x, stone.y, stone.z);
      mesh.rotation.y = stone.yaw;
      mesh.scale.set(stone.radius, stone.height, stone.radius * aspect);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.name = stone.id || `stone-${stone.index}`;
      stonesGroup.add(mesh);

      // Small tucked-in companion pebble chips beside select stones so the path feels hand-laid & aged
      if ((stone.branch === 'ruin' && stone.slot % 2 === 1) || (stone.branch === 'main' && stone.slot % 4 === 2)) {
        const side = stone.slot % 2 === 0 ? 1 : -1;
        const chipOffX = Math.cos(stone.yaw) * (stone.radius * 0.92) * side;
        const chipOffZ = -Math.sin(stone.yaw) * (stone.radius * 0.92) * side;
        const chip = new THREE.Mesh(stoneGeoms[(stone.slot + 1) % stoneGeoms.length], stoneMats[Math.min(2, (stone.toneIndex ?? 0) + 1)]);
        chip.position.set(stone.x + chipOffX, stone.y, stone.z + chipOffZ);
        chip.rotation.y = stone.yaw + 0.9;
        chip.scale.set(stone.radius * 0.36, stone.height * 0.72, stone.radius * 0.30);
        chip.castShadow = false;
        chip.receiveShadow = true;
        chip.name = `${mesh.name}-chip`;
        stonesGroup.add(chip);
      }
    }
    group.add(stonesGroup);
  }

  return group;
}
