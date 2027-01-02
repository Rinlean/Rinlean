import './style.css';
import * as THREE from 'three';

import { createStrokedToon } from './core/stroked-toon.js';
import { createCameraRig } from './core/camera.js';
import { buildMeadowScene } from './scene/buildScene.js';
import { createInspector } from './ui/inspector.js';

function showLoadError(errorEl, message) {
  if (!errorEl) return;
  errorEl.textContent = message;
  errorEl.hidden = false;
}

function getViewportSize(canvas) {
  return {
    width: Math.max(1, canvas.clientWidth || window.innerWidth || 760),
    height: Math.max(1, canvas.clientHeight || window.innerHeight || 296),
  };
}

function resolveSafeStatsUrl(rawStats) {
  if (typeof rawStats !== 'string' || !rawStats.trim()) {
    return './stats.json';
  }
  try {
    const resolved = new URL(rawStats.trim(), window.location.href);
    if (
      resolved.origin === window.location.origin &&
      (resolved.protocol === 'http:' || resolved.protocol === 'https:')
    ) {
      return resolved.href;
    }
  } catch {
    return './stats.json';
  }
  return './stats.json';
}

async function init() {
  const params = new URLSearchParams(window.location.search);
  const snapshot = params.get('snapshot') === '1';
  const parsedTime = params.has('t') ? Number(params.get('t')) : NaN;
  let frozenTime = Number.isFinite(parsedTime) ? parsedTime : (snapshot ? 0 : null);
  const statsUrl = resolveSafeStatsUrl(params.get('stats'));

  if (snapshot) {
    document.documentElement.classList.add('snapshot-mode');
    document.body.classList.add('snapshot-mode');
  }

  const canvas = document.getElementById('diorama-canvas');
  const hudEl = document.getElementById('hud');
  const errorEl = document.getElementById('load-error');

  if (!canvas) {
    throw new Error('Missing #diorama-canvas element');
  }

  let stats;
  try {
    const response = await fetch(statsUrl, { cache: 'no-store' });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} ${response.statusText}`);
    }
    stats = await response.json();
  } catch (err) {
    console.error('Failed to load meadow stats:', err);
    showLoadError(
      errorEl,
      'Could not load repository stats for the meadow diorama. Please try refreshing the page.'
    );
    return;
  }

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true,
  });

  const look = createStrokedToon(renderer, {
    dpr: Math.min(2, window.devicePixelRatio || 1),
  });

  const initialSize = getViewportSize(canvas);
  renderer.setSize(initialSize.width, initialSize.height, false);

  const meadow = await buildMeadowScene(look, stats, {
    snapshotMode: snapshot,
    loadModels: true,
    baseUrl: './models/',
  });

  const cameraRig = createCameraRig(canvas, {
    width: initialSize.width,
    height: initialSize.height,
    interactive: !snapshot,
    snapshot,
  });

  const motionQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  let reducedMotion = Boolean(motionQuery?.matches);
  motionQuery?.addEventListener?.('change', (event) => {
    reducedMotion = event.matches;
  });

  let inspector = null;
  let rafId = 0;

  if (snapshot) {
    meadow.update(frozenTime ?? 0, true);
    cameraRig.resetView();
    look.render(meadow.scene, cameraRig.camera);
  } else {
    inspector = createInspector({
      canvas,
      camera: cameraRig.camera,
      controls: cameraRig.controls,
      grimoires: meadow.grimoires,
      oakEntry: meadow.landmarks.oakEntry,
      stats,
      onResetView: () => cameraRig.resetView(),
      onFocusBook: (entry) => {
        if (!entry) {
          cameraRig.clearFocus();
          return;
        }
        const focusY = entry.focusHeight ?? ((entry.baseY ?? entry.group.position.y) + (entry.bookHeight ?? 0.12) * 0.5);
        cameraRig.focusPoint({
          x: entry.baseX ?? entry.group.position.x,
          y: focusY,
          z: entry.baseZ ?? entry.group.position.z,
        });
      },
      rootEl: hudEl,
    });

    const startMs = performance.now();
    let lastFrameMs = startMs;
    const renderFrame = (nowMs) => {
      const dt = Math.max(0, Math.min(0.1, (nowMs - lastFrameMs) * 0.001));
      lastFrameMs = nowMs;
      const isStatic = reducedMotion || frozenTime !== null;
      cameraRig.update(dt, isStatic);
      const t = frozenTime !== null ? frozenTime : (nowMs - startMs) * 0.001;
      meadow.update(t, isStatic);
      look.render(meadow.scene, cameraRig.camera);
      rafId = window.requestAnimationFrame(renderFrame);
    };

    // Render initial frame synchronously before marking ready
    meadow.update(frozenTime ?? 0, reducedMotion || frozenTime !== null);
    look.render(meadow.scene, cameraRig.camera);
    rafId = window.requestAnimationFrame(renderFrame);
  }

  const handleResize = () => {
    const size = getViewportSize(canvas);
    renderer.setSize(size.width, size.height, false);
    cameraRig.resize(size.width, size.height);
    if (snapshot || frozenTime !== null) {
      look.render(meadow.scene, cameraRig.camera);
    }
  };
  window.addEventListener('resize', handleResize);

  const initialValidation = meadow.validateScene();
  if (!initialValidation.finiteVertices) {
    console.warn('Meadow scene validation reported non-finite meshes:', initialValidation.nanMeshes);
  }

  const snapshotFn = () => {
    const size = getViewportSize(canvas);
    look.render(meadow.scene, cameraRig.camera);
    return {
      anchors: meadow.extractSnapshotAnchors(cameraRig.camera, size.width, size.height),
      validation: meadow.validateScene(),
      canvasDataUrl: (mime = 'image/webp', quality = 0.9) => canvas.toDataURL(mime, quality),
      statsSummary: stats.totals,
    };
  };

  window.__MEADOW_SNAPSHOT__ = snapshotFn;
  window.__DIORAMA_SNAPSHOT__ = snapshotFn;
  window.__MEADOW_CONTROL__ = {
    freeze(t = 0) {
      const nextT = Number(t);
      frozenTime = Number.isFinite(nextT) ? nextT : 0;
      meadow.update(frozenTime, true);
      look.render(meadow.scene, cameraRig.camera);
    },
    setCamera(azimuthDeg, elevationDeg, distance) {
      cameraRig.setSpherical(azimuthDeg, elevationDeg, distance);
      look.render(meadow.scene, cameraRig.camera);
    },
    resetView() {
      cameraRig.resetView();
      look.render(meadow.scene, cameraRig.camera);
    },
    selectOak() {
      if (inspector) {
        inspector.selectOak();
      } else {
        meadow.landmarks.oakEntry?.setSelected?.(true);
      }
      if (frozenTime !== null) {
        meadow.update(frozenTime, true);
        cameraRig.update(0, true);
      }
      look.render(meadow.scene, cameraRig.camera);
    },
    selectBook(index) {
      if (inspector) {
        if (
          index === null ||
          index === undefined ||
          Number.isNaN(Number(index)) ||
          Number(index) < 0
        ) {
          inspector.clearSelection();
        } else {
          inspector.selectIndex(Number(index));
        }
      } else {
        const entries = meadow.grimoires.bookEntries;
        for (const entry of entries) {
          entry.setSelected(false);
        }
        if (
          entries.length > 0 &&
          index !== null &&
          index !== undefined &&
          Number.isFinite(Number(index)) &&
          Number(index) >= 0
        ) {
          const idx = ((Math.trunc(Number(index)) % entries.length) + entries.length) % entries.length;
          entries[idx].setSelected(true, { immediate: true });
        }
      }
      if (frozenTime !== null) {
        meadow.update(frozenTime, true);
        cameraRig.update(0, true);
      }
      look.render(meadow.scene, cameraRig.camera);
    },
  };

  window.addEventListener(
    'beforeunload',
    () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      inspector?.dispose();
      cameraRig.dispose();
      meadow.dispose();
      look.dispose();
      renderer.dispose();
    },
    { once: true }
  );

  window.__MEADOW_READY__ = true;
}

init().catch((err) => {
  console.error('Grimoire Meadow initialization error:', err);
  const errorEl = document.getElementById('load-error');
  showLoadError(
    errorEl,
    'Could not initialize the 3D meadow diorama. Please verify WebGL is enabled and try again.'
  );
});
