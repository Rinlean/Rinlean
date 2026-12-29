import * as THREE from 'three';

function pushTri(positions, normals, a, b, c) {
  const abx = b[0] - a[0];
  const aby = b[1] - a[1];
  const abz = b[2] - a[2];
  const acx = c[0] - a[0];
  const acy = c[1] - a[1];
  const acz = c[2] - a[2];
  let nx = aby * acz - abz * acy;
  let ny = abz * acx - abx * acz;
  let nz = abx * acy - aby * acx;
  const len = Math.hypot(nx, ny, nz) || 1;
  nx /= len;
  ny /= len;
  nz /= len;

  positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  normals.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
}

function makeStemGeometry() {
  const positions = [];
  const normals = [];
  const h = 0.14;
  const rBot = 0.008;
  const rTop = 0.0045;
  const sides = 4;

  // Tapered 4-sided stalk rooted flush at y = 0
  for (let i = 0; i < sides; i++) {
    const a0 = (i / sides) * Math.PI * 2;
    const a1 = ((i + 1) / sides) * Math.PI * 2;
    const b0 = [Math.cos(a0) * rBot, 0, Math.sin(a0) * rBot];
    const b1 = [Math.cos(a1) * rBot, 0, Math.sin(a1) * rBot];
    const t0 = [Math.cos(a0) * rTop, h, Math.sin(a0) * rTop];
    const t1 = [Math.cos(a1) * rTop, h, Math.sin(a1) * rTop];
    pushTri(positions, normals, b0, b1, t1);
    pushTri(positions, normals, b0, t1, t0);
  }

  // Two small upward-angled basal leaves
  for (const dir of [-1, 1]) {
    const base = [0, 0.015, 0];
    const left = [dir * 0.022, 0.045, 0.012];
    const right = [dir * 0.022, 0.045, -0.012];
    const tip = [dir * 0.048, 0.072, 0];
    pushTri(positions, normals, base, left, tip);
    pushTri(positions, normals, base, tip, right);
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return geom;
}

function makeBlossomPetalGeometry() {
  const positions = [];
  const normals = [];
  const petals = 5;
  const centerY = 0.142;

  for (let i = 0; i < petals; i++) {
    const angle = (i / petals) * Math.PI * 2;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const perpX = -sin;
    const perpZ = cos;

    const base = [cos * 0.008, centerY, sin * 0.008];
    const midL = [cos * 0.036 + perpX * 0.019, centerY + 0.012, sin * 0.036 + perpZ * 0.019];
    const midR = [cos * 0.036 - perpX * 0.019, centerY + 0.012, sin * 0.036 - perpZ * 0.019];
    const tip = [cos * 0.068, centerY + 0.022, sin * 0.068];

    pushTri(positions, normals, base, midL, tip);
    pushTri(positions, normals, base, tip, midR);
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return geom;
}

function makeStamenGeometry() {
  const geom = new THREE.OctahedronGeometry(0.016, 0);
  geom.scale(1.0, 0.72, 1.0);
  geom.translate(0, 0.148, 0);
  return geom;
}

function pushColoredTri(positions, normals, colors, a, b, c, ca, cb, cc) {
  pushTri(positions, normals, a, b, c);
  colors.push(ca[0], ca[1], ca[2], cb[0], cb[1], cb[2], cc[0], cc[1], cc[2]);
}

function makeGrassTuftGeometry() {
  const positions = [];
  const normals = [];
  const colors = [];

  // 5 graceful arching meadow blades with darker grounded base -> lighter moonlit tip
  const blades = [
    { angle: 0.05, lean: 0.062, height: 0.155, width: 0.017, r0: 0.011 },
    { angle: 1.28, lean: 0.070, height: 0.130, width: 0.016, r0: 0.012 },
    { angle: 2.54, lean: 0.058, height: 0.150, width: 0.017, r0: 0.010 },
    { angle: 3.82, lean: 0.072, height: 0.122, width: 0.015, r0: 0.013 },
    { angle: 5.08, lean: 0.055, height: 0.142, width: 0.016, r0: 0.011 },
  ];

  const cBase = [0.68, 0.74, 0.72];
  const cMid = [0.92, 0.96, 0.92];
  const cTip = [1.14, 1.18, 1.08];

  for (const b of blades) {
    const cos = Math.cos(b.angle);
    const sin = Math.sin(b.angle);
    const px = -sin * b.width;
    const pz = cos * b.width;

    const bL = [cos * b.r0 + px, 0, sin * b.r0 + pz];
    const bR = [cos * b.r0 - px, 0, sin * b.r0 - pz];
    const mR1 = b.r0 + b.lean * 0.34;
    const mL = [cos * mR1 + px * 0.62, b.height * 0.46, sin * mR1 + pz * 0.62];
    const mR = [cos * mR1 - px * 0.62, b.height * 0.46, sin * mR1 - pz * 0.62];
    const uR1 = b.r0 + b.lean * 0.72;
    const uL = [cos * uR1 + px * 0.28, b.height * 0.80, sin * uR1 + pz * 0.28];
    const uR = [cos * uR1 - px * 0.28, b.height * 0.80, sin * uR1 - pz * 0.28];
    const tip = [cos * (b.r0 + b.lean), b.height, sin * (b.r0 + b.lean)];

    pushColoredTri(positions, normals, colors, bL, bR, mR, cBase, cBase, cMid);
    pushColoredTri(positions, normals, colors, bL, mR, mL, cBase, cMid, cMid);
    pushColoredTri(positions, normals, colors, mL, mR, uR, cMid, cMid, cTip);
    pushColoredTri(positions, normals, colors, mL, uR, uL, cMid, cTip, cTip);
    pushColoredTri(positions, normals, colors, uL, uR, tip, cTip, cTip, cTip);
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geom.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geom;
}

const CLUSTER_OFFSETS = Object.freeze([
  { dx: -0.032, dz: 0.018, s: 0.92, yawOff: 0.4, variant: 'classic' },
  { dx: 0.034, dz: 0.014, s: 0.84, yawOff: 2.3, variant: 'pale' },
  { dx: 0.002, dz: -0.034, s: 0.88, yawOff: 4.1, variant: 'deep' },
]);

/**
 * Builds instanced blue moon-flower drifts (classic, pale, deep, 3-blossom clusters)
 * and instanced meadow grass tufts, cleanly rooted at y = 0 with un-outlined crisp petals.
 */
export function buildFlora(look, layout) {
  const group = new THREE.Group();
  group.name = 'meadow-flora';

  const flowers = layout?.flowers ?? [];
  const tufts = layout?.tufts ?? [];

  // Expand single flowers + 3-blossom clusters into individual blossom records
  const allBlossoms = [];
  const byVariant = { classic: [], pale: [], deep: [] };

  for (let i = 0; i < flowers.length; i++) {
    const f = flowers[i];
    if (f.variant === 'cluster') {
      const cosY = Math.cos(f.yaw);
      const sinY = Math.sin(f.yaw);
      for (let c = 0; c < CLUSTER_OFFSETS.length; c++) {
        const off = CLUSTER_OFFSETS[c];
        const rx = off.dx * f.scale * cosY - off.dz * f.scale * sinY;
        const rz = off.dx * f.scale * sinY + off.dz * f.scale * cosY;
        const rec = {
          x: f.x + rx,
          y: 0,
          z: f.z + rz,
          scale: f.scale * off.s,
          yaw: f.yaw + off.yawOff,
          phase: (i * 0.73 + c * 1.1) % (Math.PI * 2),
        };
        allBlossoms.push(rec);
        byVariant[off.variant].push(rec);
      }
    } else {
      const rec = {
        x: f.x,
        y: 0,
        z: f.z,
        scale: f.scale,
        yaw: f.yaw,
        phase: (i * 0.73) % (Math.PI * 2),
      };
      allBlossoms.push(rec);
      const bucket = byVariant[f.variant] ?? byVariant.classic;
      bucket.push(rec);
    }
  }

  const animatedMeshes = [];
  const dummy = new THREE.Object3D();

  const populateInstanced = (geom, mat, records, name) => {
    if (records.length === 0) return null;
    const mesh = new THREE.InstancedMesh(geom, mat, records.length);
    mesh.name = name;
    mesh.castShadow = false;
    mesh.receiveShadow = true;

    for (let i = 0; i < records.length; i++) {
      const r = records[i];
      dummy.position.set(r.x, r.y, r.z);
      dummy.rotation.set(0, r.yaw, 0);
      dummy.scale.setScalar(r.scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    group.add(mesh);
    animatedMeshes.push({ mesh, records });
    return mesh;
  };

  if (allBlossoms.length > 0) {
    const stemGeom = makeStemGeometry();
    const petalGeom = makeBlossomPetalGeometry();
    const stamenGeom = makeStamenGeometry();

    const stemMat = look.toon(0x89a684, { outline: false, side: THREE.DoubleSide });
    const classicMat = look.toon(0x8cb6ff, { outline: false, side: THREE.DoubleSide });
    const paleMat = look.toon(0xc8ddff, { outline: false, side: THREE.DoubleSide });
    const deepMat = look.toon(0x6387e3, { outline: false, side: THREE.DoubleSide });
    const stamenMat = look.flat(0xfff0b8);

    populateInstanced(stemGeom, stemMat, allBlossoms, 'moon-flower-stems');
    populateInstanced(petalGeom, classicMat, byVariant.classic, 'moon-flower-petals-classic');
    populateInstanced(petalGeom, paleMat, byVariant.pale, 'moon-flower-petals-pale');
    populateInstanced(petalGeom, deepMat, byVariant.deep, 'moon-flower-petals-deep');
    populateInstanced(stamenGeom, stamenMat, allBlossoms, 'moon-flower-stamens');
  }

  if (tufts.length > 0) {
    const tuftGeom = makeGrassTuftGeometry();
    const darkTufts = [];
    const midTufts = [];
    const lightTufts = [];
    for (let i = 0; i < tufts.length; i++) {
      const t = tufts[i];
      const rec = {
        x: t.x,
        y: 0,
        z: t.z,
        scale: t.scale,
        yaw: t.yaw,
        phase: (i * 0.91) % (Math.PI * 2),
      };
      if (t.tone === 'dark' || (!t.tone && i % 3 === 0)) darkTufts.push(rec);
      else if (t.tone === 'light' || (!t.tone && i % 3 === 2)) lightTufts.push(rec);
      else midTufts.push(rec);
    }

    const darkTuftMat = look.toon(0x3e5d53, { outline: false, side: THREE.DoubleSide, vertexColors: true });
    const midTuftMat = look.toon(0x527664, { outline: false, side: THREE.DoubleSide, vertexColors: true });
    const lightTuftMat = look.toon(0x698f76, { outline: false, side: THREE.DoubleSide, vertexColors: true });

    populateInstanced(tuftGeom, darkTuftMat, darkTufts, 'grass-tufts-dark');
    populateInstanced(tuftGeom, midTuftMat, midTufts, 'grass-tufts-mid');
    populateInstanced(tuftGeom, lightTuftMat, lightTufts, 'grass-tufts-light');
  }

  let isAtRest = true;

  function update(t = 0, reducedMotion = false) {
    if (animatedMeshes.length === 0) return;

    const shouldRest = reducedMotion || t === 0;
    if (shouldRest) {
      if (isAtRest) return;
      for (const { mesh, records } of animatedMeshes) {
        for (let i = 0; i < records.length; i++) {
          const r = records[i];
          dummy.position.set(r.x, r.y, r.z);
          dummy.rotation.set(0, r.yaw, 0);
          dummy.scale.setScalar(r.scale);
          dummy.updateMatrix();
          mesh.setMatrixAt(i, dummy.matrix);
        }
        mesh.instanceMatrix.needsUpdate = true;
      }
      isAtRest = true;
      return;
    }

    isAtRest = false;
    for (const { mesh, records } of animatedMeshes) {
      for (let i = 0; i < records.length; i++) {
        const r = records[i];
        const wave = Math.sin(t * 1.55 + r.x * 0.65 + r.z * 0.50 + r.phase * 0.35);
        dummy.position.set(r.x, r.y, r.z);
        dummy.rotation.set(wave * 0.065, r.yaw, wave * 0.045);
        dummy.scale.setScalar(r.scale);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  return { group, update };
}
