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

/**
 * Builds interactive stroked-toon antique leather grimoire stacks bound to repository metadata.
 * Spine runs along the long X edge on the +Z (front-left) binding side, with recessed cream pages,
 * brass corner protectors, fore-edge clasps, 5 raised spine hubs, and an ornate arcane cover seal.
 * Bottom book of each stack sits flush at y = 0 with zero inter-book vertical gaps or penetration.
 */
export function buildGrimoires(look, layout) {
  const group = new THREE.Group();
  group.name = 'meadow-grimoires';

  const bookEntries = [];
  const books = layout?.books ?? [];
  if (books.length === 0) {
    return { group, bookEntries };
  }

  // Shared unit geometries across all books
  const boardGeom = makeUnitBevelBoardGeometry();
  const pageGeom = new THREE.BoxGeometry(1, 1, 1);
  pageGeom.translate(0, 0.5, 0);
  const spineGeom = makeUnitLongSpineGeometry();
  const diamondGeom = makeUnitDiamondGeometry();
  const ringGeom = makeUnitMedallionRingGeometry();
  const cornerGeom = makeUnitCornerBracketGeometry();
  const boxUnitGeom = new THREE.BoxGeometry(1, 1, 1);
  boxUnitGeom.translate(0, 0.5, 0);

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
    bookGroup.userData.bookId = book.id;
    bookGroup.userData.repo = book.repo;
    bookGroup.userData.stackIndex = book.stackIndex;
    bookGroup.userData.slotIndex = book.slotIndex;

    const w = book.bookWidth;  // Long spine axis (X)
    const h = book.bookHeight;
    const d = book.bookDepth;  // Short width axis (Z)
    const emblemHeadroom = Math.min(0.009, h * 0.08);
    const bodyH = h - emblemHeadroom;
    const boardT = bodyH * 0.18;
    const pageH = Math.max(0.004, bodyH - boardT * 2);

    const bindingColor = BOOK_PALETTE[book.colorIndex % BOOK_PALETTE.length];
    const insetColor = darkenHex(bindingColor, 0.72);

    // Per-book materials so hover/selection never mutates sibling books
    const coverMat = look.toon(bindingColor, { outline: true, stroke: 0.0028 });
    const insetMat = look.toon(insetColor, { outline: false });
    const giltMat = look.toon(0xf3d48c, { outline: false });
    const brassMat = look.toon(0xd8ae5c, { outline: true, stroke: 0.0016 });
    const emblemMat = look.toon(0xfff0be, {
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

    // Optional tucked silk bookmark ribbon peeking from the +X head/tail page edge
    if (bookIdx % 2 === 0) {
      const ribbon = new THREE.Mesh(boxUnitGeom, ribbonMats[bookIdx % ribbonMats.length]);
      ribbon.name = `${book.id}-ribbon`;
      const ribLen = w * 0.11;
      ribbon.scale.set(ribLen, Math.max(0.004, pageH * 0.22), d * 0.075);
      ribbon.position.set(w * 0.475, boardT + pageH * 0.26, -d * 0.12);
      ribbon.rotation.y = (bookIdx % 4 === 0 ? 1 : -1) * 0.14;
      registerMesh(ribbon, { cast: false, receive: true });
    }

    // 5. Ornate Grimoire Cover Details (strictly inside y in [bodyH, bodyH + emblemHeadroom])
    const insetH = emblemHeadroom * 0.24;
    const outerEmblemH = emblemHeadroom * 0.42;
    const innerEmblemH = emblemHeadroom * 0.34;
    const giltBaseY = bodyH + insetH;
    const coverCenterZ = -d * 0.03; // Centered on the visible cover panel clear of the +Z spine hinge

    // Darker debossed inner leather field sitting cleanly on topBoard
    const panelW = w * 0.74;
    const panelD = d * 0.68;
    const insetPanel = new THREE.Mesh(boxUnitGeom, insetMat);
    insetPanel.name = `${book.id}-cover-panel`;
    insetPanel.scale.set(panelW, insetH, panelD);
    insetPanel.position.set(0, bodyH, coverCenterZ);
    registerMesh(insetPanel, { cast: false, receive: true });

    // Bold 4-sided antique gilt border frame around the inset cover panel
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

    // Spine hinge fillet line parallel to the +Z spine
    const hingeLine = new THREE.Mesh(boxUnitGeom, giltMat);
    hingeLine.name = `${book.id}-hinge-line`;
    hingeLine.scale.set(w * 0.90, outerEmblemH, barThick * 0.85);
    hingeLine.position.set(0, giltBaseY, d * 0.405);
    registerMesh(hingeLine, { cast: false, receive: true });

    // 4 L-shaped brass corner protectors hugging the cover corners inward
    // (Note: rotateX(-PI/2) maps 2D +Y to 3D -Z, so sz=+1 extends toward -Z and sz=-1 toward +Z.)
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

    // Ornate central arcane crest: ringed medallion + cardinal rays + diamond + luminous jewel core
    const medallion = new THREE.Mesh(ringGeom, giltMat);
    medallion.name = `${book.id}-emblem-ring`;
    const ringDia = Math.min(w, d) * 0.50;
    medallion.scale.set(ringDia, outerEmblemH, ringDia);
    medallion.position.set(0, giltBaseY, coverCenterZ);
    registerMesh(medallion, { cast: false, receive: true });

    // Crossed filigree cardinal rays inside the medallion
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

    group.add(bookGroup);

    const baseY = book.y;
    let isHovered = false;
    let isSelected = false;

    const applyVisualState = () => {
      const lift = isSelected ? 0.10 : (isHovered ? 0.06 : 0);
      bookGroup.position.y = baseY + lift;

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
      baseY,
      repo: book.repo,
      stackIndex: book.stackIndex,
      slotIndex: book.slotIndex,
      setHover(active) {
        const next = Boolean(active);
        if (next === isHovered) return;
        isHovered = next;
        applyVisualState();
      },
      setSelected(active) {
        const next = Boolean(active);
        if (next === isSelected) return;
        isSelected = next;
        applyVisualState();
      },
    });
  }

  return { group, bookEntries };
}
