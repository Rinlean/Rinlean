import * as THREE from 'three';

/**
 * Himmel's Hero Sword driven blade-down into cracked, mossy ruined stone debris.
 * Modeled after Hero's_Sword.webp for the stroked-toon 4-step ramp + OutlineEffect aesthetic:
 * - Broad slate-steel double-edged blade with bright silver beveled outer edges
 * - Tapered antique-gold central ridge flowing from a raised gold oval bezel with deep oval sapphire gem
 * - Faceted angular gold crossguard sloping subtly toward the grip
 * - Tightly cord-ribbed dark navy-slate grip ending in a compact domed antique-gold pommel cap
 * Native height ~1.66 units (scaled by 0.44 in the diorama to ~0.73 world units).
 * Ground-aligned so the base of the stone debris rests flush at y = 0.
 */
export function buildHimmelSwordInStone(look) {
  const root = new THREE.Group();
  root.name = 'himmel-sword-in-stone';

  const stoneLit = look.toon(0xb3bacd, { outline: true, stroke: 0.0028 });
  const stoneMid = look.toon(0x8e96ae, { outline: true, stroke: 0.0026 });
  const stoneDark = look.toon(0x697189, { outline: true, stroke: 0.0024 });
  const mossDark = look.toon(0x3c5f54, { outline: true, stroke: 0.0020 });
  const mossMid = look.toon(0x547c6d, { outline: true, stroke: 0.0018 });

  const bladeCore = look.toon(0x7c8aa3, { outline: true, stroke: 0.0024 });
  const bladeEdge = look.toon(0xd7e0ef, { outline: true, stroke: 0.0020 });
  const goldBright = look.toon(0xe3c66f, { outline: true, stroke: 0.0022 });
  const goldDeep = look.toon(0xb89640, { outline: true, stroke: 0.0020 });
  const gripNavy = look.toon(0x384361, { outline: true, stroke: 0.0022 });
  const gripRib = look.toon(0x2b334c, { outline: false });
  const gemSapphire = look.toon(0x3340b8, { outline: true, stroke: 0.0016 });
  const gemHighlight = look.flat(0x9ab0ff);

  // -------------------------------------------------------------------------
  // 1. Cracked Ruined Pedestal / Fallen Masonry Debris (grounded flush at y = 0)
  // -------------------------------------------------------------------------
  const stoneGroup = new THREE.Group();
  stoneGroup.name = 'sword-stone-debris';

  const baseBlock = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.16, 0.58), stoneMid);
  baseBlock.position.set(0, 0.08, 0);
  baseBlock.rotation.y = 0.08;
  baseBlock.castShadow = true;
  baseBlock.receiveShadow = true;
  stoneGroup.add(baseBlock);

  const upperRockShape = new THREE.Shape();
  upperRockShape.moveTo(-0.30, -0.22);
  upperRockShape.lineTo(0.24, -0.24);
  upperRockShape.lineTo(0.32, -0.06);
  upperRockShape.lineTo(0.27, 0.21);
  upperRockShape.lineTo(-0.08, 0.25);
  upperRockShape.lineTo(-0.33, 0.12);
  upperRockShape.closePath();

  const upperRockGeom = new THREE.ExtrudeGeometry(upperRockShape, {
    depth: 0.24,
    bevelEnabled: true,
    bevelSegments: 2,
    bevelSize: 0.045,
    bevelThickness: 0.045,
  });
  upperRockGeom.rotateX(-Math.PI / 2);
  upperRockGeom.computeBoundingBox();
  upperRockGeom.translate(0, -upperRockGeom.boundingBox.min.y, 0);
  upperRockGeom.computeVertexNormals();

  const upperRock = new THREE.Mesh(upperRockGeom, stoneLit);
  upperRock.position.set(0.02, 0.14, -0.01);
  upperRock.rotation.y = -0.14;
  upperRock.castShadow = true;
  upperRock.receiveShadow = true;
  stoneGroup.add(upperRock);

  const debrisBlocks = [
    [-0.36, 0.12, 0.18, 0.24, 0.18, 0.20, 0.04, 0.45, -0.10, stoneLit],
    [0.36, 0.09, 0.16, 0.20, 0.14, 0.18, -0.05, -0.52, 0.08, stoneDark],
    [0.24, 0.08, -0.28, 0.22, 0.14, 0.16, 0.06, 0.78, 0.04, stoneMid],
    [-0.28, 0.07, -0.26, 0.18, 0.12, 0.16, -0.04, -0.35, 0.06, stoneDark],
    [0.14, 0.44, 0.07, 0.14, 0.09, 0.11, 0.18, 0.42, -0.20, stoneMid],
    [-0.13, 0.43, -0.08, 0.13, 0.08, 0.10, -0.16, -0.60, 0.16, stoneDark],
  ];
  for (const [x, y, z, w, h, d, rx, ry, rz, mat] of debrisBlocks) {
    const blk = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    blk.position.set(x, y, z);
    blk.rotation.set(rx, ry, rz);
    blk.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(blk);
    if (bb.min.y < 0) blk.position.y -= bb.min.y;
    blk.castShadow = true;
    blk.receiveShadow = true;
    stoneGroup.add(blk);
  }

  const crackSlot = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.03, 0.07), stoneDark);
  crackSlot.position.set(0.0, 0.46, 0.0);
  crackSlot.rotation.y = 0.10;
  stoneGroup.add(crackSlot);

  const mossGeom = new THREE.DodecahedronGeometry(1, 0);
  const mossSpecs = [
    [-0.26, 0.22, 0.19, 0.11, 0.055, 0.09, mossMid],
    [0.29, 0.19, 0.20, 0.10, 0.05, 0.09, mossDark],
    [0.24, 0.21, -0.19, 0.12, 0.055, 0.10, mossMid],
    [-0.30, 0.16, -0.16, 0.11, 0.05, 0.09, mossDark],
  ];
  for (const [x, y, z, sx, sy, sz, mat] of mossSpecs) {
    const m = new THREE.Mesh(mossGeom, mat);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    m.castShadow = true;
    m.receiveShadow = true;
    stoneGroup.add(m);
  }

  root.add(stoneGroup);

  // -------------------------------------------------------------------------
  // 2. Hero's Sword (embedded blade-down into the stone at a subtle ~7° cant)
  // -------------------------------------------------------------------------
  const sword = new THREE.Group();
  sword.name = 'himmel-sword';
  sword.position.set(0.0, 0.42, 0.0);
  sword.rotation.set(0.05, 0.08, -0.11);

  // Broad slate-steel central blade fuller + bright silver outer beveled edges
  const bladeLen = 0.88;
  const edgeShape = new THREE.Shape();
  edgeShape.moveTo(0, 0.024);
  edgeShape.lineTo(0.106, 0);
  edgeShape.lineTo(0, -0.024);
  edgeShape.lineTo(-0.106, 0);
  edgeShape.closePath();

  const edgeGeom = new THREE.ExtrudeGeometry(edgeShape, {
    depth: bladeLen,
    bevelEnabled: false,
    steps: 6,
  });
  edgeGeom.rotateX(-Math.PI / 2);
  const ePos = edgeGeom.attributes.position;
  for (let i = 0; i < ePos.count; i++) {
    const t = ePos.getY(i) / bladeLen; // 0 in rock -> 1 at guard
    ePos.setX(i, ePos.getX(i) * (0.86 + 0.16 * t));
  }
  edgeGeom.computeVertexNormals();
  const bladeOuterMesh = new THREE.Mesh(edgeGeom, bladeEdge);
  bladeOuterMesh.position.y = -0.14;
  bladeOuterMesh.castShadow = true;
  bladeOuterMesh.receiveShadow = true;
  sword.add(bladeOuterMesh);

  // Darker slate-steel central flat panel inset slightly from bright silver edges
  const coreShape = new THREE.Shape();
  coreShape.moveTo(0, 0.026);
  coreShape.lineTo(0.072, 0.011);
  coreShape.lineTo(0.072, -0.011);
  coreShape.lineTo(0, -0.026);
  coreShape.lineTo(-0.072, -0.011);
  coreShape.lineTo(-0.072, 0.011);
  coreShape.closePath();

  const coreGeom = new THREE.ExtrudeGeometry(coreShape, {
    depth: bladeLen * 0.96,
    bevelEnabled: false,
    steps: 4,
  });
  coreGeom.rotateX(-Math.PI / 2);
  const cPos = coreGeom.attributes.position;
  for (let i = 0; i < cPos.count; i++) {
    const t = cPos.getY(i) / (bladeLen * 0.96);
    cPos.setX(i, cPos.getX(i) * (0.88 + 0.14 * t));
  }
  coreGeom.computeVertexNormals();
  const bladeCoreMesh = new THREE.Mesh(coreGeom, bladeCore);
  bladeCoreMesh.position.y = -0.13;
  sword.add(bladeCoreMesh);

  const guardY = -0.14 + bladeLen; // 0.74

  // Proud tapered antique-gold central spine running DOWN both faces of the blade to a crisp point
  // Built as an extruded tapered strip in XY so its Z depth stays cleanly proud of the steel blade!
  const spineTopY = guardY - 0.11;
  const spineLen = 0.56;
  const spineShape = new THREE.Shape();
  spineShape.moveTo(-0.026, 0);
  spineShape.lineTo(0.026, 0);
  spineShape.lineTo(0.014, -spineLen * 0.65);
  spineShape.lineTo(0, -spineLen);
  spineShape.lineTo(-0.014, -spineLen * 0.65);
  spineShape.closePath();

  const spineGeom = new THREE.ExtrudeGeometry(spineShape, {
    depth: 0.068,
    bevelEnabled: true,
    bevelSegments: 1,
    bevelSize: 0.004,
    bevelThickness: 0.004,
  });
  spineGeom.translate(0, 0, -0.034);
  spineGeom.computeVertexNormals();
  const ridgeMesh = new THREE.Mesh(spineGeom, goldBright);
  ridgeMesh.position.y = spineTopY;
  ridgeMesh.castShadow = true;
  sword.add(ridgeMesh);

  // Raised antique-gold oval bezel collar sitting ON THE BLADE BASE just below the crossguard
  const gemY = guardY - 0.092;
  const bezelGeom = new THREE.SphereGeometry(0.058, 14, 12);
  bezelGeom.scale(1.02, 1.48, 0.72);
  const bezelMesh = new THREE.Mesh(bezelGeom, goldBright);
  bezelMesh.position.y = gemY;
  bezelMesh.castShadow = true;
  sword.add(bezelMesh);

  // Gold collar bridge tying the oval bezel seamlessly up into the crossguard housing
  const bezelBridge = new THREE.Mesh(new THREE.BoxGeometry(0.118, 0.095, 0.068), goldBright);
  bezelBridge.position.y = guardY - 0.032;
  sword.add(bezelBridge);

  // Smooth oval deep sapphire-indigo cabochon gem on both faces of the bezel
  for (const face of [-1, 1]) {
    const cab = new THREE.Mesh(new THREE.SphereGeometry(0.044, 14, 12), gemSapphire);
    cab.scale.set(0.86, 1.32, 0.44);
    cab.position.set(0, gemY, face * 0.032);
    sword.add(cab);

    const spec = new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 8), gemHighlight);
    spec.scale.set(0.72, 1.38, 0.40);
    spec.position.set(-0.011 * face, gemY + 0.015, face * 0.048);
    sword.add(spec);
  }

  // Faceted angular antique-gold crossguard matching Hero's_Sword.webp (inverted for blade-down)
  // Wide stepped shoulder block + sleek angular quillons sloping subtly toward the grip
  const guardShape = new THREE.Shape();
  guardShape.moveTo(0, -0.058);      // blade-side collar apex (merges into bezel)
  guardShape.lineTo(0.118, -0.046);  // stepped shoulder base
  guardShape.lineTo(0.148, -0.008);  // lower shoulder facet
  guardShape.lineTo(0.320, 0.046);   // angular quillon lower edge sloping toward grip
  guardShape.lineTo(0.352, 0.072);   // crisp faceted quillon tip
  guardShape.lineTo(0.285, 0.086);   // upper quillon bevel
  guardShape.lineTo(0.155, 0.062);   // guard ridge toward grip
  guardShape.lineTo(0, 0.074);       // grip-side central crest
  guardShape.lineTo(-0.155, 0.062);
  guardShape.lineTo(-0.285, 0.086);
  guardShape.lineTo(-0.352, 0.072);
  guardShape.lineTo(-0.320, 0.046);
  guardShape.lineTo(-0.148, -0.008);
  guardShape.lineTo(-0.118, -0.046);
  guardShape.closePath();

  const guardGeom = new THREE.ExtrudeGeometry(guardShape, {
    depth: 0.066,
    bevelEnabled: true,
    bevelSegments: 1,
    bevelSize: 0.012,
    bevelThickness: 0.012,
  });
  guardGeom.translate(0, 0, -0.033);
  guardGeom.computeVertexNormals();

  const guardMesh = new THREE.Mesh(guardGeom, goldBright);
  guardMesh.position.y = guardY + 0.015;
  guardMesh.castShadow = true;
  guardMesh.receiveShadow = true;
  sword.add(guardMesh);

  // Stepped deeper-gold flange rim on the grip side of the crossguard
  const guardRim = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.026, 0.086), goldDeep);
  guardRim.position.y = guardY + 0.090;
  sword.add(guardRim);

  // Tightly cord-ribbed dark navy-slate grip (flaring slightly toward pommel, matching reference)
  const gripLen = 0.34;
  const gripBaseY = guardY + 0.102;
  const gripCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.052, 0.036, gripLen, 12),
    gripNavy
  );
  gripCore.scale.set(1.12, 1.0, 0.84);
  gripCore.position.y = gripBaseY + gripLen * 0.5;
  gripCore.castShadow = true;
  sword.add(gripCore);

  const ribCount = 9;
  for (let i = 0; i < ribCount; i++) {
    const t = (i + 0.5) / ribCount;
    const radius = 0.036 + (0.052 - 0.036) * t;
    const rib = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.0085, 6, 14), i % 2 === 0 ? gripNavy : gripRib);
    rib.rotation.x = Math.PI / 2;
    rib.scale.set(1.13, 0.85, 1.0);
    rib.position.y = gripBaseY + gripLen * t;
    sword.add(rib);
  }

  // Compact domed/rounded-flat antique-gold pommel cap (faithful to Hero's_Sword.webp)
  const pommelBaseY = gripBaseY + gripLen;
  const pommelNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.060, 0.054, 0.026, 12), goldDeep);
  pommelNeck.scale.set(1.10, 1.0, 0.85);
  pommelNeck.position.y = pommelBaseY + 0.013;
  sword.add(pommelNeck);

  const pommelCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.062, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.54),
    goldBright
  );
  pommelCap.scale.set(1.08, 0.68, 0.84);
  pommelCap.position.y = pommelBaseY + 0.022;
  pommelCap.castShadow = true;
  sword.add(pommelCap);

  root.add(sword);
  return root;
}

/**
 * Frieren's Iconic Staff modeled faithfully after Frieren's_Staff.webp:
 * - Slim dark reddish-brown wooden shaft with stepped bell-flared antique-brass bottom ferrule
 * - Tapered ribbed brass neck collar flowing into a SIDEWAYS C-shaped antique-gold crescent opening right
 * - Small conical brass stud perched on the upper-left crown of the crescent
 * - Smooth circular antique-brass inner ring + 3 radial spokes (top, left, bottom) framing a glossy crimson orb
 * - Crimson cloth ribbon wrapped diagonally around the lower-left curve of the crescent with hanging
 *   double-tailed ribbon, gold cinch ring, and crimson tassel
 * Native height ~2.12 units (scaled by 0.44 in the diorama to ~0.93 world units).
 * Base ferrule rests flush at y = 0.
 */
export function buildFrierenStaff(look) {
  const root = new THREE.Group();
  root.name = 'frieren-staff';

  const woodShaft = look.toon(0x6e2726, { outline: true, stroke: 0.0024 });
  const brassBright = look.toon(0xcab067, { outline: true, stroke: 0.0022 });
  const brassDeep = look.toon(0x9a8042, { outline: true, stroke: 0.0020 });
  const rubyBody = look.toon(0xc41a24, { outline: true, stroke: 0.0018 });
  const rubySpec = look.flat(0xff9aa5);
  const clothRed = look.toon(0xa62d2b, { outline: true, stroke: 0.0020 });
  const clothDark = look.toon(0x7c1f1e, { outline: true, stroke: 0.0018 });

  // 1. Stepped bell-flared antique-brass bottom ferrule cap (y in [0, 0.14])
  const footBase = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.048, 0.042, 12), brassBright);
  footBase.position.y = 0.021;
  footBase.castShadow = true;
  root.add(footBase);

  const footWaist = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.036, 0.068, 12), brassDeep);
  footWaist.position.y = 0.075;
  footWaist.castShadow = true;
  root.add(footWaist);

  const footRing = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.008, 6, 14), brassBright);
  footRing.rotation.x = Math.PI / 2;
  footRing.position.y = 0.114;
  root.add(footRing);

  // 2. Slim smooth dark reddish-brown wooden shaft (y in [0.115, 1.50])
  const shaftLen = 1.385;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.026, shaftLen, 12), woodShaft);
  shaft.position.y = 0.115 + shaftLen * 0.5;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  root.add(shaft);

  // 3. Tapered ribbed antique-brass neck collar (y in [1.49, 1.62])
  const neckY = 1.50;
  const neckRing1 = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.008, 6, 14), brassBright);
  neckRing1.rotation.x = Math.PI / 2;
  neckRing1.position.y = neckY + 0.010;
  root.add(neckRing1);

  const neckSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.033, 0.072, 12), brassDeep);
  neckSleeve.position.y = neckY + 0.050;
  neckSleeve.castShadow = true;
  root.add(neckSleeve);

  const neckRing2 = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.009, 6, 14), brassBright);
  neckRing2.rotation.x = Math.PI / 2;
  neckRing2.position.y = neckY + 0.090;
  root.add(neckRing2);

  // 4. Iconic SIDEWAYS C-Shaped Antique-Gold Crescent Head (opening to the right +X!)
  // Head center shifted slightly left (-0.04) so the lower crescent curve sits cleanly atop the shaft!
  const headCenterX = -0.03;
  const headCenterY = neckY + 0.325;
  const crescentRadius = 0.215;
  const tubeRadius = 0.036;

  // Build C-arc sweeping from bottom-right (-32 deg), around bottom (-90), left (-180 / +180),
  // over top (+90), to upper-right hook (+56 deg) — leaving the right side (+X) open!
  const arcPoints = [];
  const startDeg = -32;
  const endDeg = -304; // goes clockwise: -32 -> -90 (bottom) -> -180 (left) -> -270 (top) -> -304 (upper-right)
  const arcSamples = 36;
  for (let i = 0; i <= arcSamples; i++) {
    const t = i / arcSamples;
    const rad = ((startDeg + (endDeg - startDeg) * t) * Math.PI) / 180;
    arcPoints.push(
      new THREE.Vector3(
        headCenterX + Math.cos(rad) * crescentRadius,
        headCenterY + Math.sin(rad) * crescentRadius,
        0
      )
    );
  }
  const cCurve = new THREE.CatmullRomCurve3(arcPoints);
  const cGeom = new THREE.TubeGeometry(cCurve, 40, tubeRadius, 12, false);
  const cMesh = new THREE.Mesh(cGeom, brassBright);
  cMesh.castShadow = true;
  cMesh.receiveShadow = true;
  root.add(cMesh);

  // Rounded-tapered brass caps on both ends of the C-crescent
  for (const endPt of [arcPoints[0], arcPoints[arcPoints.length - 1]]) {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(tubeRadius * 0.96, 10, 8), brassBright);
    cap.position.copy(endPt);
    cap.castShadow = true;
    root.add(cap);
  }

  // Small conical pointed brass stud perched on top-left crown of the C-crescent (as in reference!)
  const studAngle = (114 * Math.PI) / 180;
  const stud = new THREE.Mesh(new THREE.ConeGeometry(0.030, 0.056, 10), brassBright);
  stud.position.set(
    headCenterX + Math.cos(studAngle) * (crescentRadius + tubeRadius + 0.018),
    headCenterY + Math.sin(studAngle) * (crescentRadius + tubeRadius + 0.018),
    0
  );
  stud.rotation.z = studAngle - Math.PI / 2;
  stud.castShadow = true;
  root.add(stud);

  // 5. Smooth Circular Inner Brass Ring + 3 Radial Spokes (top, left, bottom) + Glossy Crimson Orb
  const innerRingR = 0.125;
  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(innerRingR, 0.017, 10, 28), brassDeep);
  innerRing.position.set(headCenterX, headCenterY, 0);
  innerRing.castShadow = true;
  root.add(innerRing);

  // 3 short radial spokes linking outer C-crescent to inner brass ring (top, left, bottom only!)
  for (const deg of [90, 180, 270]) {
    const rad = (deg * Math.PI) / 180;
    const midR = (innerRingR + crescentRadius) * 0.5;
    const spokeLen = crescentRadius - innerRingR;
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, spokeLen, 8), brassDeep);
    spoke.position.set(
      headCenterX + Math.cos(rad) * midR,
      headCenterY + Math.sin(rad) * midR,
      0
    );
    spoke.rotation.z = rad - Math.PI / 2;
    root.add(spoke);
  }

  // Smooth glossy crimson-red orb cradled snugly inside the brass ring
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.106, 18, 14), rubyBody);
  orb.position.set(headCenterX, headCenterY, 0);
  orb.scale.set(1.0, 1.0, 0.88);
  orb.castShadow = true;
  root.add(orb);

  // Crisp glossy specular highlight on both faces of the ruby orb
  for (const face of [-1, 1]) {
    const spec = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 8), rubySpec);
    spec.scale.set(1.15, 0.72, 0.45);
    spec.position.set(headCenterX + 0.030 * face, headCenterY + 0.036, face * 0.082);
    spec.rotation.z = -0.45 * face;
    root.add(spec);
  }

  // 6. Iconic Red Cloth Ribbon wrapped snugly around the lower-left curve of the C-crescent + hanging tails & tassel
  const wrapPoints = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const rad = ((-150 + 40 * t) * Math.PI) / 180;
    wrapPoints.push(
      new THREE.Vector3(
        headCenterX + Math.cos(rad) * crescentRadius,
        headCenterY + Math.sin(rad) * crescentRadius,
        0
      )
    );
  }
  const wrapSleeveGeom = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(wrapPoints),
    16,
    tubeRadius * 1.12,
    12,
    false
  );
  const wrapSleeve = new THREE.Mesh(wrapSleeveGeom, clothRed);
  wrapSleeve.castShadow = true;
  root.add(wrapSleeve);

  // Subtle dark diagonal fold seams across the snug crimson wrap sleeve
  const seamAngles = [-145, -135, -125, -115];
  for (const deg of seamAngles) {
    const rad = (deg * Math.PI) / 180;
    const seam = new THREE.Mesh(new THREE.TorusGeometry(tubeRadius * 1.12, 0.006, 6, 14), clothDark);
    seam.position.set(
      headCenterX + Math.cos(rad) * crescentRadius,
      headCenterY + Math.sin(rad) * crescentRadius,
      0
    );
    const tangent = new THREE.Vector3(-Math.sin(rad), Math.cos(rad), 0).normalize();
    seam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tangent);
    root.add(seam);
  }

  // Hanging double-tailed crimson cloth ribbon + gold cinch ring + red tassel dropping down from lower-left curve
  const ribAnchorDeg = -130;
  const ribAnchorRad = (ribAnchorDeg * Math.PI) / 180;
  const ribX = headCenterX + Math.cos(ribAnchorRad) * (crescentRadius + 0.008);
  const ribTopY = headCenterY + Math.sin(ribAnchorRad) * (crescentRadius + 0.008);

  const ribbonTailGroup = new THREE.Group();
  ribbonTailGroup.name = 'frieren-staff-ribbon';
  ribbonTailGroup.position.set(ribX, ribTopY, 0);

  // Primary ribbon strip tapering neatly into the brass cinch band
  const tail1 = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.015, 0.24, 6), clothRed);
  tail1.scale.set(1.1, 1.0, 0.35);
  tail1.position.set(-0.004, -0.12, 0.008);
  tail1.rotation.z = -0.025;
  tail1.castShadow = true;
  ribbonTailGroup.add(tail1);

  // Secondary slightly darker ribbon fold behind for depth
  const tail2 = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.014, 0.22, 6), clothDark);
  tail2.scale.set(1.05, 1.0, 0.32);
  tail2.position.set(0.010, -0.115, -0.008);
  tail2.rotation.z = 0.025;
  tail2.castShadow = true;
  ribbonTailGroup.add(tail2);

  // Small antique-gold cinch band tying the ribbon above the tassel
  const cinch = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.018, 0.024, 10), brassBright);
  cinch.position.set(0.002, -0.242, 0);
  ribbonTailGroup.add(cinch);

  // Fuller crimson teardrop tassel below cinch
  const tasselTop = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.072, 10), clothRed);
  tasselTop.position.set(0.002, -0.284, 0);
  tasselTop.castShadow = true;
  ribbonTailGroup.add(tasselTop);

  const tasselTip = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), clothDark);
  tasselTip.scale.set(1.0, 0.65, 1.0);
  tasselTip.position.set(0.002, -0.320, 0);
  ribbonTailGroup.add(tasselTip);

  root.add(ribbonTailGroup);

  return root;
}
