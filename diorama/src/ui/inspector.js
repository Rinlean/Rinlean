import * as THREE from 'three';

const LANGUAGE_COLORS = Object.freeze({
  Python: '#4b8bbe',
  Rust: '#dea584',
  JavaScript: '#f1e05a',
  TypeScript: '#3178c6',
  Java: '#b07219',
  HTML: '#e34c26',
  CSS: '#563d7c',
  'C++': '#f34b7d',
  C: '#7b8499',
  Go: '#00add8',
  Shell: '#89e051',
});

const DRAG_THRESHOLD_PX = 6;

export function safeHttpUrl(raw) {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href;
    }
  } catch {
    return null;
  }
  return null;
}

function getLanguageColor(language) {
  if (!language) return '#9aa5bd';
  return LANGUAGE_COLORS[language] || '#9aa5bd';
}

function getRepoData(entry, username) {
  const repo = entry?.repo;
  if (repo && typeof repo === 'object') {
    const commits = Number.isFinite(Number(repo.commits)) ? Math.max(0, Number(repo.commits)) : 0;
    return {
      name: repo.name || entry.id || 'Repository',
      description:
        typeof repo.description === 'string' && repo.description.trim().length > 0
          ? repo.description.trim()
          : 'Public repository',
      language: repo.language || null,
      stars: Number.isFinite(Number(repo.stars)) ? Number(repo.stars) : 0,
      commits,
      pushedAt: typeof repo.pushed_at === 'string' ? repo.pushed_at : '',
      url: safeHttpUrl(repo.url) || `https://github.com/${encodeURIComponent(username)}`,
      homepage: safeHttpUrl(repo.homepage),
    };
  }
  return {
    name: entry?.id || 'Repository',
    description: 'Public repository',
    language: null,
    stars: 0,
    commits: 0,
    pushedAt: '',
    url: `https://github.com/${encodeURIComponent(username)}`,
    homepage: null,
  };
}

function formatCommits(count) {
  const n = Math.max(0, Number(count) || 0);
  return `${n.toLocaleString()} ${n === 1 ? 'commit' : 'commits'}`;
}

function createEl(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

function getTopLanguages(stats, limit = 6) {
  const byRepo = stats?.languages?.by_repo;
  if (!byRepo || typeof byRepo !== 'object') return [];
  return Object.entries(byRepo)
    .filter(([, count]) => Number(count) > 0)
    .sort((a, b) => Number(b[1]) - Number(a[1]))
    .slice(0, limit);
}

/**
 * Creates the minimal narrative HUD, raycast grimoire inspection, and keyboard navigation.
 */
export function createInspector({
  canvas,
  camera,
  controls,
  grimoires,
  stats,
  onResetView,
  onFocusBook,
  rootEl,
}) {
  const bookEntries = Array.isArray(grimoires?.bookEntries) ? grimoires.bookEntries : [];
  const username = stats?.username || 'Rinlean';
  const profileUrl = `https://github.com/${encodeURIComponent(username)}`;

  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  const meshToBookIndex = new Map();
  const allHitMeshes = [];

  for (let i = 0; i < bookEntries.length; i++) {
    const entry = bookEntries[i];
    for (const mesh of entry.hitMeshes ?? []) {
      meshToBookIndex.set(mesh, i);
      allHitMeshes.push(mesh);
    }
  }

  let hoveredIndex = -1;
  let selectedIndex = -1;
  let pointerDown = null;
  const activePointers = new Set();

  // --- Build DOM inside rootEl ---
  rootEl.textContent = '';

  // 1. Top-left discreet header
  const headerEl = createEl('header', 'hud-header');
  const titleRow = createEl('div', 'hud-title-row');
  const titleEl = createEl('h1', 'hud-title', "Rin's field journal");
  const profileLink = createEl('a', 'hud-profile-link', `@${username} ↗`);
  profileLink.href = profileUrl;
  profileLink.target = '_blank';
  profileLink.rel = 'noopener noreferrer';
  titleRow.append(titleEl, profileLink);
  const hintEl = createEl('p', 'hud-hint', 'Drag to orbit · Click a grimoire or browse the list');
  headerEl.append(titleRow, hintEl);

  // 2. Top-right minimal toolbar & collapsible Grimoires / Stats drawers
  const toolbarEl = createEl('div', 'hud-toolbar');
  const toolbarRow = createEl('div', 'toolbar-row');

  const grimoiresBtn = createEl('button', 'hud-btn');
  grimoiresBtn.type = 'button';
  grimoiresBtn.setAttribute('aria-expanded', 'false');
  grimoiresBtn.setAttribute('aria-controls', 'meadow-grimoires-panel');
  grimoiresBtn.title = 'Browse repositories (G)';
  grimoiresBtn.append(`Grimoires · ${bookEntries.length}`);
  const grimoiresKbd = createEl('kbd', 'hud-kbd', 'G');
  grimoiresBtn.appendChild(grimoiresKbd);

  const resetBtn = createEl('button', 'hud-btn');
  resetBtn.type = 'button';
  resetBtn.setAttribute('aria-label', 'Reset camera view');
  resetBtn.title = 'Reset camera view (R)';
  resetBtn.append('Reset view');
  const resetKbd = createEl('kbd', 'hud-kbd', 'R');
  resetBtn.appendChild(resetKbd);

  const statsBtn = createEl('button', 'hud-btn', 'Stats');
  statsBtn.type = 'button';
  statsBtn.setAttribute('aria-expanded', 'false');
  statsBtn.setAttribute('aria-controls', 'meadow-stats-panel');

  toolbarRow.append(grimoiresBtn, resetBtn, statsBtn);

  // Collapsible Grimoires selector drawer
  const grimoiresPanel = createEl('section', 'grimoires-panel');
  grimoiresPanel.id = 'meadow-grimoires-panel';
  grimoiresPanel.setAttribute('aria-label', 'Repository selector');
  grimoiresPanel.hidden = true;

  const grimoiresHeader = createEl('div', 'grimoires-header');
  const grimoiresTitle = createEl('span', 'grimoires-title', 'Grimoires');
  const sortGroup = createEl('div', 'grimoire-sort-group');
  const sortCommitsBtn = createEl('button', 'grimoire-sort-btn is-active', 'Commits');
  sortCommitsBtn.type = 'button';
  sortCommitsBtn.setAttribute('aria-pressed', 'true');
  const sortRecentBtn = createEl('button', 'grimoire-sort-btn', 'Recent');
  sortRecentBtn.type = 'button';
  sortRecentBtn.setAttribute('aria-pressed', 'false');
  sortGroup.append(sortCommitsBtn, sortRecentBtn);
  grimoiresHeader.append(grimoiresTitle, sortGroup);

  const grimoireListEl = createEl('ul', 'grimoire-list');
  grimoiresPanel.append(grimoiresHeader, grimoireListEl);

  let sortMode = 'commits';
  const drawerRowButtons = new Map();

  function setDrawerHover(idx) {
    if (hoveredIndex === idx) return;
    if (hoveredIndex !== -1) {
      bookEntries[hoveredIndex]?.setHover?.(false);
    }
    hoveredIndex = idx;
    if (hoveredIndex !== -1) {
      bookEntries[hoveredIndex]?.setHover?.(true);
    }
  }

  function renderGrimoireList() {
    grimoireListEl.textContent = '';
    drawerRowButtons.clear();

    const indexed = bookEntries.map((entry, idx) => ({
      idx,
      data: getRepoData(entry, username),
    }));

    indexed.sort((a, b) => {
      if (sortMode === 'recent') {
        const cmp = (b.data.pushedAt || '').localeCompare(a.data.pushedAt || '');
        if (cmp !== 0) return cmp;
      }
      return (b.data.commits - a.data.commits) || a.data.name.localeCompare(b.data.name);
    });

    for (const { idx, data } of indexed) {
      const li = createEl('li', 'grimoire-item');
      const rowBtn = createEl('button', 'grimoire-row');
      rowBtn.type = 'button';
      rowBtn.dataset.bookIndex = String(idx);
      if (idx === selectedIndex) {
        rowBtn.classList.add('is-selected');
        rowBtn.setAttribute('aria-current', 'true');
      }

      const left = createEl('span', 'grimoire-row-left');
      const dot = createEl('span', 'lang-dot');
      dot.style.backgroundColor = getLanguageColor(data.language);
      dot.setAttribute('aria-hidden', 'true');
      const nameSpan = createEl('span', 'grimoire-row-name', data.name);
      left.append(dot, nameSpan);

      const right = createEl('span', 'grimoire-row-meta');
      const commitsSpan = createEl('span', 'grimoire-row-commits', `${data.commits.toLocaleString()}c`);
      commitsSpan.title = formatCommits(data.commits);
      right.appendChild(commitsSpan);
      if (data.stars > 0) {
        const starSpan = createEl('span', 'grimoire-row-stars', `★${data.stars}`);
        right.appendChild(starSpan);
      }

      rowBtn.append(left, right);
      rowBtn.addEventListener('pointerenter', () => setDrawerHover(idx));
      rowBtn.addEventListener('pointerleave', () => {
        if (hoveredIndex === idx) setDrawerHover(-1);
      });
      rowBtn.addEventListener('focus', () => setDrawerHover(idx));
      rowBtn.addEventListener('blur', () => {
        if (hoveredIndex === idx) setDrawerHover(-1);
      });
      rowBtn.addEventListener('click', () => {
        selectIndex(idx);
      });

      drawerRowButtons.set(idx, rowBtn);
      li.appendChild(rowBtn);
      grimoireListEl.appendChild(li);
    }
  }

  function syncDrawerSelection() {
    for (const [idx, btn] of drawerRowButtons.entries()) {
      const active = idx === selectedIndex;
      btn.classList.toggle('is-selected', active);
      if (active) {
        btn.setAttribute('aria-current', 'true');
        if (!grimoiresPanel.hidden) {
          btn.scrollIntoView({ block: 'nearest' });
        }
      } else {
        btn.removeAttribute('aria-current');
      }
    }
  }

  renderGrimoireList();

  const statsPanel = createEl('section', 'stats-panel');
  statsPanel.id = 'meadow-stats-panel';
  statsPanel.setAttribute('aria-label', 'Meadow statistics');
  statsPanel.hidden = true;

  const totals = stats?.totals || {};
  const statsGrid = createEl('dl', 'stats-grid');
  const statPairs = [
    ['Repositories', totals.repos ?? bookEntries.length ?? 0],
    ['Indexed commits', totals.commits ?? 0],
    ['Pull requests', totals.pulls ?? 0],
    ['Stars', totals.stars ?? 0],
  ];
  for (const [label, value] of statPairs) {
    const item = createEl('div', 'stats-item');
    item.append(
      createEl('dt', 'stats-label', label),
      createEl('dd', 'stats-value', Number(value).toLocaleString())
    );
    statsGrid.appendChild(item);
  }
  statsPanel.appendChild(statsGrid);

  const topLangs = getTopLanguages(stats);
  if (topLangs.length > 0) {
    const langSection = createEl('div', 'stats-languages');
    langSection.appendChild(createEl('p', 'stats-languages-title', 'Top languages'));
    const langList = createEl('ul', 'lang-list');
    for (const [lang, count] of topLangs) {
      const li = createEl('li', 'lang-pill');
      const dot = createEl('span', 'lang-dot');
      dot.style.backgroundColor = getLanguageColor(lang);
      dot.setAttribute('aria-hidden', 'true');
      li.append(dot, `${lang} · ${count}`);
      langList.appendChild(li);
    }
    langSection.appendChild(langList);
    statsPanel.appendChild(langSection);
  }

  toolbarEl.append(toolbarRow, grimoiresPanel, statsPanel);

  // 3. Accessible screen-reader / Tab-cyclable list of grimoires
  const srBookNav = createEl('nav', 'sr-only');
  srBookNav.setAttribute('aria-label', 'Repository grimoires');
  const srBookButtons = [];
  for (let i = 0; i < bookEntries.length; i++) {
    const data = getRepoData(bookEntries[i], username);
    const btn = createEl(
      'button',
      'sr-book-btn',
      `${data.name}${data.language ? `, ${data.language}` : ''}, ${data.stars} stars`
    );
    btn.type = 'button';
    btn.dataset.bookIndex = String(i);
    btn.addEventListener('focus', () => {
      selectIndex(i);
    });
    btn.addEventListener('click', () => {
      selectIndex(i);
      githubLink.focus();
    });
    srBookButtons.push(btn);
    srBookNav.appendChild(btn);
  }

  // 4. Repo inspection card (hidden until selected)
  const cardEl = createEl('aside', 'repo-card');
  cardEl.setAttribute('aria-label', 'Selected repository');
  cardEl.hidden = true;

  const cardTop = createEl('div', 'repo-card-top');
  const repoTitleEl = createEl('h2', 'repo-title');
  const closeBtn = createEl('button', 'repo-close-btn', '×');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', 'Close repository card');
  closeBtn.title = 'Close (Esc)';
  cardTop.append(repoTitleEl, closeBtn);

  const repoMeta = createEl('div', 'repo-meta');
  const langBadge = createEl('span', 'repo-badge');
  const langDot = createEl('span', 'lang-dot');
  langDot.setAttribute('aria-hidden', 'true');
  const langLabel = createEl('span');
  langBadge.append(langDot, langLabel);

  const commitsEl = createEl('span', 'repo-commits');
  const starsEl = createEl('span', 'repo-stars');
  repoMeta.append(langBadge, commitsEl, starsEl);

  const descEl = createEl('p', 'repo-description');

  const actionsEl = createEl('div', 'repo-actions');
  const githubLink = createEl('a', 'repo-link repo-link-primary', 'Open on GitHub →');
  githubLink.target = '_blank';
  githubLink.rel = 'noopener noreferrer';

  const liveLink = createEl('a', 'repo-link repo-link-secondary', 'Try it live →');
  liveLink.target = '_blank';
  liveLink.rel = 'noopener noreferrer';
  liveLink.hidden = true;

  actionsEl.append(githubLink, liveLink);

  const navRow = createEl('div', 'repo-nav');
  const navButtons = createEl('div', 'repo-nav-buttons');
  const prevBtn = createEl('button', 'repo-nav-btn', '←');
  prevBtn.type = 'button';
  prevBtn.setAttribute('aria-label', 'Previous grimoire');
  prevBtn.title = 'Previous grimoire ([)';

  const nextBtn = createEl('button', 'repo-nav-btn', '→');
  nextBtn.type = 'button';
  nextBtn.setAttribute('aria-label', 'Next grimoire');
  nextBtn.title = 'Next grimoire (])';

  navButtons.append(prevBtn, nextBtn);
  const counterEl = createEl('span', 'repo-counter');
  navRow.append(navButtons, counterEl);

  cardEl.append(cardTop, repoMeta, descEl, actionsEl, navRow);

  // 5. Floating hover tooltip
  const tooltipEl = createEl('div', 'grimoire-tooltip');
  tooltipEl.setAttribute('role', 'status');
  tooltipEl.hidden = true;

  rootEl.append(headerEl, toolbarEl, srBookNav, cardEl, tooltipEl);

  // --- Helpers ---
  function updateTooltip(clientX, clientY, label) {
    tooltipEl.textContent = label;
    tooltipEl.hidden = false;
    const pad = 12;
    const vw = window.innerWidth || 760;
    const vh = window.innerHeight || 296;
    const rect = tooltipEl.getBoundingClientRect();
    const x = Math.min(Math.max(pad, clientX + 14), Math.max(pad, vw - rect.width - pad));
    const y = Math.min(Math.max(pad, clientY - rect.height - 12), Math.max(pad, vh - rect.height - pad));
    tooltipEl.style.left = `${x}px`;
    tooltipEl.style.top = `${y}px`;
  }

  function clearHover() {
    if (hoveredIndex !== -1) {
      bookEntries[hoveredIndex]?.setHover?.(false);
      hoveredIndex = -1;
    }
    canvas.style.cursor = '';
    tooltipEl.hidden = true;
  }

  function raycastAtClientPoint(clientX, clientY) {
    if (allHitMeshes.length === 0) return -1;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return -1;
    pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObjects(allHitMeshes, false);
    if (hits.length === 0) return -1;
    const idx = meshToBookIndex.get(hits[0].object);
    return typeof idx === 'number' ? idx : -1;
  }

  function renderCard(idx) {
    const entry = bookEntries[idx];
    if (!entry) {
      cardEl.hidden = true;
      return;
    }
    const data = getRepoData(entry, username);
    repoTitleEl.textContent = data.name;

    if (data.language) {
      langBadge.hidden = false;
      langDot.style.backgroundColor = getLanguageColor(data.language);
      langLabel.textContent = data.language;
    } else {
      langBadge.hidden = true;
    }

    commitsEl.textContent = formatCommits(data.commits);
    starsEl.textContent = `★ ${data.stars.toLocaleString()}`;
    descEl.textContent = data.description;
    githubLink.href = data.url;

    if (data.homepage) {
      liveLink.href = data.homepage;
      liveLink.hidden = false;
    } else {
      liveLink.removeAttribute('href');
      liveLink.hidden = true;
    }

    counterEl.textContent = `${idx + 1} / ${bookEntries.length}`;
    const disableNav = bookEntries.length <= 1;
    prevBtn.disabled = disableNav;
    nextBtn.disabled = disableNav;
    cardEl.hidden = false;
  }

  function selectIndex(idx) {
    if (bookEntries.length === 0) return;
    if (idx === null || idx === undefined || Number.isNaN(Number(idx))) {
      clearSelection();
      return;
    }
    const len = bookEntries.length;
    const normalized = ((Math.trunc(Number(idx)) % len) + len) % len;
    if (selectedIndex !== -1 && selectedIndex !== normalized) {
      bookEntries[selectedIndex]?.setSelected?.(false);
    }
    selectedIndex = normalized;
    bookEntries[selectedIndex]?.setSelected?.(true);
    renderCard(selectedIndex);
    syncDrawerSelection();
    onFocusBook?.(bookEntries[selectedIndex]);
  }

  function clearSelection() {
    if (selectedIndex !== -1) {
      bookEntries[selectedIndex]?.setSelected?.(false);
      selectedIndex = -1;
    }
    cardEl.hidden = true;
    syncDrawerSelection();
    onFocusBook?.(null);
  }

  function stepSelection(delta) {
    if (bookEntries.length === 0) return;
    if (selectedIndex === -1) {
      selectIndex(delta >= 0 ? 0 : bookEntries.length - 1);
    } else {
      selectIndex(selectedIndex + delta);
    }
  }

  // --- Event listeners ---
  function onPointerDown(e) {
    activePointers.add(e.pointerId);
    if (activePointers.size > 1) {
      pointerDown = null;
      clearHover();
      return;
    }
    if (e.button !== 0) return;
    pointerDown = { x: e.clientX, y: e.clientY, button: e.button, pointerId: e.pointerId };
  }

  function onPointerMove(e) {
    if (activePointers.size > 1) {
      pointerDown = null;
      clearHover();
      return;
    }
    if (pointerDown) {
      if (e.pointerId !== pointerDown.pointerId) return;
      const dist = Math.hypot(e.clientX - pointerDown.x, e.clientY - pointerDown.y);
      if (dist >= DRAG_THRESHOLD_PX) {
        clearHover();
        return;
      }
    }
    if (e.buttons !== 0) {
      clearHover();
      return;
    }

    const hitIdx = raycastAtClientPoint(e.clientX, e.clientY);
    if (hitIdx !== -1) {
      if (hoveredIndex !== hitIdx) {
        if (hoveredIndex !== -1) {
          bookEntries[hoveredIndex]?.setHover?.(false);
        }
        hoveredIndex = hitIdx;
        bookEntries[hoveredIndex]?.setHover?.(true);
      }
      canvas.style.cursor = 'pointer';
      const data = getRepoData(bookEntries[hitIdx], username);
      const label = data.commits > 0 ? `${data.name} · ${formatCommits(data.commits)}` : data.name;
      updateTooltip(e.clientX, e.clientY, label);
    } else {
      clearHover();
    }
  }

  function onPointerUp(e) {
    activePointers.delete(e.pointerId);
    if (!pointerDown || e.pointerId !== pointerDown.pointerId) {
      return;
    }
    const down = pointerDown;
    pointerDown = null;

    if (e.button !== 0 || down.button !== 0) {
      return;
    }
    const dist = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    if (dist >= DRAG_THRESHOLD_PX) return;

    const hitIdx = raycastAtClientPoint(e.clientX, e.clientY);
    if (hitIdx !== -1) {
      selectIndex(hitIdx);
    } else {
      clearSelection();
    }
  }

  function onPointerCancel(e) {
    activePointers.delete(e.pointerId);
    if (!pointerDown || e.pointerId !== pointerDown.pointerId) {
      return;
    }
    pointerDown = null;
    clearHover();
  }

  function onPointerLeave(e) {
    activePointers.delete(e.pointerId);
    if (pointerDown && e.pointerId === pointerDown.pointerId) {
      pointerDown = null;
    }
    clearHover();
  }

  function setGrimoiresOpen(open) {
    grimoiresPanel.hidden = !open;
    grimoiresBtn.setAttribute('aria-expanded', String(open));
    if (open) {
      statsPanel.hidden = true;
      statsBtn.setAttribute('aria-expanded', 'false');
      syncDrawerSelection();
    }
  }

  function setStatsOpen(open) {
    statsPanel.hidden = !open;
    statsBtn.setAttribute('aria-expanded', String(open));
    if (open) {
      grimoiresPanel.hidden = true;
      grimoiresBtn.setAttribute('aria-expanded', 'false');
    }
  }

  function onGrimoiresToggle() {
    setGrimoiresOpen(grimoiresPanel.hidden);
  }

  function onSortCommits() {
    if (sortMode === 'commits') return;
    sortMode = 'commits';
    sortCommitsBtn.classList.add('is-active');
    sortCommitsBtn.setAttribute('aria-pressed', 'true');
    sortRecentBtn.classList.remove('is-active');
    sortRecentBtn.setAttribute('aria-pressed', 'false');
    renderGrimoireList();
  }

  function onSortRecent() {
    if (sortMode === 'recent') return;
    sortMode = 'recent';
    sortRecentBtn.classList.add('is-active');
    sortRecentBtn.setAttribute('aria-pressed', 'true');
    sortCommitsBtn.classList.remove('is-active');
    sortCommitsBtn.setAttribute('aria-pressed', 'false');
    renderGrimoireList();
  }

  function onResetClick() {
    onResetView?.();
  }

  function onStatsToggle() {
    setStatsOpen(statsPanel.hidden);
  }

  function onCloseClick() {
    clearSelection();
  }

  function onPrevClick() {
    stepSelection(-1);
  }

  function onNextClick() {
    stepSelection(1);
  }

  function onKeyDown(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const target = e.target;
    if (
      target instanceof HTMLElement &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable)
    ) {
      return;
    }

    if (e.key === 'Escape') {
      if (selectedIndex !== -1) {
        e.preventDefault();
        clearSelection();
      } else if (!grimoiresPanel.hidden) {
        e.preventDefault();
        setGrimoiresOpen(false);
      } else if (!statsPanel.hidden) {
        e.preventDefault();
        setStatsOpen(false);
      }
      return;
    }

    if (e.key === 'g' || e.key === 'G') {
      e.preventDefault();
      onGrimoiresToggle();
      return;
    }

    if (e.key === 'r' || e.key === 'R') {
      e.preventDefault();
      onResetView?.();
      return;
    }

    if (e.key === '[') {
      e.preventDefault();
      stepSelection(-1);
      return;
    }

    if (e.key === ']') {
      e.preventDefault();
      stepSelection(1);
      return;
    }

    if (
      (e.key === 'ArrowLeft' || e.key === 'ArrowRight') &&
      (target === canvas || srBookNav.contains(target) || cardEl.contains(target))
    ) {
      e.preventDefault();
      stepSelection(e.key === 'ArrowRight' ? 1 : -1);
    }
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointerleave', onPointerLeave);
  canvas.addEventListener('pointercancel', onPointerCancel);
  controls?.addEventListener?.('start', clearHover);

  grimoiresBtn.addEventListener('click', onGrimoiresToggle);
  sortCommitsBtn.addEventListener('click', onSortCommits);
  sortRecentBtn.addEventListener('click', onSortRecent);
  resetBtn.addEventListener('click', onResetClick);
  statsBtn.addEventListener('click', onStatsToggle);
  closeBtn.addEventListener('click', onCloseClick);
  prevBtn.addEventListener('click', onPrevClick);
  nextBtn.addEventListener('click', onNextClick);
  window.addEventListener('keydown', onKeyDown);

  function dispose() {
    activePointers.clear();
    pointerDown = null;
    clearHover();
    clearSelection();
    canvas.removeEventListener('pointerdown', onPointerDown);
    canvas.removeEventListener('pointermove', onPointerMove);
    canvas.removeEventListener('pointerup', onPointerUp);
    canvas.removeEventListener('pointerleave', onPointerLeave);
    canvas.removeEventListener('pointercancel', onPointerCancel);
    controls?.removeEventListener?.('start', clearHover);

    grimoiresBtn.removeEventListener('click', onGrimoiresToggle);
    sortCommitsBtn.removeEventListener('click', onSortCommits);
    sortRecentBtn.removeEventListener('click', onSortRecent);
    resetBtn.removeEventListener('click', onResetClick);
    statsBtn.removeEventListener('click', onStatsToggle);
    closeBtn.removeEventListener('click', onCloseClick);
    prevBtn.removeEventListener('click', onPrevClick);
    nextBtn.removeEventListener('click', onNextClick);
    window.removeEventListener('keydown', onKeyDown);
    rootEl.textContent = '';
  }

  return {
    selectIndex,
    clearSelection,
    dispose,
  };
}
