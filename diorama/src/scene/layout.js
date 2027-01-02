/**
 * Pure deterministic layout math for the Grimoire Meadow 3D diorama.
 * Zero DOM, WebGL, or Three.js renderer imports so Node tests run directly.
 */

export const SLAB = Object.freeze({
  width: 8.0,
  depth: 8.0,
  height: 0.55,
});

export const RUIN_SITE = Object.freeze([0.10, 0.63]);
export const TREE_SITE = Object.freeze([0.85, 0.86]);
export const SAPLING_SITE = Object.freeze([0.15, 0.91]);
export const SAPLING_COMMIT_THRESHOLD = 4500;

export const OAK_GROWTH_TIERS = Object.freeze([
  Object.freeze({ index: 0, name: 'Sapling', minCommits: 0, scale: 0.78, hasVine: false, hasBlossoms: false, hasCrownFireflies: false }),
  Object.freeze({ index: 1, name: 'Young Oak', minCommits: 15, scale: 0.90, hasVine: false, hasBlossoms: false, hasCrownFireflies: false }),
  Object.freeze({ index: 2, name: 'Full Meadow Oak', minCommits: 50, scale: 1.00, hasVine: false, hasBlossoms: false, hasCrownFireflies: false }),
  Object.freeze({ index: 3, name: 'Lush Ancient Oak', minCommits: 150, scale: 1.07, hasVine: true, hasBlossoms: false, hasCrownFireflies: false }),
  Object.freeze({ index: 4, name: 'Blossoming Elder Oak', minCommits: 400, scale: 1.12, hasVine: true, hasBlossoms: true, hasCrownFireflies: false }),
  Object.freeze({ index: 5, name: 'Heart of the Meadow', minCommits: 900, scale: 1.15, hasVine: true, hasBlossoms: true, hasCrownFireflies: true }),
]);

export function isProfileRepo(repo, username = 'Rinlean') {
  if (!repo || typeof repo !== 'object') return false;
  const uname = String(username || '').trim().toLowerCase();
  if (!uname) return false;
  const fullName = String(repo.full_name || '').trim().toLowerCase();
  const name = String(repo.name || '').trim().toLowerCase();
  return fullName === `${uname}/${uname}` || name === uname;
}

export function computeOakGrowth(profileRepo) {
  const commits = Math.max(0, Math.trunc(Number(profileRepo?.commits) || 0));
  const botCommits = Math.max(0, Math.trunc(Number(profileRepo?.bot_commits) || 0));
  const totalCommits = commits + botCommits;

  let tier = OAK_GROWTH_TIERS[0];
  for (let i = OAK_GROWTH_TIERS.length - 1; i >= 0; i--) {
    if (totalCommits >= OAK_GROWTH_TIERS[i].minCommits) {
      tier = OAK_GROWTH_TIERS[i];
      break;
    }
  }
  const nextTier = OAK_GROWTH_TIERS[tier.index + 1] ?? null;

  return {
    commits,
    botCommits,
    totalCommits,
    tierIndex: tier.index,
    tierName: tier.name,
    scale: tier.scale,
    hasVine: tier.hasVine,
    hasBlossoms: tier.hasBlossoms,
    hasCrownFireflies: tier.hasCrownFireflies,
    nextTierName: nextTier ? nextTier.name : null,
    nextTierCommits: nextTier ? nextTier.minCommits : null,
    repo: profileRepo || null,
  };
}

export const SHELF_SITE = Object.freeze({
  u: 0.54,
  v: 0.51,
  yaw: 0.56, // ~32 deg: faces hero camera (azimuth 38 deg) & stepping-stone trail entrance
  width: 1.90,
  innerWidth: 1.46,
  depth: 0.46,
  height: 1.44, // 9 exact ruin.glb 0.16 courses: above lanterns/staff (0.88-0.93), below ruin (1.92) & oak (2.47)
  shelves: Object.freeze([
    Object.freeze({ index: 0, y: 0.16, minX: -0.675, maxX: 0.675 }), // bottom full shelf (clears pier corbels)
    Object.freeze({ index: 1, y: 0.60, minX: -0.675, maxX: 0.675 }), // middle eye-level full shelf (clears pier corbels)
    Object.freeze({ index: 2, y: 1.04, minX: -0.675, maxX: 0.24 }), // top broken shelf (intact left/center)
  ]),
});

// Overflow floor stack sites beside the shelf (1:1 same book scale as shelf books)
export const GRIMOIRE_SITES = Object.freeze([
  Object.freeze([0.76, 0.45, 1.0, 14, 0]),
  Object.freeze([0.33, 0.50, 1.0, 14, 3]),
  Object.freeze([0.72, 0.28, 1.0, 12, 1]),
  Object.freeze([0.30, 0.72, 1.0, 12, 4]),
  Object.freeze([0.54, 0.76, 1.0, 12, 2]),
  Object.freeze([0.82, 0.58, 1.0, 12, 5]),
]);

export const LANTERN_SITES = Object.freeze([
  Object.freeze([0.41, 0.36, 20]),
  Object.freeze([0.35, 0.11, 50]),
  Object.freeze([0.11, 0.13, 95]),
  Object.freeze([0.27, 0.53, 145]),
  Object.freeze([0.54, 0.21, 210]),
  Object.freeze([0.76, 0.72, 290]),
]);

export const RIM_SHRUB_SITES = Object.freeze([
  Object.freeze([0.05, 0.74, 0.82, 200]),
  Object.freeze([0.93, 0.76, 0.95, 700]),
  Object.freeze([0.36, 0.94, 0.88, 1600]),
  Object.freeze([0.68, 0.94, 0.92, 3000]),
  Object.freeze([0.04, 0.30, 0.76, 5500]),
  Object.freeze([0.95, 0.60, 0.82, 8500]),
]);

// Main stepping-stone trail curves gracefully from front-left directly to the library shelf front step
export const TRAIL = Object.freeze([
  Object.freeze([0.24, 0.0]),
  Object.freeze([0.18, 0.25]),
  Object.freeze([0.46, 0.22]),
  Object.freeze([0.585, 0.445]),
]);

// Gentle curved branch trail forking seamlessly off main TRAIL (t~0.33) to the ruined archway entrance
export const RUIN_TRAIL = Object.freeze([
  Object.freeze([0.275, 0.176]),
  Object.freeze([0.295, 0.315]),
  Object.freeze([0.205, 0.455]),
  Object.freeze([0.145, 0.565]),
]);

export const MAIN_SLOTS = 16;
export const BRANCH_SLOTS = 9;
export const MAX_BUTTERFLIES = 60;
export const MAX_FIREFLIES = 48;

export const FLOWER_DRIFTS = Object.freeze([
  Object.freeze([0.85, 0.84, 0.09, 0.09, 0.00]), // Blue moon-flower ring around Frieren's staff & oak tree
  Object.freeze([0.52, 0.62, 0.15, 0.12, 0.18]),
  Object.freeze([0.90, 0.42, 0.09, 0.13, 0.34]),
  Object.freeze([0.25, 0.79, 0.14, 0.10, 0.52]),
  Object.freeze([0.41, 0.45, 0.15, 0.13, 0.78]),
  Object.freeze([0.72, 0.86, 0.15, 0.10, 0.98]),
  Object.freeze([0.14, 0.42, 0.13, 0.15, 1.20]),
  Object.freeze([0.46, 0.14, 0.17, 0.10, 1.42]),
  Object.freeze([0.11, 0.14, 0.12, 0.11, 1.65]),
  Object.freeze([0.85, 0.14, 0.13, 0.11, 1.82]),
  Object.freeze([0.94, 0.72, 0.08, 0.14, 1.98]),
]);

export const BUTTERFLY_SITES = Object.freeze([
  Object.freeze([0.33, 0.30, 16, 0.54, -16, false]),
  Object.freeze([0.93, 0.44, 17, 0.52, 13, false]),
  Object.freeze([0.24, 0.82, 17, 0.48, -12, true]),
  Object.freeze([0.09, 0.44, 17, 0.52, 15, false]),
  Object.freeze([0.35, 0.28, 16, 0.50, -18, true]),
  Object.freeze([0.18, 0.55, 18, 0.50, 11, false]),
  Object.freeze([0.11, 0.86, 20, 0.46, -14, false]),
  Object.freeze([0.51, 0.16, 15, 0.54, -10, false]),
  Object.freeze([0.15, 0.18, 16, 0.52, -19, true]),
  Object.freeze([0.31, 0.12, 15, 0.52, 14, false]),
  Object.freeze([0.88, 0.19, 16, 0.54, -11, false]),
  Object.freeze([0.06, 0.24, 16, 0.50, 16, true]),
]);

const BOOK_SHIFTS = [0, 3, -1, 5, 2, -3, 4, 0, 2, -2, 3, 1, -2, 2];

/**
 * Maps normalized slab coordinates (u, v) in [0, 1]^2 to diorama world (x, y, z).
 * (0, 0) -> front-left (-4.0, y, +4.0); (1, 1) -> back-right (+4.0, y, -4.0).
 */
export function uvToWorld(u, v, y = 0) {
  return {
    x: (u - 0.5) * SLAB.width,
    y,
    z: (0.5 - v) * SLAB.depth,
  };
}

function worldToUv(x, z) {
  return {
    u: x / SLAB.width + 0.5,
    v: 0.5 - z / SLAB.depth,
  };
}

function createMulberry32(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6D2B79F5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function nextGaussian(rng) {
  const u1 = Math.max(1e-12, rng());
  const u2 = rng();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

function bezierPoints(curve, steps) {
  const [[a, b], [c, d], [e, f], [g, h]] = curve;
  const points = [];
  for (let step = 0; step <= steps; step++) {
    const t = step / steps;
    const s = 1 - t;
    const u = s * s * s * a + 3 * s * s * t * c + 3 * s * t * t * e + t * t * t * g;
    const v = s * s * s * b + 3 * s * s * t * d + 3 * s * t * t * f + t * t * t * h;
    const world = uvToWorld(u, v, 0);
    points.push({ u, v, x: world.x, y: 0, z: world.z });
  }
  return points;
}

function computeBookSizeFactor(repo, maxCommits) {
  if (!repo || typeof repo !== 'object') return 0.35;
  const commits = Math.max(0, Number(repo.commits) || 0);
  const absT = Math.min(1, Math.log1p(commits) / Math.log1p(250));
  const relT = maxCommits > 0 ? Math.log1p(commits) / Math.log1p(maxCommits) : 0.35;
  return Math.max(0, Math.min(1, 0.45 * absT + 0.55 * relT));
}

function computeBookDimensions(sizeT, thicknessScale = 1.0) {
  // Unified 1:1 physical book dimensions proportioned against Frieren's staff (0.93),
  // lampposts (0.88), ruined chapel (1.92), and ancient oak (2.47):
  // - length: upright height on shelf / long spine width when lying flat (0.22..0.33)
  // - depth: front-to-back page depth (0.19..0.265)
  // - thickness: superlinear curve so low-commit repos read as slim field notebooks
  //   while high-commit repos stand out as thick hero grimoires (0.032..0.124).
  const clamped = Math.max(0, Math.min(1, sizeT));
  const thicknessT = Math.pow(clamped, 1.75);
  return {
    length: 0.22 + 0.11 * clamped,
    depth: 0.19 + 0.075 * clamped,
    thickness: (0.032 + 0.092 * thicknessT) * thicknessScale,
  };
}

function buildGrimoireStacksAndBooks(repoCount, repoList) {
  const maxCapacity = 76;
  const totalBooks = Math.min(Math.max(0, repoCount), maxCapacity);
  if (totalBooks <= 0) {
    return { stacks: [], books: [], shelf: null };
  }

  let maxCommits = 0;
  for (let i = 0; i < Math.min(totalBooks, repoList.length); i++) {
    const c = Math.max(0, Number(repoList[i]?.commits) || 0);
    if (c > maxCommits) maxCommits = c;
  }

  // Sort by commits descending so major tomes take prime eye-level shelf spots
  const items = [];
  for (let i = 0; i < totalBooks; i++) {
    const repo = i < repoList.length ? repoList[i] : null;
    const commits = repo ? Math.max(0, Number(repo.commits) || 0) : -1;
    items.push({
      originalIndex: i,
      repo,
      commits,
      sizeT: computeBookSizeFactor(repo, maxCommits),
    });
  }
  items.sort((a, b) => (b.commits - a.commits) || (a.originalIndex - b.originalIndex));

  const shelfCenter = uvToWorld(SHELF_SITE.u, SHELF_SITE.v, 0);
  const cosY = Math.cos(SHELF_SITE.yaw);
  const sinY = Math.sin(SHELF_SITE.yaw);

  // Shelf world-space AABB footprint in (u, v) for flower/tuft/butterfly clearance
  const halfSpanX = (Math.abs(cosY) * (SHELF_SITE.width * 0.56) + Math.abs(sinY) * (SHELF_SITE.depth * 0.68)) / SLAB.width + 0.025;
  const halfSpanZ = (Math.abs(sinY) * (SHELF_SITE.width * 0.56) + Math.abs(cosY) * (SHELF_SITE.depth * 0.68)) / SLAB.depth + 0.025;
  const shelfFootprint = {
    uMin: SHELF_SITE.u - halfSpanX,
    uMax: SHELF_SITE.u + halfSpanX,
    vMin: SHELF_SITE.v - halfSpanZ,
    vMax: SHELF_SITE.v + halfSpanZ,
  };

  // Place books onto the 3 shelves (middle eye-level shelf first, then bottom, then broken top shelf)
  const thicknessScale = totalBooks > 24 ? Math.max(0.76, 1 - (totalBooks - 24) * 0.013) : 1.0;
  const gap = totalBooks > 22 ? 0.012 : 0.016;
  const shelfOrder = [SHELF_SITE.shelves[1], SHELF_SITE.shelves[0], SHELF_SITE.shelves[2]];

  const shelfRows = new Map(SHELF_SITE.shelves.map((s) => [s.index, []]));
  const overflowItems = [];
  const targetPerRow = totalBooks <= 14 ? Math.ceil(totalBooks / 2) : Infinity;

  let rowCursor = 0;
  const rowUsedX = new Map(SHELF_SITE.shelves.map((s) => [s.index, 0]));

  for (const item of items) {
    const dims = computeBookDimensions(item.sizeT, thicknessScale);
    let placed = false;

    for (let pass = 0; pass < shelfOrder.length; pass++) {
      const shelfDef = shelfOrder[(rowCursor + pass) % shelfOrder.length];
      const row = shelfRows.get(shelfDef.index);
      const span = shelfDef.maxX - shelfDef.minX;
      const used = rowUsedX.get(shelfDef.index);
      const nextUsed = used + (row.length > 0 ? gap : 0) + dims.thickness;

      if (nextUsed <= span && (row.length < targetPerRow || pass === shelfOrder.length - 1)) {
        row.push({ item, dims });
        rowUsedX.set(shelfDef.index, nextUsed);
        if (totalBooks <= 14) {
          rowCursor = (rowCursor + 1) % 2;
        }
        placed = true;
        break;
      }
    }

    if (!placed) {
      overflowItems.push(item);
    }
  }

  const stacks = [];
  const books = [];
  let globalBookIndex = 0;

  // Build upright shelf books (stackIndex = 0 represents the library shelf)
  let shelfBookCount = 0;
  const rowEndX = {};
  for (const shelfDef of SHELF_SITE.shelves) {
    const row = shelfRows.get(shelfDef.index);
    if (!row || row.length === 0) {
      rowEndX[shelfDef.index] = null;
      continue;
    }

    const totalRowW = rowUsedX.get(shelfDef.index);
    const span = shelfDef.maxX - shelfDef.minX;
    const freeSpace = Math.max(0, span - totalRowW);
    const startOffset = shelfDef.index === 2
      ? Math.min(0.03, freeSpace * 0.35)
      : Math.min(0.11, freeSpace * 0.14);
    let cursorX = shelfDef.minX + startOffset;

    // When a shelf has breathing room, split into 2 casual lived-in clusters with a small gap
    const remainingAfterStart = Math.max(0, freeSpace - startOffset);
    const splitAfter = row.length >= 4 && remainingAfterStart > 0.24 ? Math.floor(row.length * 0.55) : -1;
    const clusterGap = splitAfter >= 0 ? Math.min(0.15, remainingAfterStart * 0.25) : 0;

    for (let i = 0; i < row.length; i++) {
      const { item, dims } = row[i];
      // Lived-in front-to-back depth stagger clamped strictly between back wall (-0.10) and front lip (+0.205)
      const minLocalZ = dims.depth * 0.5 - 0.084;
      const maxLocalZ = 0.205 - dims.depth * 0.5;
      const staggerZ = 0.036 + (((i * 23 + shelfDef.index * 13) % 7) - 3) * 0.007 + (dims.depth - 0.22) * 0.32;
      const localZ = Math.max(minLocalZ, Math.min(maxLocalZ, staggerZ));
      const bookYawJitter = (((i * 19 + shelfDef.index * 7) % 5) - 2) * 0.010;

      // Casual leaning end-book leans gently LEFT (+Z rotation) against its vertical left neighbor
      // so gravity holds it up naturally; base shifts right by h*sin(lean) so top-left rests beside
      // the neighbor with zero clipping, and Y lifts by (w/2)*sin(lean) so the foot rests on the plank.
      const isClusterEnd = i === splitAfter && clusterGap > 0.08 && i > 0;
      const isLooseEnd = i === row.length - 1 && i > 0 && i !== splitAfter + 1;
      const desiredLean = isLooseEnd ? 0.13 : (isClusterEnd ? 0.095 : 0);
      const leanSin = Math.sin(desiredLean);
      const leanCos = Math.cos(desiredLean);
      const leanShift = dims.length * leanSin;
      const rightClearance = isClusterEnd
        ? clusterGap
        : (isLooseEnd ? shelfDef.maxX - (cursorX + dims.thickness) : 0);
      const canLean = desiredLean > 0 && rightClearance >= leanShift + 0.02;
      const leanZ = canLean ? desiredLean : 0;
      const localX = canLean
        ? cursorX - gap + 0.004 + dims.thickness * 0.5 * leanCos + leanShift
        : cursorX + dims.thickness * 0.5;
      const localY = shelfDef.y + (canLean ? dims.thickness * 0.5 * leanSin : 0);

      const worldX = shelfCenter.x + localX * cosY + localZ * sinY;
      const worldZ = shelfCenter.z - localX * sinY + localZ * cosY;
      const { u, v } = worldToUv(worldX, worldZ);

      const repo = item.repo;
      const colorIndex = (globalBookIndex + shelfDef.index * 2) % 6;
      const id = repo?.name ? `book-${globalBookIndex}-${repo.name}` : `book-${globalBookIndex}`;

      books.push({
        id,
        placement: 'shelf',
        shelfIndex: shelfDef.index,
        stackIndex: 0,
        slotIndex: shelfBookCount,
        isTopOfStack: false,
        u,
        v,
        x: worldX,
        y: localY,
        z: worldZ,
        yaw: SHELF_SITE.yaw + bookYawJitter,
        leanZ,
        scale: 1,
        sizeT: item.sizeT,
        colorIndex,
        bookWidth: dims.thickness,
        bookHeight: dims.length,
        bookDepth: dims.depth,
        repo,
      });

      cursorX += dims.thickness + gap + (i === splitAfter ? clusterGap : 0);
      shelfBookCount += 1;
      globalBookIndex += 1;
    }
    rowEndX[shelfDef.index] = cursorX - gap;
  }

  const shelf = {
    u: SHELF_SITE.u,
    v: SHELF_SITE.v,
    x: shelfCenter.x,
    z: shelfCenter.z,
    yaw: SHELF_SITE.yaw,
    width: SHELF_SITE.width,
    innerWidth: SHELF_SITE.innerWidth,
    depth: SHELF_SITE.depth,
    height: SHELF_SITE.height,
    shelves: SHELF_SITE.shelves,
    count: shelfBookCount,
    fillRatio: Math.min(1, totalBooks / 36),
    rowEndX,
    footprint: shelfFootprint,
  };

  stacks.push({
    kind: 'shelf',
    stackIndex: 0,
    u: SHELF_SITE.u,
    v: SHELF_SITE.v,
    x: shelfCenter.x,
    z: shelfCenter.z,
    scale: 1,
    capacity: 38,
    count: shelfBookCount,
    offset: 0,
    bookWidth: SHELF_SITE.width,
    bookHeight: SHELF_SITE.height,
    bookDepth: SHELF_SITE.depth,
    totalHeight: SHELF_SITE.height,
    footprint: shelfFootprint,
  });

  // Overflow floor stacks beside the shelf using the EXACT SAME 1:1 book dimensions!
  if (overflowItems.length > 0) {
    const activeFloorStacks = Math.min(
      GRIMOIRE_SITES.length,
      Math.max(1, Math.ceil(overflowItems.length / 7))
    );
    const buckets = Array.from({ length: activeFloorStacks }, () => []);
    let cursor = 0;
    for (const item of overflowItems) {
      let placed = false;
      for (let tries = 0; tries < activeFloorStacks; tries++) {
        const idx = (cursor + tries) % activeFloorStacks;
        if (buckets[idx].length < GRIMOIRE_SITES[idx][3]) {
          buckets[idx].push(item);
          cursor = (idx + 1) % activeFloorStacks;
          placed = true;
          break;
        }
      }
      if (!placed) break;
    }

    for (let fi = 0; fi < activeFloorStacks; fi++) {
      const bucket = buckets[fi];
      if (!bucket || bucket.length === 0) continue;

      const [su, sv, scale, capacity, offset] = GRIMOIRE_SITES[fi];
      const stackIndex = fi + 1;
      const count = bucket.length;
      const stackCenter = uvToWorld(su, sv, 0);

      let maxBookWidth = 0;
      let maxBookDepth = 0;
      let totalStackHeight = 0;

      for (let slotIndex = 0; slotIndex < count; slotIndex++) {
        const item = bucket[slotIndex];
        const dims = computeBookDimensions(item.sizeT, thicknessScale);
        // Flat book uses the exact same physical dimensions rotated onto its side!
        const bookWidth = dims.length;
        const bookHeight = dims.thickness;
        const bookDepth = dims.depth;

        if (bookWidth > maxBookWidth) maxBookWidth = bookWidth;
        if (bookDepth > maxBookDepth) maxBookDepth = bookDepth;

        const shiftVal = BOOK_SHIFTS[(slotIndex + offset) % BOOK_SHIFTS.length];
        const dx = shiftVal * 0.008;
        const dz = (((slotIndex * 19 + offset * 7) % 5) - 2) * 0.008;
        const x = stackCenter.x + dx;
        const z = stackCenter.z + dz;
        const y = totalStackHeight;
        totalStackHeight += bookHeight;

        const { u, v } = worldToUv(x, z);
        const yaw = SHELF_SITE.yaw * 0.5 + (((slotIndex * 37 + offset * 17) % 13) - 6) * 0.035;
        const colorIndex = (slotIndex + offset) % 6;
        const repo = item.repo;
        const id = repo?.name ? `book-${globalBookIndex}-${repo.name}` : `book-${globalBookIndex}`;

        books.push({
          id,
          placement: 'stack',
          stackIndex,
          slotIndex,
          isTopOfStack: slotIndex === count - 1,
          u,
          v,
          x,
          y,
          z,
          yaw,
          leanZ: 0,
          scale,
          sizeT: item.sizeT,
          colorIndex,
          bookWidth,
          bookHeight,
          bookDepth,
          repo,
        });

        globalBookIndex += 1;
      }

      const halfU = (maxBookWidth * 0.65) / SLAB.width + 0.022;
      const halfV = (maxBookDepth * 0.65) / SLAB.depth + 0.020;
      stacks.push({
        kind: 'stack',
        stackIndex,
        u: su,
        v: sv,
        x: stackCenter.x,
        z: stackCenter.z,
        scale,
        capacity,
        count,
        offset,
        bookWidth: maxBookWidth,
        bookHeight: totalStackHeight / count,
        bookDepth: maxBookDepth,
        totalHeight: totalStackHeight,
        footprint: {
          uMin: su - halfU,
          uMax: su + halfU,
          vMin: sv - halfV,
          vMax: sv + halfV,
        },
      });
    }
  }

  return { stacks, books, shelf };
}

function buildPathStones(trail, count, totalSlots, reverse, branch) {
  if (count <= 0 || trail.length < 2) return [];

  const lengths = [0];
  for (let i = 1; i < trail.length; i++) {
    const dx = trail[i].x - trail[i - 1].x;
    const dz = trail[i].z - trail[i - 1].z;
    lengths.push(lengths[lengths.length - 1] + Math.hypot(dx, dz));
  }
  const totalLength = lengths[lengths.length - 1];
  const startPad = reverse ? 0.24 : 0.38;
  const endPad = reverse ? 0.24 : 0.20;
  const usable = Math.max(0.30, totalLength - startPad - endPad);
  const step = usable / Math.max(1, totalSlots - 1);

  const stones = [];
  for (let slot = 0; slot < count; slot++) {
    // Subtle deterministic stride variation so stones feel hand-laid rather than machine-spaced
    const strideJitter = ((((slot * 17 + (reverse ? 3 : 11)) % 5) - 2) * 0.016);
    let dist = reverse
      ? totalLength - startPad - slot * step + strideJitter
      : startPad + slot * step + strideJitter;
    dist = Math.max(0.08, Math.min(totalLength - 0.08, dist));

    let segIndex = lengths.findIndex((len) => len >= dist);
    if (segIndex <= 0) segIndex = 1;
    if (segIndex >= lengths.length) segIndex = lengths.length - 1;

    const a = trail[segIndex - 1];
    const b = trail[segIndex];
    const span = Math.max(1e-6, lengths[segIndex] - lengths[segIndex - 1]);
    const t = (dist - lengths[segIndex - 1]) / span;

    const segDx = b.x - a.x;
    const segDz = b.z - a.z;
    const segLen = Math.max(1e-6, Math.hypot(segDx, segDz));
    const nx = -segDz / segLen;
    const nz = segDx / segLen;
    const tangentYaw = Math.atan2(segDx, segDz);
    const side = slot % 2 ? 1 : -1;
    const lateral = side * (0.042 + ((slot * 13) % 3) * 0.014);

    const x = a.x + segDx * t + nx * lateral;
    const z = a.z + segDz * t + nz * lateral;
    const { u, v } = worldToUv(x, z);
    const radius = (reverse ? 0.128 : 0.112) + ((((slot * 7) % 5) - 2) * 0.011);
    const aspect = 0.76 + (((slot * 11 + (reverse ? 0 : 2)) % 4) * 0.085);
    const height = 0.028 + (slot % 3) * 0.005;
    const progress = dist / Math.max(1e-6, totalLength);
    // Ruin branch stones shift subtly cooler/weathered toward the ruin archway flagstones
    const toneIndex = branch === 'ruin'
      ? (progress > 0.55 ? 2 : (slot % 2 === 0 ? 1 : 2))
      : ((slot * 3) % 5 === 0 ? 1 : 0);

    stones.push({
      branch,
      slot,
      u,
      v,
      x,
      y: 0.014,
      z,
      radius,
      aspect,
      height,
      shapeIndex: (slot * 5 + (reverse ? 1 : 2)) % 3,
      toneIndex,
      yaw: tangentYaw + ((((slot * 29) % 7) - 3) * 0.14),
    });
  }
  return stones;
}

function insideStackFootprint(u, v, stacks) {
  for (const stack of stacks) {
    const fp = stack.footprint;
    if (u >= fp.uMin && u <= fp.uMax && v >= fp.vMin && v <= fp.vMax) {
      return true;
    }
  }
  return false;
}

function isOccupied(u, v, worldPos, stacks, activeTrails, lanterns, shrubs, showSapling, oakScale = 1.0) {
  if (insideStackFootprint(u, v, stacks)) return true;

  const ruinW = uvToWorld(RUIN_SITE[0], RUIN_SITE[1], 0);
  const rdx = worldPos.x - ruinW.x;
  const rdz = worldPos.z - ruinW.z;
  // Rotate into ruin-compound local frame (yaw = +22 deg) so the L-shaped cottage footprint stays clear
  const cosR = Math.cos(-22 * (Math.PI / 180));
  const sinR = Math.sin(-22 * (Math.PI / 180));
  const localRx = rdx * cosR - rdz * sinR;
  const localRz = rdx * sinR + rdz * cosR;
  if (localRx > -0.72 && localRx < 1.12 && localRz > -1.52 && localRz < 0.88) {
    return true;
  }

  const treeW = uvToWorld(TREE_SITE[0], TREE_SITE[1], 0);
  if (Math.hypot(worldPos.x - treeW.x, worldPos.z - treeW.z) < 0.34 * oakScale) {
    return true;
  }

  if (showSapling) {
    const saplingW = uvToWorld(SAPLING_SITE[0], SAPLING_SITE[1], 0);
    if (Math.hypot(worldPos.x - saplingW.x, worldPos.z - saplingW.z) < 0.38) {
      return true;
    }
  }

  for (const lantern of lanterns) {
    if (Math.hypot(worldPos.x - lantern.x, worldPos.z - lantern.z) < 0.24) {
      return true;
    }
  }

  for (const shrub of shrubs) {
    if (Math.hypot(worldPos.x - shrub.x, worldPos.z - shrub.z) < 0.24) {
      return true;
    }
  }

  for (const trail of activeTrails) {
    for (const pt of trail) {
      if (Math.hypot(worldPos.x - pt.x, worldPos.z - pt.z) < 0.26) {
        return true;
      }
    }
  }

  return false;
}

function buildFlowers(commits, stacks, activeTrails, lanterns, shrubs, showSapling, oakScale = 1.0) {
  const blooms = commits > 0 ? Math.min(commits, Math.round(14.5 * Math.pow(commits, 0.41))) : 0;
  if (blooms <= 0) return [];

  const rng = createMulberry32(72);
  const candidates = [];

  for (const [cu, cv, su, sv, delay] of FLOWER_DRIFTS) {
    for (let i = 0; i < 380; i++) {
      const du = nextGaussian(rng);
      const dv = nextGaussian(rng);
      const size = rng();
      const variantRand = rng();
      const u = cu + du * su;
      const v = cv + dv * sv;
      if (u <= 0.02 || u >= 0.98 || v <= 0.02 || v >= 0.98) continue;
      const worldPos = uvToWorld(u, v, 0);
      if (!isOccupied(u, v, worldPos, stacks, activeTrails, lanterns, shrubs, showSapling, oakScale)) {
        candidates.push({
          score: Math.hypot(du, dv) + delay,
          u,
          v,
          x: worldPos.x,
          z: worldPos.z,
          size,
          variantRand,
        });
      }
    }
  }

  for (let i = 0; i < 1800; i++) {
    const u = 0.02 + 0.96 * rng();
    const v = 0.02 + 0.96 * rng();
    const size = rng();
    const variantRand = rng();
    const worldPos = uvToWorld(u, v, 0);
    if (!isOccupied(u, v, worldPos, stacks, activeTrails, lanterns, shrubs, showSapling, oakScale)) {
      candidates.push({
        score: 2.0 + rng() * 1.5,
        u,
        v,
        x: worldPos.x,
        z: worldPos.z,
        size,
        variantRand,
      });
    }
  }

  candidates.sort((a, b) => a.score - b.score);

  const placed = [];
  for (const c of candidates) {
    if (placed.length >= blooms) break;
    const idx = placed.length;
    const minDist = idx < 360 ? 0.14 : 0.125;
    let tooClose = false;
    for (const p of placed) {
      if (Math.hypot(c.x - p.x, c.z - p.z) <= minDist) {
        tooClose = true;
        break;
      }
    }
    if (tooClose) continue;

    let scale = 0.56 + 0.34 * c.size;
    const clusterChance = idx < 110 ? 0.08 : (idx < 280 ? 0.22 : 0.32);
    let variant;
    if (c.variantRand < clusterChance) {
      variant = 'cluster';
      scale *= 0.92;
    } else if (c.variantRand < clusterChance + 0.22) {
      variant = 'pale';
    } else if (c.variantRand < clusterChance + 0.38) {
      variant = 'deep';
    } else {
      variant = 'classic';
    }

    placed.push({
      id: `flower-${idx}`,
      u: c.u,
      v: c.v,
      x: c.x,
      y: 0,
      z: c.z,
      scale,
      yaw: (c.size * 37.7) % (Math.PI * 2),
      variant,
    });
  }

  return placed;
}

function buildTufts(commits, stacks, activeTrails, lanterns, shrubs, showSapling, oakScale = 1.0) {
  const count = commits > 0 ? Math.min(160, 18 + Math.round(11 * Math.log1p(commits / 25))) : 14;
  const rng = createMulberry32(314);
  const placed = [];

  for (let attempt = 0; attempt < 950 && placed.length < count; attempt++) {
    const u = 0.025 + 0.95 * rng();
    const v = 0.025 + 0.95 * rng();
    const scale = 0.65 + 0.45 * rng();
    const yaw = rng() * Math.PI * 2;
    const worldPos = uvToWorld(u, v, 0);
    if (isOccupied(u, v, worldPos, stacks, activeTrails, lanterns, shrubs, showSapling, oakScale)) {
      continue;
    }
    let tooClose = false;
    for (const p of placed) {
      if (Math.hypot(worldPos.x - p.x, worldPos.z - p.z) <= 0.30) {
        tooClose = true;
        break;
      }
    }
    if (tooClose) continue;

    placed.push({
      id: `tuft-${placed.length}`,
      u,
      v,
      x: worldPos.x,
      y: 0,
      z: worldPos.z,
      scale,
      yaw,
    });
  }

  return placed;
}

const BUTTERFLY_POOL_SIZE = 160;

function buildButterflies(stars, stacks, flowers) {
  if (stars <= 0) return { butterflies: [], butterflyPool: [] };

  const placed = [];
  const hasRoom = (u, v, x, z, minSpacing) => {
    if (u <= 0.03 || u >= 0.97 || v <= 0.03 || v >= 0.97) return false;
    if (insideStackFootprint(u, v, stacks)) return false;
    for (const other of placed) {
      if (Math.hypot(x - other.x, z - other.z) < minSpacing) return false;
    }
    return true;
  };

  for (const [u, v, lift, scale, angleDeg, pale] of BUTTERFLY_SITES) {
    if (placed.length >= BUTTERFLY_POOL_SIZE) break;
    const worldPos = uvToWorld(u, v, 0.22 + (lift - 15) * 0.025);
    if (!hasRoom(u, v, worldPos.x, worldPos.z, 0.42)) continue;
    placed.push({
      id: `butterfly-${placed.length}`,
      u,
      v,
      x: worldPos.x,
      y: worldPos.y,
      z: worldPos.z,
      scale,
      yaw: (angleDeg * Math.PI) / 180,
      pale,
      phase: placed.length * 0.85,
    });
  }

  const rng = createMulberry32(613);

  const shuffledFlowers = flowers.slice();
  for (let i = shuffledFlowers.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [shuffledFlowers[i], shuffledFlowers[j]] = [shuffledFlowers[j], shuffledFlowers[i]];
  }

  if (shuffledFlowers.length > 0 && placed.length < MAX_BUTTERFLIES) {
    for (const f of shuffledFlowers) {
      if (placed.length >= MAX_BUTTERFLIES) break;
      const u = f.u + (rng() * 2 - 1) * 0.018;
      const v = f.v + (rng() * 2 - 1) * 0.018;
      const y = 0.20 + rng() * 0.28;
      const worldPos = uvToWorld(u, v, y);
      if (!hasRoom(u, v, worldPos.x, worldPos.z, 0.40)) continue;
      placed.push({
        id: `butterfly-${placed.length}`,
        u,
        v,
        x: worldPos.x,
        y: worldPos.y,
        z: worldPos.z,
        scale: 0.42 + 0.14 * rng(),
        yaw: ((rng() * 44 - 22) * Math.PI) / 180,
        pale: rng() < 0.38,
        phase: rng() * Math.PI * 2,
      });
    }
  }

  for (let attempt = 0; attempt < 900 && placed.length < MAX_BUTTERFLIES; attempt++) {
    const [cu, cv, su, sv] = FLOWER_DRIFTS[Math.floor(rng() * FLOWER_DRIFTS.length)];
    const u = cu + nextGaussian(rng) * su;
    const v = cv + nextGaussian(rng) * sv;
    const y = 0.22 + rng() * 0.30;
    const worldPos = uvToWorld(u, v, y);
    if (!hasRoom(u, v, worldPos.x, worldPos.z, 0.42)) continue;
    placed.push({
      id: `butterfly-${placed.length}`,
      u,
      v,
      x: worldPos.x,
      y: worldPos.y,
      z: worldPos.z,
      scale: 0.42 + 0.14 * rng(),
      yaw: ((rng() * 44 - 22) * Math.PI) / 180,
      pale: rng() < 0.38,
      phase: rng() * Math.PI * 2,
    });
  }

  // Build reserve clear candidates across the flower beds and meadow for perspective clearance
  if (shuffledFlowers.length > 0 && placed.length < BUTTERFLY_POOL_SIZE) {
    for (const f of shuffledFlowers) {
      if (placed.length >= BUTTERFLY_POOL_SIZE) break;
      const u = f.u + (rng() * 2 - 1) * 0.018;
      const v = f.v + (rng() * 2 - 1) * 0.018;
      const y = 0.20 + rng() * 0.28;
      const worldPos = uvToWorld(u, v, y);
      if (!hasRoom(u, v, worldPos.x, worldPos.z, 0.26)) continue;
      placed.push({
        id: `butterfly-${placed.length}`,
        u,
        v,
        x: worldPos.x,
        y: worldPos.y,
        z: worldPos.z,
        scale: 0.42 + 0.14 * rng(),
        yaw: ((rng() * 44 - 22) * Math.PI) / 180,
        pale: rng() < 0.38,
        phase: rng() * Math.PI * 2,
      });
    }
  }

  for (let attempt = 0; attempt < 1600 && placed.length < BUTTERFLY_POOL_SIZE; attempt++) {
    const [cu, cv, su, sv] = FLOWER_DRIFTS[Math.floor(rng() * FLOWER_DRIFTS.length)];
    const u = cu + nextGaussian(rng) * su;
    const v = cv + nextGaussian(rng) * sv;
    const y = 0.22 + rng() * 0.30;
    const worldPos = uvToWorld(u, v, y);
    if (!hasRoom(u, v, worldPos.x, worldPos.z, 0.26)) continue;
    placed.push({
      id: `butterfly-${placed.length}`,
      u,
      v,
      x: worldPos.x,
      y: worldPos.y,
      z: worldPos.z,
      scale: 0.42 + 0.14 * rng(),
      yaw: ((rng() * 44 - 22) * Math.PI) / 180,
      pale: rng() < 0.38,
      phase: rng() * Math.PI * 2,
    });
  }

  const shown = Math.min(
    stars,
    MAX_BUTTERFLIES,
    placed.length,
    Math.ceil(5.5 * Math.log1p(stars / 2))
  );
  return {
    butterflies: placed.slice(0, shown),
    butterflyPool: placed,
  };
}

function buildFireflies(stars) {
  if (stars <= 0) return [];
  const count = Math.min(MAX_FIREFLIES, stars < 4 ? stars : Math.ceil(8.5 * Math.log1p(stars / 3)));
  const rng = createMulberry32(907);
  const items = [];
  for (let i = 0; i < count; i++) {
    const u = 0.04 + 0.92 * rng();
    const v = 0.04 + 0.92 * rng();
    const y = 0.35 + 1.10 * rng();
    const scale = 0.55 + 0.55 * rng();
    const opacity = 0.55 + 0.40 * rng();
    const phase = rng() * Math.PI * 2;
    const worldPos = uvToWorld(u, v, y);
    items.push({
      id: `firefly-${i}`,
      u,
      v,
      x: worldPos.x,
      y: worldPos.y,
      z: worldPos.z,
      scale,
      opacity,
      phase,
    });
  }
  return items;
}

/**
 * Computes the full deterministic Grimoire Meadow diorama layout from stats.json.
 */
export function computeMeadowLayout(stats) {
  const totals = {
    repos: Math.max(0, Number(stats?.totals?.repos) || 0),
    commits: Math.max(0, Number(stats?.totals?.commits) || 0),
    pulls: Math.max(0, Number(stats?.totals?.pulls) || 0),
    stars: Math.max(0, Number(stats?.totals?.stars) || 0),
  };
  const username = stats?.username || 'Rinlean';
  const repoList = Array.isArray(stats?.repos) ? stats.repos : [];
  const profileRepo = repoList.find((r) => isProfileRepo(r, username)) ?? null;
  const shelfRepos = profileRepo
    ? repoList.filter((r) => !isProfileRepo(r, username))
    : repoList;
  const shelfRepoCount = profileRepo ? Math.max(0, totals.repos - 1) : totals.repos;
  const oak = computeOakGrowth(profileRepo);

  const { stacks, books, shelf } = buildGrimoireStacksAndBooks(shelfRepoCount, shelfRepos);

  const mainTrail = bezierPoints(TRAIL, 36);
  const branchTrail = bezierPoints(RUIN_TRAIL, 20);

  const totalStones = totals.pulls > 0
    ? Math.min(totals.pulls, MAIN_SLOTS + BRANCH_SLOTS, Math.ceil(6.2 * Math.log1p(totals.pulls / 5)))
    : 0;
  const mainStoneCount = Math.min(totalStones, MAIN_SLOTS);
  const branchStoneCount = Math.max(0, totalStones - MAIN_SLOTS);
  const showBranch = branchStoneCount > 0;

  const stones = [
    ...buildPathStones(mainTrail, mainStoneCount, MAIN_SLOTS, true, 'main'),
    ...buildPathStones(branchTrail, branchStoneCount, BRANCH_SLOTS, false, 'ruin'),
  ].map((stone, index) => ({ id: `stone-${index}`, index, ...stone }));

  const lanterns = LANTERN_SITES
    .map(([u, v, threshold], index) => {
      const w = uvToWorld(u, v, 0);
      return { id: `lantern-${index}`, index, u, v, x: w.x, y: 0, z: w.z, threshold };
    })
    .filter((site) => totals.pulls >= site.threshold);

  const shrubs = RIM_SHRUB_SITES
    .map(([u, v, scaleMultiplier, threshold], index) => {
      const w = uvToWorld(u, v, 0);
      return { id: `shrub-${index}`, index, u, v, x: w.x, y: 0, z: w.z, scaleMultiplier, threshold };
    })
    .filter((site) => totals.commits >= site.threshold);

  const showSapling = totals.commits >= SAPLING_COMMIT_THRESHOLD;
  const activeTrails = showBranch ? [mainTrail, branchTrail] : [mainTrail];

  const flowers = buildFlowers(totals.commits, stacks, activeTrails, lanterns, shrubs, showSapling, oak.scale);
  const tufts = buildTufts(totals.commits, stacks, activeTrails, lanterns, shrubs, showSapling, oak.scale);
  const { butterflies, butterflyPool } = buildButterflies(totals.stars, stacks, flowers);
  const fireflies = buildFireflies(totals.stars);

  return {
    totals,
    oak,
    shelf,
    stacks,
    books,
    mainTrail,
    branchTrail,
    showBranch,
    stones,
    lanterns,
    flowers,
    tufts,
    shrubs,
    showSapling,
    butterflies,
    butterflyPool,
    fireflies,
  };
}
