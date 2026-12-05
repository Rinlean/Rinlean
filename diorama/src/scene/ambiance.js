import * as THREE from 'three';

const RAD2DEG = 180 / Math.PI;

function makeRightWingGeometry() {
  // Sculpted forewing + hindwing silhouette extending along +X from pivot at x=0
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.015);
  shape.bezierCurveTo(0.055, 0.095, 0.145, 0.088, 0.135, 0.012);
  shape.bezierCurveTo(0.115, -0.014, 0.082, -0.016, 0.068, -0.022);
  shape.bezierCurveTo(0.102, -0.042, 0.092, -0.092, 0.042, -0.078);
  shape.bezierCurveTo(0.015, -0.070, 0.004, -0.035, 0, -0.016);
  shape.closePath();

  const geom = new THREE.ShapeGeometry(shape, 8);
  // Lay wing flat in XZ plane (extending in +X, forewing toward -Z, hindwing toward +Z)
  geom.rotateX(-Math.PI / 2);
  return geom;
}

/**
 * Builds articulated 3D golden butterflies and warm glowing fireflies.
 * In snapshotMode, hides the 3D ambiance group (avoiding double-rendering with the
 * SVG overlay's CSS-animated fauna) while preserving all world anchor exports.
 */
export function buildAmbiance(look, layout, { snapshotMode = false } = {}) {
  const group = new THREE.Group();
  group.name = 'meadow-ambiance';
  group.visible = !snapshotMode;

  const butterflyAnchors = [];
  const fireflyAnchors = [];
  const butterflyActors = [];
  const fireflyActors = [];

  const butterflies = layout?.butterflies ?? [];
  const fireflies = layout?.fireflies ?? [];

  if (butterflies.length > 0) {
    const butterfliesGroup = new THREE.Group();
    butterfliesGroup.name = 'meadow-butterflies';

    const bodyGeom = new THREE.CapsuleGeometry(0.012, 0.055, 4, 6);
    bodyGeom.rotateX(Math.PI / 2);
    const rightWingGeom = makeRightWingGeometry();
    const leftWingGeom = rightWingGeom.clone();
    leftWingGeom.scale(-1, 1, 1);

    const bodyMat = look.toon(0x5c3e1e, { outline: false });
    const goldWingMat = look.flat(0xf8c55a, { side: THREE.DoubleSide });
    const paleWingMat = look.flat(0xf0a84c, { side: THREE.DoubleSide });

    for (const b of butterflies) {
      const worldPos = new THREE.Vector3(b.x, b.y, b.z);
      const angle = b.yaw * RAD2DEG;
      butterflyAnchors.push({
        id: b.id,
        u: b.u,
        v: b.v,
        worldPos,
        scale: b.scale,
        angle,
        pale: Boolean(b.pale),
        phase: b.phase,
      });

      const actor = new THREE.Group();
      actor.name = b.id;
      actor.position.copy(worldPos);
      actor.rotation.y = b.yaw;
      actor.scale.setScalar(b.scale * 1.15);

      const body = new THREE.Mesh(bodyGeom, bodyMat);
      actor.add(body);

      const wingMat = b.pale ? paleWingMat : goldWingMat;

      const leftPivot = new THREE.Group();
      leftPivot.name = `${b.id}-wing-left`;
      const leftWing = new THREE.Mesh(leftWingGeom, wingMat);
      leftPivot.add(leftWing);
      leftPivot.rotation.z = -0.35;
      actor.add(leftPivot);

      const rightPivot = new THREE.Group();
      rightPivot.name = `${b.id}-wing-right`;
      const rightWing = new THREE.Mesh(rightWingGeom, wingMat);
      rightPivot.add(rightWing);
      rightPivot.rotation.z = 0.35;
      actor.add(rightPivot);

      butterfliesGroup.add(actor);
      butterflyActors.push({
        group: actor,
        leftPivot,
        rightPivot,
        basePos: worldPos.clone(),
        baseYaw: b.yaw,
        phase: b.phase,
      });
    }

    group.add(butterfliesGroup);
  }

  if (fireflies.length > 0) {
    const firefliesGroup = new THREE.Group();
    firefliesGroup.name = 'meadow-fireflies';

    const coreGeom = new THREE.SphereGeometry(0.022, 8, 8);
    const haloGeom = new THREE.SphereGeometry(0.068, 10, 10);
    const coreMat = look.flat(0xfff7d6);

    for (const f of fireflies) {
      const worldPos = new THREE.Vector3(f.x, f.y, f.z);
      fireflyAnchors.push({
        id: f.id,
        u: f.u,
        v: f.v,
        worldPos,
        scale: f.scale,
        opacity: f.opacity,
        phase: f.phase,
      });

      const actor = new THREE.Group();
      actor.name = f.id;
      actor.position.copy(worldPos);
      actor.scale.setScalar(f.scale);

      const core = new THREE.Mesh(coreGeom, coreMat);
      actor.add(core);

      const haloMat = look.flat(0xffe7a6, {
        transparent: true,
        opacity: 0.30 * f.opacity,
        depthWrite: false,
      });
      const halo = new THREE.Mesh(haloGeom, haloMat);
      actor.add(halo);

      firefliesGroup.add(actor);
      fireflyActors.push({
        group: actor,
        halo,
        haloMat,
        basePos: worldPos.clone(),
        baseScale: f.scale,
        baseOpacity: f.opacity,
        phase: f.phase,
      });
    }

    group.add(firefliesGroup);
  }

  function update(t = 0, reducedMotion = false) {
    for (const b of butterflyActors) {
      if (reducedMotion || t === 0) {
        b.group.position.copy(b.basePos);
        b.group.rotation.y = b.baseYaw;
        b.leftPivot.rotation.z = -0.35;
        b.rightPivot.rotation.z = 0.35;
        continue;
      }

      const flap = 0.25 + Math.sin(t * 7.8 + b.phase) * 0.62;
      b.leftPivot.rotation.z = -flap;
      b.rightPivot.rotation.z = flap;

      b.group.position.set(
        b.basePos.x + Math.sin(t * 0.9 + b.phase) * 0.075,
        b.basePos.y + Math.sin(t * 1.85 + b.phase * 1.3) * 0.045,
        b.basePos.z + Math.cos(t * 0.75 + b.phase) * 0.065
      );
      b.group.rotation.y = b.baseYaw + Math.sin(t * 0.8 + b.phase) * 0.22;
    }

    for (const f of fireflyActors) {
      if (reducedMotion || t === 0) {
        f.group.position.copy(f.basePos);
        f.halo.scale.setScalar(1);
        f.haloMat.opacity = 0.30 * f.baseOpacity;
        continue;
      }

      const pulse = 0.55 + 0.45 * Math.sin(t * 2.4 + f.phase);
      f.group.position.set(
        f.basePos.x + Math.sin(t * 0.65 + f.phase) * 0.09,
        f.basePos.y + Math.sin(t * 1.15 + f.phase * 1.4) * 0.06,
        f.basePos.z + Math.cos(t * 0.55 + f.phase) * 0.09
      );
      f.halo.scale.setScalar(0.82 + pulse * 0.42);
      f.haloMat.opacity = (0.14 + pulse * 0.26) * f.baseOpacity;
    }
  }

  return { group, butterflyAnchors, fireflyAnchors, update };
}
