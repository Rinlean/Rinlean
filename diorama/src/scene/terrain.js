import * as THREE from 'three';
import { SLAB, uvToWorld } from './layout.js';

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
  const topMat = look.toon(0x4a685c, { outline: false });
  const topMesh = new THREE.Mesh(topGeom, topMat);
  topMesh.position.y = -topDeckH; // -0.015 .. 0.000
  topMesh.receiveShadow = true;
  topMesh.name = 'slab-meadow-top';
  slabGroup.add(topMesh);

  group.add(slabGroup);

  // 2. Soft moonlit ground pool mesh (outline disabled via look.flat)
  const moonCenter = uvToWorld(0.71, 0.48, 0.004);
  const poolGeom = new THREE.CircleGeometry(1, 32);
  poolGeom.rotateX(-Math.PI / 2);
  const poolMat = look.flat(0x7c97cf, {
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
  });
  const poolMesh = new THREE.Mesh(poolGeom, poolMat);
  poolMesh.position.set(moonCenter.x, moonCenter.y, moonCenter.z);
  poolMesh.scale.set(1.75, 1, 1.65);
  poolMesh.name = 'moonlit-ground-pool';
  group.add(poolMesh);

  // 3. Winding sandy dirt main trail + optional ruin branch ribbon (outline off)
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
