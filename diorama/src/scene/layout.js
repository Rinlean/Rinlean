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

export const GRIMOIRE_SITES = Object.freeze([
  Object.freeze([0.60, 0.42, 0.60, 14, 0]),
  Object.freeze([0.75, 0.61, 0.47, 14, 3]),
  Object.freeze([0.78, 0.24, 0.39, 12, 1]),
  Object.freeze([0.28, 0.73, 0.40, 12, 4]),
  Object.freeze([0.50, 0.75, 0.41, 12, 2]),
  Object.freeze([0.43, 0.44, 0.38, 12, 5]),
]);

export const LANTERN_SITES = Object.freeze([
  Object.freeze([0.57, 0.32, 20]),
  Object.freeze([0.34, 0.17, 50]),
  Object.freeze([0.19, 0.08, 95]),
  Object.freeze([0.21, 0.56, 145]),
  Object.freeze([0.46, 0.26, 210]),
  Object.freeze([0.74, 0.75, 290]),
]);

export const RIM_SHRUB_SITES = Object.freeze([
  Object.freeze([0.05, 0.74, 0.82, 200]),
  Object.freeze([0.93, 0.76, 0.95, 700]),
  Object.freeze([0.36, 0.94, 0.88, 1600]),
  Object.freeze([0.68, 0.94, 0.92, 3000]),
  Object.freeze([0.04, 0.30, 0.76, 5500]),
  Object.freeze([0.95, 0.60, 0.82, 8500]),
]);

export const TRAIL = Object.freeze([
  Object.freeze([0.28, 0.0]),
  Object.freeze([0.06, 0.42]),
  Object.freeze([0.50, 0.03]),
  Object.freeze([0.63, 0.37]),
]);

export const RUIN_TRAIL = Object.freeze([
  Object.freeze([0.25, 0.21]),
  Object.freeze([0.22, 0.33]),
  Object.freeze([0.19, 0.45]),
  Object.freeze([0.16, 0.57]),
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

function buildGrimoireStacksAndBooks(repoCount, repoList) {
  const stacks = [];
  const books = [];
  let remaining = repoCount;
  let globalBookIndex = 0;

  for (let stackIndex = 0; stackIndex < GRIMOIRE_SITES.length; stackIndex++) {
    if (remaining <= 0) break;
    const [su, sv, scale, capacity, offset] = GRIMOIRE_SITES[stackIndex];
    const count = Math.min(capacity, remaining);
    const rel = scale / 0.60;
    const bookWidth = 1.16 * rel;
    const bookHeight = 0.115 * rel;
    const bookDepth = 0.84 * rel;
    const stackCenter = uvToWorld(su, sv, 0);

    const halfU = (bookWidth * 0.62) / SLAB.width + 0.022;
    const halfV = (bookDepth * 0.55) / SLAB.depth + 0.018;
    const footprint = {
      uMin: su - halfU,
      uMax: su + halfU,
      vMin: sv - halfV,
      vMax: sv + halfV,
    };

    stacks.push({
      stackIndex,
      u: su,
      v: sv,
      x: stackCenter.x,
      z: stackCenter.z,
      scale,
      capacity,
      count,
      offset,
      bookWidth,
      bookHeight,
      bookDepth,
      footprint,
    });

    for (let slotIndex = 0; slotIndex < count; slotIndex++) {
      const shiftVal = BOOK_SHIFTS[(slotIndex + offset) % BOOK_SHIFTS.length];
      const dx = shiftVal * 0.014 * scale;
      const dz = (((slotIndex * 19 + offset * 7) % 5) - 2) * 0.012 * scale;
      const x = stackCenter.x + dx;
      const z = stackCenter.z + dz;
      const y = slotIndex * bookHeight;
      const { u, v } = worldToUv(x, z);
      const yaw = (((slotIndex * 37 + offset * 17) % 13) - 6) * 0.025;
      const colorIndex = (slotIndex + offset) % 6;
      const repo = globalBookIndex < repoList.length ? repoList[globalBookIndex] : null;
      const id = repo?.name ? `book-${globalBookIndex}-${repo.name}` : `book-${globalBookIndex}`;

      books.push({
        id,
        stackIndex,
        slotIndex,
        u,
        v,
        x,
        y,
        z,
        yaw,
        scale,
        colorIndex,
        bookWidth,
        bookHeight,
        bookDepth,
        repo,
      });

      globalBookIndex += 1;
    }

    remaining -= capacity;
  }

  return { stacks, books };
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
  const startPad = reverse ? 0.22 : 0.30;
  const endPad = 0.22;
  const usable = Math.max(0.30, totalLength - startPad - endPad);
  const step = usable / Math.max(1, totalSlots - 1);

  const stones = [];
  for (let slot = 0; slot < count; slot++) {
    let dist = reverse ? totalLength - startPad - slot * step : startPad + slot * step;
    dist = Math.max(0, Math.min(totalLength, dist));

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
    const side = slot % 2 ? 1 : -1;
    const lateral = side * 0.045;

    const x = a.x + segDx * t + nx * lateral;
    const z = a.z + segDz * t + nz * lateral;
    const { u, v } = worldToUv(x, z);
    const radius = (reverse ? 0.125 : 0.105) - 0.011 * (slot % 3);
    const height = 0.032 + (slot % 2) * 0.006;

    stones.push({
      branch,
      slot,
      u,
      v,
      x,
      y: 0.015,
      z,
      radius,
      height,
      yaw: (((slot * 29) % 7) - 3) * 0.18,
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

function isOccupied(u, v, worldPos, stacks, activeTrails, lanterns, shrubs, showSapling) {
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
  if (Math.hypot(worldPos.x - treeW.x, worldPos.z - treeW.z) < 0.34) {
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

function buildFlowers(commits, stacks, activeTrails, lanterns, shrubs, showSapling) {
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
      if (!isOccupied(u, v, worldPos, stacks, activeTrails, lanterns, shrubs, showSapling)) {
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
    if (!isOccupied(u, v, worldPos, stacks, activeTrails, lanterns, shrubs, showSapling)) {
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

function buildTufts(commits, stacks, activeTrails, lanterns, shrubs, showSapling) {
  const count = commits > 0 ? Math.min(160, 18 + Math.round(11 * Math.log1p(commits / 25))) : 14;
  const rng = createMulberry32(314);
  const placed = [];

  for (let attempt = 0; attempt < 950 && placed.length < count; attempt++) {
    const u = 0.025 + 0.95 * rng();
    const v = 0.025 + 0.95 * rng();
    const scale = 0.65 + 0.45 * rng();
    const yaw = rng() * Math.PI * 2;
    const worldPos = uvToWorld(u, v, 0);
    if (isOccupied(u, v, worldPos, stacks, activeTrails, lanterns, shrubs, showSapling)) {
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
  const repoList = Array.isArray(stats?.repos) ? stats.repos : [];

  const { stacks, books } = buildGrimoireStacksAndBooks(totals.repos, repoList);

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

  const flowers = buildFlowers(totals.commits, stacks, activeTrails, lanterns, shrubs, showSapling);
  const tufts = buildTufts(totals.commits, stacks, activeTrails, lanterns, shrubs, showSapling);
  const { butterflies, butterflyPool } = buildButterflies(totals.stars, stacks, flowers);
  const fireflies = buildFireflies(totals.stars);

  return {
    totals,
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
