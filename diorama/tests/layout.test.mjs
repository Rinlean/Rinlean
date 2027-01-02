import test from 'node:test';
import assert from 'node:assert/strict';

import {
  SLAB,
  RUIN_SITE,
  TREE_SITE,
  SAPLING_SITE,
  GRIMOIRE_SITES,
  LANTERN_SITES,
  SHELF_SITE,
  OAK_GROWTH_TIERS,
  isProfileRepo,
  computeOakGrowth,
  uvToWorld,
  computeMeadowLayout,
} from '../src/scene/layout.js';

function assertAllFinite(value, label = 'value') {
  if (typeof value === 'number') {
    assert.ok(Number.isFinite(value), `${label} should be finite, got ${value}`);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => assertAllFinite(item, `${label}[${index}]`));
    return;
  }
  if (value && typeof value === 'object') {
    for (const [key, val] of Object.entries(value)) {
      if (key === 'repo' || typeof val === 'string' || typeof val === 'boolean' || val === null) {
        continue;
      }
      assertAllFinite(val, `${label}.${key}`);
    }
  }
}

test('test_uvToWorld_maps_corners_and_center_deterministically', () => {
  assert.deepEqual(SLAB, { width: 8.0, depth: 8.0, height: 0.55 });
  assert.equal(GRIMOIRE_SITES.length, 6);
  assert.equal(LANTERN_SITES.length, 6);
  assert.deepEqual(RUIN_SITE, [0.10, 0.63]);
  assert.deepEqual(TREE_SITE, [0.85, 0.86]);
  assert.deepEqual(SAPLING_SITE, [0.15, 0.91]);

  assert.deepEqual(uvToWorld(0, 0), { x: -4.0, y: 0, z: 4.0 });
  assert.deepEqual(uvToWorld(1, 0), { x: 4.0, y: 0, z: 4.0 });
  assert.deepEqual(uvToWorld(0, 1), { x: -4.0, y: 0, z: -4.0 });
  assert.deepEqual(uvToWorld(1, 1), { x: 4.0, y: 0, z: -4.0 });
  assert.deepEqual(uvToWorld(0.5, 0.5, 0.25), { x: 0, y: 0.25, z: 0 });

  const primary = uvToWorld(0.60, 0.42);
  assert.ok(Math.abs(primary.x - 0.8) < 1e-9);
  assert.ok(Math.abs(primary.z - 0.64) < 1e-9);
});

test('test_computeMeadowLayout_zero_stats_produces_finite_empty_collections', () => {
  const layout = computeMeadowLayout({
    totals: { repos: 0, commits: 0, pulls: 0, stars: 0 },
    repos: [],
  });

  assert.equal(layout.stacks.length, 0);
  assert.equal(layout.books.length, 0);
  assert.equal(layout.flowers.length, 0);
  assert.equal(layout.stones.length, 0);
  assert.equal(layout.lanterns.length, 0);
  assert.equal(layout.shrubs.length, 0);
  assert.equal(layout.butterflies.length, 0);
  assert.equal(layout.fireflies.length, 0);
  assert.equal(layout.showBranch, false);
  assert.equal(layout.showSapling, false);
  assert.ok(layout.mainTrail.length > 2);
  assert.ok(layout.branchTrail.length > 2);
  assertAllFinite(layout, 'zeroLayout');
});

test('test_computeMeadowLayout_extreme_stats_caps_stacks_and_avoids_book_overlap', () => {
  const sampleRepos = Array.from({ length: 92 }, (_, i) => ({
    name: `repo-${i}`,
    full_name: `Rinlean/repo-${i}`,
    url: `https://github.com/Rinlean/repo-${i}`,
    homepage: '',
    description: `Description ${i}`,
    language: 'Rust',
    stars: i,
    commits: i + 1,
    fork: false,
    pushed_at: '2026-12-05T00:00:00Z',
  }));

  const layout = computeMeadowLayout({
    totals: { repos: 92, commits: 122783, pulls: 63692, stars: 326787 },
    repos: sampleRepos,
  });

  assert.ok(layout.stacks.length >= 2);
  assert.equal(layout.books.length, 76);
  assert.equal(layout.stones.length, 25);
  assert.equal(layout.lanterns.length, 6);
  assert.equal(layout.shrubs.length, 6);
  assert.equal(layout.showBranch, true);
  assert.equal(layout.showSapling, true);
  assert.ok(layout.butterflies.length > 0 && layout.butterflies.length <= 60);
  assert.ok(layout.fireflies.length > 0 && layout.fireflies.length <= 48);
  assert.ok(layout.flowers.length > 0);
  assert.ok(layout.tufts.length > 0 && layout.tufts.length <= 160);
  assertAllFinite(layout, 'extremeLayout');

  // Every floor overflow stack increments cleanly in y with zero overlap
  const booksByStack = new Map();
  for (const book of layout.books) {
    if (book.placement === 'shelf') continue;
    const list = booksByStack.get(book.stackIndex) ?? [];
    list.push(book);
    booksByStack.set(book.stackIndex, list);
  }
  for (const stackBooks of booksByStack.values()) {
    assert.equal(stackBooks[0].y, 0);
    for (let i = 1; i < stackBooks.length; i++) {
      assert.ok(
        stackBooks[i].y >= stackBooks[i - 1].y + stackBooks[i - 1].bookHeight - 1e-9,
        `book ${i} in stack overlapped previous book`
      );
    }
  }

  // ZERO butterflies inside any active stack's (u, v) exclusion footprint
  for (const butterfly of layout.butterflies) {
    for (const stack of layout.stacks) {
      const inside =
        butterfly.u >= stack.footprint.uMin &&
        butterfly.u <= stack.footprint.uMax &&
        butterfly.v >= stack.footprint.vMin &&
        butterfly.v <= stack.footprint.vMax;
      assert.equal(
        inside,
        false,
        `butterfly ${butterfly.id} at (${butterfly.u}, ${butterfly.v}) landed inside stack ${stack.stackIndex} footprint`
      );
    }
  }
});

test('test_books_bind_to_actual_repo_metadata_and_widen_thickness_contrast', () => {
  const repos = [
    {
      name: 'Rinlean',
      full_name: 'Rinlean/Rinlean',
      url: 'https://github.com/Rinlean/Rinlean',
      homepage: '',
      description: 'Profile meadow',
      language: 'JavaScript',
      stars: 0,
      commits: 43,
      bot_commits: 63,
      fork: false,
      pushed_at: '2026-12-31T06:48:05Z',
    },
    {
      name: 'SeedScope',
      full_name: 'Rinlean/SeedScope',
      url: 'https://github.com/Rinlean/SeedScope',
      homepage: '',
      description: 'Minecraft seed structure finder',
      language: 'Rust',
      stars: 2,
      commits: 156,
      fork: false,
      pushed_at: '2026-12-28T12:42:03Z',
    },
    {
      name: 'bongo-cat-gk18',
      full_name: 'Rinlean/bongo-cat-gk18',
      url: 'https://github.com/Rinlean/bongo-cat-gk18',
      homepage: '',
      description: 'Arcade controller overlay',
      language: 'JavaScript',
      stars: 0,
      commits: 4,
      fork: false,
      pushed_at: '2026-10-06T05:47:36Z',
    },
  ];

  // totals.repos = 6 including Rinlean -> Rinlean drives the Living Profile Oak, leaving 5 shelf books
  const layout = computeMeadowLayout({
    username: 'Rinlean',
    totals: { repos: 6, commits: 203, pulls: 10, stars: 2 },
    repos,
  });

  assert.equal(layout.books.length, 5);
  assert.equal(layout.stacks.length, 1);
  assert.ok(layout.shelf, 'expected ruined library shelf');
  assert.equal(
    layout.books.some((b) => isProfileRepo(b.repo, 'Rinlean')),
    false,
    'profile repo Rinlean/Rinlean must be excluded from shelf books'
  );
  assert.equal(layout.oak.repo?.full_name, 'Rinlean/Rinlean');
  assert.equal(layout.oak.commits, 43);
  assert.equal(layout.oak.botCommits, 63);
  assert.equal(layout.oak.totalCommits, 106);
  assert.equal(layout.oak.tierName, 'Full Meadow Oak');
  assert.equal(layout.oak.scale, 1.0);

  const seedScope = layout.books.find((b) => b.repo?.name === 'SeedScope');
  const bongo = layout.books.find((b) => b.repo?.name === 'bongo-cat-gk18');
  const untitled = layout.books.filter((b) => b.repo === null);
  assert.ok(seedScope && bongo, 'expected both SeedScope and bongo-cat-gk18 to be bound');
  assert.equal(seedScope.repo.url, 'https://github.com/Rinlean/SeedScope');
  assert.equal(untitled.length, 3);
  assert.ok(
    seedScope.bookHeight > bongo.bookHeight,
    `expected high-commit SeedScope (${seedScope.bookHeight}) to be taller than low-commit bongo (${bongo.bookHeight})`
  );
  assert.ok(
    seedScope.bookWidth >= bongo.bookWidth * 2.2,
    `expected high-commit SeedScope (${seedScope.bookWidth.toFixed(4)}) to be >=2.2x thicker than low-commit bongo (${bongo.bookWidth.toFixed(4)})`
  );
  assert.ok(
    bongo.bookWidth >= 0.032 && bongo.bookWidth <= 0.055,
    `expected slim low-commit book thickness in [0.032, 0.055], got ${bongo.bookWidth.toFixed(4)}`
  );
  assertAllFinite(layout, 'metadataLayout');
});

test('test_oak_growth_tiers_boundaries_combined_total_and_cap', () => {
  assert.equal(OAK_GROWTH_TIERS.length, 6);

  const cases = [
    [0, 0, 0, 'Sapling', 0.78, false, false, false],
    [14, 0, 0, 'Sapling', 0.78, false, false, false],
    [15, 0, 1, 'Young Oak', 0.90, false, false, false],
    [41, 0, 1, 'Young Oak', 0.90, false, false, false],
    [35, 14, 1, 'Young Oak', 0.90, false, false, false],
    [38, 12, 2, 'Full Meadow Oak', 1.00, false, false, false],
    [100, 49, 2, 'Full Meadow Oak', 1.00, false, false, false],
    [43, 107, 3, 'Lush Ancient Oak', 1.07, true, false, false],
    [200, 199, 3, 'Lush Ancient Oak', 1.07, true, false, false],
    [150, 250, 4, 'Blossoming Elder Oak', 1.12, true, true, false],
    [300, 599, 4, 'Blossoming Elder Oak', 1.12, true, true, false],
    [400, 500, 5, 'Heart of the Meadow', 1.15, true, true, true],
    [5000, 2000, 5, 'Heart of the Meadow', 1.15, true, true, true],
  ];

  for (const [commits, botCommits, expIdx, expName, expScale, expVine, expBlossoms, expFireflies] of cases) {
    const oak = computeOakGrowth({ name: 'Rinlean', full_name: 'Rinlean/Rinlean', commits, bot_commits: botCommits });
    assert.equal(oak.commits, commits);
    assert.equal(oak.botCommits, botCommits);
    assert.equal(oak.totalCommits, commits + botCommits);
    assert.equal(oak.tierIndex, expIdx, `commits=${commits}+${botCommits}`);
    assert.equal(oak.tierName, expName, `commits=${commits}+${botCommits}`);
    assert.equal(oak.scale, expScale, `commits=${commits}+${botCommits}`);
    assert.equal(oak.hasVine, expVine);
    assert.equal(oak.hasBlossoms, expBlossoms);
    assert.equal(oak.hasCrownFireflies, expFireflies);
  }
});

test('test_shelf_books_clear_back_wall_corbels_and_planks', () => {
  const repos = Array.from({ length: 18 }, (_, i) => ({
    name: `repo-${i}`,
    full_name: `Rinlean/repo-${i}`,
    url: `https://github.com/Rinlean/repo-${i}`,
    homepage: '',
    description: '',
    language: 'Rust',
    stars: i % 3,
    commits: i === 0 ? 250 : Math.max(2, i * 4),
    fork: false,
    pushed_at: '2026-12-30T00:00:00Z',
  }));
  const layout = computeMeadowLayout({
    username: 'Rinlean',
    totals: { repos: 18, commits: 500, pulls: 52, stars: 3 },
    repos,
  });
  const shelfCenter = uvToWorld(SHELF_SITE.u, SHELF_SITE.v, 0);
  const cosY = Math.cos(SHELF_SITE.yaw);
  const sinY = Math.sin(SHELF_SITE.yaw);

  for (const book of layout.books) {
    if (book.placement !== 'shelf') continue;
    const dx = book.x - shelfCenter.x;
    const dz = book.z - shelfCenter.z;
    const localX = dx * cosY - dz * sinY;
    const localZ = dx * sinY + dz * cosY;
    const shelfDef = SHELF_SITE.shelves[book.shelfIndex];
    assert.ok(
      localX - book.bookWidth * 0.5 >= shelfDef.minX - 1e-6,
      `book ${book.id} clipped left corbel/pier: leftX=${(localX - book.bookWidth * 0.5).toFixed(4)}`
    );
    assert.ok(
      localX + book.bookWidth * 0.5 <= shelfDef.maxX + 1e-6,
      `book ${book.id} clipped right corbel/pier: rightX=${(localX + book.bookWidth * 0.5).toFixed(4)}`
    );
    const backZ = localZ - book.bookDepth * 0.5 - 0.007;
    assert.ok(
      backZ >= -0.095,
      `book ${book.id} clipped back stone wall/niche: backZ=${backZ.toFixed(4)}`
    );
    // Bottom edge stays on or above the plank even when leaning
    const lowestCornerY = book.y - book.bookWidth * 0.5 * Math.sin(Math.abs(book.leanZ || 0));
    assert.ok(
      lowestCornerY >= shelfDef.y - 1e-6,
      `book ${book.id} sank below shelf plank: lowestCornerY=${lowestCornerY.toFixed(4)} < ${shelfDef.y}`
    );
  }
});

test('test_layout_is_deterministic_across_calls', () => {
  const stats = {
    totals: { repos: 11, commits: 271, pulls: 29, stars: 2 },
    repos: Array.from({ length: 11 }, (_, i) => ({
      name: `repo-${i}`,
      full_name: `Rinlean/repo-${i}`,
      url: `https://github.com/Rinlean/repo-${i}`,
      homepage: '',
      description: '',
      language: 'JavaScript',
      stars: 0,
      commits: 10,
      fork: false,
      pushed_at: '2026-12-05T00:00:00Z',
    })),
  };

  const first = computeMeadowLayout(stats);
  const second = computeMeadowLayout(stats);

  assert.deepEqual(first, second);
});
