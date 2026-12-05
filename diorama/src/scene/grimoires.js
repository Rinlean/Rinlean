import * as THREE from 'three';

export const BOOK_PALETTE = Object.freeze([
  0x81679b, // plum
  0x4f7879, // teal
  0x925e78, // rosewood
  0x546d96, // slate blue
  0x9a7b58, // ochre
  0x865f56, // chestnut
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

function makeUnitSpineGeometry() {
  // Cylinder along Z (book depth), radius 0.5 in X/Y, normalized so Y in [0, 1], Z in [-0.5, 0.5]
  const geom = new THREE.CylinderGeometry(0.5, 0.5, 1.0, 12);
  geom.rotateX(Math.PI / 2);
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

/**
 * Builds interactive stroked-toon antique leather grimoire stacks bound to repository metadata.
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
  const spineGeom = makeUnitSpineGeometry();
  const bandGeom = makeUnitSpineGeometry();
  const diamondGeom = makeUnitDiamondGeometry();
  const trimBarGeom = new THREE.BoxGeometry(1, 1, 1);
  trimBarGeom.translate(0, 0.5, 0);

  // Shared cream page material (unchanged on hover/select)
  const pageMat = look.toon(0xeadab7, { outline: true, stroke: 0.0020 });

  for (const book of books) {
    const bookGroup = new THREE.Group();
    bookGroup.name = book.id;
    bookGroup.position.set(book.x, book.y, book.z);
    bookGroup.rotation.y = book.yaw;
    bookGroup.userData.bookId = book.id;
    bookGroup.userData.repo = book.repo;
    bookGroup.userData.stackIndex = book.stackIndex;
    bookGroup.userData.slotIndex = book.slotIndex;

    const w = book.bookWidth;
    const h = book.bookHeight;
    const d = book.bookDepth;
    const emblemHeadroom = Math.min(0.003, h * 0.03);
    const bodyH = h - emblemHeadroom;
    const boardT = bodyH * 0.18;
    const pageH = Math.max(0.004, bodyH - boardT * 2);

    const bindingColor = BOOK_PALETTE[book.colorIndex % BOOK_PALETTE.length];
    // Per-book materials so hover/selection never mutates sibling books
    const coverMat = look.toon(bindingColor, { outline: true, stroke: 0.0028 });
    const giltMat = look.toon(0xeccb8f, { outline: false });
    const emblemMat = look.toon(0xf7e2ad, {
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

    // Bottom overhanging bevelled leather board: y in [0, boardT]
    const bottomBoard = new THREE.Mesh(boardGeom, coverMat);
    bottomBoard.name = `${book.id}-bottom-board`;
    bottomBoard.scale.set(w, boardT, d);
    bottomBoard.position.set(0, 0, 0);
    registerMesh(bottomBoard);

    // Top overhanging bevelled leather board: y in [bodyH - boardT, bodyH]
    const topBoard = new THREE.Mesh(boardGeom, coverMat);
    topBoard.name = `${book.id}-top-board`;
    topBoard.scale.set(w, boardT, d);
    topBoard.position.set(0, bodyH - boardT, 0);
    registerMesh(topBoard);

    // Recessed cream page block between boards, tucked away from fore-edge overhang
    const pageBlock = new THREE.Mesh(pageGeom, pageMat);
    pageBlock.name = `${book.id}-pages`;
    pageBlock.scale.set(w * 0.90, pageH, d * 0.90);
    pageBlock.position.set(w * 0.025, boardT, 0);
    registerMesh(pageBlock);

    // Rounded leather spine along -X edge: y in [0, bodyH]
    const spineWidth = bodyH * 0.72;
    const spineMesh = new THREE.Mesh(spineGeom, coverMat);
    spineMesh.name = `${book.id}-spine`;
    spineMesh.scale.set(spineWidth, bodyH, d * 0.99);
    spineMesh.position.set(-w * 0.5 + spineWidth * 0.16, 0, 0);
    registerMesh(spineMesh);

    // Embossed gilt spine bands (4 raised bands wrapping the rounded spine)
    const bandOffsets = [-0.34, -0.12, 0.12, 0.34];
    for (let bi = 0; bi < bandOffsets.length; bi++) {
      const band = new THREE.Mesh(bandGeom, giltMat);
      band.name = `${book.id}-spine-band-${bi}`;
      band.scale.set(spineWidth * 1.12, bodyH * 0.96, d * 0.036);
      band.position.set(-w * 0.5 + spineWidth * 0.14, bodyH * 0.02, bandOffsets[bi] * d);
      registerMesh(band, { cast: false, receive: true });
    }

    // Front (top) cover embossed gilt diamond emblem + subtle border frame
    const outerEmblemH = emblemHeadroom * 0.35;
    const innerEmblemH = emblemHeadroom * 0.63;
    const outerDiamond = new THREE.Mesh(diamondGeom, giltMat);
    outerDiamond.name = `${book.id}-emblem-outer`;
    outerDiamond.scale.set(w * 0.24, outerEmblemH, d * 0.32);
    outerDiamond.position.set(w * 0.04, bodyH, 0);
    registerMesh(outerDiamond, { cast: false, receive: true });

    const innerDiamond = new THREE.Mesh(diamondGeom, emblemMat);
    innerDiamond.name = `${book.id}-emblem-inner`;
    innerDiamond.scale.set(w * 0.13, innerEmblemH, d * 0.17);
    innerDiamond.position.set(w * 0.04, bodyH + outerEmblemH, 0);
    registerMesh(innerDiamond, { cast: false, receive: true });

    // Thin gilt cover border lines
    const frameW = w * 0.74;
    const frameD = d * 0.76;
    const barThick = Math.max(0.012, w * 0.016);
    const frameCenterX = w * 0.03;

    const topBar = new THREE.Mesh(trimBarGeom, giltMat);
    topBar.name = `${book.id}-trim-top`;
    topBar.scale.set(frameW, outerEmblemH, barThick);
    topBar.position.set(frameCenterX, bodyH, -frameD * 0.5);
    registerMesh(topBar, { cast: false, receive: true });

    const bottomBar = new THREE.Mesh(trimBarGeom, giltMat);
    bottomBar.name = `${book.id}-trim-bottom`;
    bottomBar.scale.set(frameW, outerEmblemH, barThick);
    bottomBar.position.set(frameCenterX, bodyH, frameD * 0.5);
    registerMesh(bottomBar, { cast: false, receive: true });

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
        giltMat.emissive.setHex(0xffe7a6);
        giltMat.emissiveIntensity = 0.85;
        emblemMat.emissive.setHex(0xfff4c9);
        emblemMat.emissiveIntensity = 1.0;
      } else if (isHovered) {
        coverMat.emissive.setHex(0x3a2e1d);
        coverMat.emissiveIntensity = 0.45;
        giltMat.emissive.setHex(0xffe3a1);
        giltMat.emissiveIntensity = 0.60;
        emblemMat.emissive.setHex(0xfff0be);
        emblemMat.emissiveIntensity = 0.75;
      } else {
        coverMat.emissive.setHex(0x000000);
        coverMat.emissiveIntensity = 0;
        giltMat.emissive.setHex(0x000000);
        giltMat.emissiveIntensity = 0;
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
