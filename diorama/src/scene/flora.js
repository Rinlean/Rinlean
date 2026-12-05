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

function makeGrassTuftGeometry() {
  const positions = [];
  const normals = [];
  const blades = [
    { angle: 0.0, lean: 0.055, height: 0.16, width: 0.016 },
    { angle: 1.25, lean: 0.062, height: 0.135, width: 0.015 },
    { angle: 2.55, lean: 0.052, height: 0.15, width: 0.016 },
    { angle: 3.85, lean: 0.066, height: 0.125, width: 0.014 },
    { angle: 5.10, lean: 0.048, height: 0.145, width: 0.015 },
  ];

  for (const b of blades) {
    const cos = Math.cos(b.angle);
    const sin = Math.sin(b.angle);
    const px = -sin * b.width;
    const pz = cos * b.width;

    const bL = [cos * 0.01 + px, 0, sin * 0.01 + pz];
    const bR = [cos * 0.01 - px, 0, sin * 0.01 - pz];
    const mL = [cos * (b.lean * 0.48) + px * 0.55, b.height * 0.55, sin * (b.lean * 0.48) + pz * 0.55];
    const mR = [cos * (b.lean * 0.48) - px * 0.55, b.height * 0.55, sin * (b.lean * 0.48) - pz * 0.55];
    const tip = [cos * b.lean, b.height, sin * b.lean];

    pushTri(positions, normals, bL, bR, mR);
    pushTri(positions, normals, bL, mR, mL);
    pushTri(positions, normals, mL, mR, tip);
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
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
      if (i % 2 === 0) darkTufts.push(rec);
      else lightTufts.push(rec);
    }

    const darkTuftMat = look.toon(0x3f5d54, { outline: false, side: THREE.DoubleSide });
    const lightTuftMat = look.toon(0x587b69, { outline: false, side: THREE.DoubleSide });

    populateInstanced(tuftGeom, darkTuftMat, darkTufts, 'grass-tufts-dark');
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
