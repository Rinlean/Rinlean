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

  // 3. Organic stepped cel-shaded moonlit clearing (replaces the old geometric circle)
  ctx.fillStyle = '#537364';
  const [clearX, clearY] = toCanvas(0.64, 0.46);
  traceOrganicContour(ctx, clearX, clearY, size * 0.27, size * 0.21, -0.32, 3, 0.4, 0.15);
  ctx.fill();

  const [midX, midY] = toCanvas(0.36, 0.36);
  traceOrganicContour(ctx, midX, midY, size * 0.16, size * 0.12, 0.42, 3, 2.6, 0.14);
  ctx.fill();

  // Inner cel highlight band inside the clearing
  ctx.fillStyle = '#5b7d6c';
  const [hiX, hiY] = toCanvas(0.67, 0.44);
  traceOrganicContour(ctx, hiX, hiY, size * 0.15, size * 0.11, -0.25, 3, 1.7, 0.13);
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

function makeTrailRibbonGeometry(points, halfWidth, yOffset) {
  if (!points || points.length < 2) return null;

  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i < points.length; i++) {
    const prev = points[Math.max(0, i - 1)];
    const next = points[Math.min(points.length - 1, i + 1)];
    const tx = next.x - prev.x;
    const tz = next.z - prev.z;
    const len = Math.max(1e-6, Math.hypot(tx, tz));
    const nx = -tz / len;
    const nz = tx / len;

    // Gentle end-cap taper on first and last point for clean rounded look
    const t = i / (points.length - 1);
    const taper = i === 0 || i === points.length - 1 ? 0.55 : 1.0;
    const hw = halfWidth * taper;

    const p = points[i];
    positions.push(p.x - nx * hw, yOffset, p.z - nz * hw);
    positions.push(p.x + nx * hw, yOffset, p.z + nz * hw);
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

function makeBevelledStoneGeometry() {
  // Unit-radius bevelled stepping stone profile (scaled per-stone in X/Z/Y)
  const profile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.96, 0.0),
    new THREE.Vector2(1.0, 0.22),
    new THREE.Vector2(0.95, 0.80),
    new THREE.Vector2(0.84, 1.0),
    new THREE.Vector2(0.0, 1.0),
  ];
  const geom = new THREE.LatheGeometry(profile, 14);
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

  // 2. Winding sandy dirt main trail + optional ruin branch ribbon (outline off)
  const trailsGroup = new THREE.Group();
  trailsGroup.name = 'meadow-trails';

  const trailEdgeMat = look.toon(0x385153, { outline: false });
  const trailDirtMat = look.toon(0xc9b88c, { outline: false });

  const mainUnderGeom = makeTrailRibbonGeometry(layout?.mainTrail, 0.22, 0.008);
  const mainDirtGeom = makeTrailRibbonGeometry(layout?.mainTrail, 0.17, 0.014);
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
    const branchUnderGeom = makeTrailRibbonGeometry(layout.branchTrail, 0.17, 0.007);
    const branchDirtGeom = makeTrailRibbonGeometry(layout.branchTrail, 0.13, 0.013);
    if (branchUnderGeom && branchDirtGeom) {
      const branchUnder = new THREE.Mesh(branchUnderGeom, trailEdgeMat);
      branchUnder.receiveShadow = true;
      branchUnder.name = 'branch-trail-edge';
      trailsGroup.add(branchUnder);

      const branchDirt = new THREE.Mesh(branchDirtGeom, trailDirtMat);
      branchDirt.receiveShadow = true;
      branchDirt.name = 'branch-trail-dirt';
      trailsGroup.add(branchDirt);
    }
  }

  group.add(trailsGroup);

  // 4. Bevelled warm-limestone stepping stones (#dfd5ba)
  if (layout?.stones?.length > 0) {
    const stonesGroup = new THREE.Group();
    stonesGroup.name = 'stepping-stones';
    const stoneGeom = makeBevelledStoneGeometry();
    const stoneMat = look.toon(0xdfd5ba, { outline: true, stroke: 0.0024 });

    for (const stone of layout.stones) {
      const mesh = new THREE.Mesh(stoneGeom, stoneMat);
      mesh.position.set(stone.x, stone.y, stone.z);
      mesh.rotation.y = stone.yaw;
      mesh.scale.set(stone.radius, stone.height, stone.radius * 0.78);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.name = stone.id || `stone-${stone.index}`;
      stonesGroup.add(mesh);
    }
    group.add(stonesGroup);
  }

  return group;
}
