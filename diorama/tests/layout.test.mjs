import test from 'node:test';
import assert from 'node:assert/strict';

import {
  SLAB,
  RUIN_SITE,
  TREE_SITE,
  SAPLING_SITE,
  GRIMOIRE_SITES,
  LANTERN_SITES,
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

test('test_books_bind_to_actual_repo_metadata', () => {
  const repos = [
    {
      name: 'Rinlean',
      full_name: 'Rinlean/Rinlean',
      url: 'https://github.com/Rinlean/Rinlean',
      homepage: '',
      description: 'Profile meadow',
      language: 'Python',
      stars: 0,
      commits: 24,
      fork: false,
      pushed_at: '2026-12-05T15:40:21Z',
    },
    {
      name: 'SeedScope',
      full_name: 'Rinlean/SeedScope',
      url: 'https://github.com/Rinlean/SeedScope',
      homepage: '',
      description: 'Minecraft seed structure finder',
      language: 'Rust',
      stars: 1,
      commits: 43,
      fork: false,
      pushed_at: '2026-12-05T06:37:38Z',
    },
  ];

  // totals.repos exceeds repos.length (e.g., 5 total repos, 2 detailed in repos array)
  // Upright shelf books: higher-commit SeedScope is taller and thicker than Rinlean
  const layout = computeMeadowLayout({
    totals: { repos: 5, commits: 67, pulls: 10, stars: 1 },
    repos,
  });

  assert.equal(layout.books.length, 5);
  assert.equal(layout.stacks.length, 1);
  assert.ok(layout.shelf, 'expected ruined library shelf');
  const seedScope = layout.books.find((b) => b.repo?.name === 'SeedScope');
  const rinlean = layout.books.find((b) => b.repo?.name === 'Rinlean');
  const untitled = layout.books.filter((b) => b.repo === null);
  assert.ok(seedScope && rinlean, 'expected both SeedScope and Rinlean to be bound');
  assert.equal(seedScope.repo.url, 'https://github.com/Rinlean/SeedScope');
  assert.equal(rinlean.repo.url, 'https://github.com/Rinlean/Rinlean');
  assert.equal(untitled.length, 3);
  assert.ok(
    seedScope.bookHeight > rinlean.bookHeight,
    `expected higher-commit SeedScope (${seedScope.bookHeight}) to be taller than Rinlean (${rinlean.bookHeight})`
  );
  assert.ok(
    seedScope.bookWidth > rinlean.bookWidth,
    `expected higher-commit SeedScope (${seedScope.bookWidth}) to be thicker than Rinlean (${rinlean.bookWidth})`
  );
  assertAllFinite(layout, 'metadataLayout');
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
