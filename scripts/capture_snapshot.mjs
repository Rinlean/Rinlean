#!/usr/bin/env node
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '../diorama/node_modules/playwright/index.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

const SNAPSHOT_WIDTH = 760;
const SNAPSHOT_HEIGHT = 296;
const MAX_IMAGE_DATA_URI_BYTES = 380_000;
const MIN_TRANSPARENT_RATIO = 0.15;
const MIN_RGB_STD_DEV = 8.0;

const QUALITY_LADDER = [
  { dpr: 2, qualities: [0.9, 0.8, 0.72] },
  { dpr: 1.5, qualities: [0.84] },
  { dpr: 1, qualities: [0.86] },
];

const CHROMIUM_ARGS = [
  '--use-gl=angle',
  '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader',
  '--ignore-gpu-blocklist',
];

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm',
};

function parseArgs(argv) {
  const opts = {
    dist: path.join(REPO_ROOT, 'diorama', 'dist'),
    out: path.join(REPO_ROOT, '.tmp', 'snapshot.json'),
    qaDir: null,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--dist' && i + 1 < argv.length) {
      opts.dist = path.resolve(argv[++i]);
    } else if (arg.startsWith('--dist=')) {
      opts.dist = path.resolve(arg.slice('--dist='.length));
    } else if (arg === '--out' && i + 1 < argv.length) {
      opts.out = path.resolve(argv[++i]);
    } else if (arg.startsWith('--out=')) {
      opts.out = path.resolve(arg.slice('--out='.length));
    } else if (arg === '--qa-dir' && i + 1 < argv.length) {
      opts.qaDir = path.resolve(argv[++i]);
    } else if (arg.startsWith('--qa-dir=')) {
      opts.qaDir = path.resolve(arg.slice('--qa-dir='.length));
    } else if (arg === '--help' || arg === '-h') {
      console.log(
        'Usage: node scripts/capture_snapshot.mjs --dist <dir> --out <snapshot.json> [--qa-dir <dir>]'
      );
      process.exit(0);
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }

  return opts;
}

function startStaticServer(distDir) {
  const rootDir = path.resolve(distDir);
  if (!fs.existsSync(rootDir) || !fs.statSync(rootDir).isDirectory()) {
    throw new Error(`Dist directory does not exist: ${rootDir}`);
  }

  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const rawPath = (req.url || '/').split('?')[0];
      let decodedPath;
      try {
        decodedPath = decodeURIComponent(rawPath);
      } catch {
        res.statusCode = 400;
        res.end('Bad Request');
        return;
      }

      const relPath = decodedPath === '/' ? 'index.html' : decodedPath.replace(/^\/+/, '');
      const filePath = path.resolve(rootDir, relPath);

      if (filePath !== rootDir && !filePath.startsWith(rootDir + path.sep)) {
        res.statusCode = 403;
        res.end('Forbidden');
        return;
      }

      fs.stat(filePath, (statErr, stat) => {
        if (statErr || !stat.isFile()) {
          res.statusCode = 404;
          res.end('Not Found');
          return;
        }
        const ext = path.extname(filePath).toLowerCase();
        res.statusCode = 200;
        res.setHeader('Content-Type', MIME_TYPES[ext] || 'application/octet-stream');
        res.setHeader('Cache-Control', 'no-store');
        const stream = fs.createReadStream(filePath);
        stream.on('error', () => {
          if (!res.headersSent) res.statusCode = 500;
          res.end('Internal Server Error');
        });
        stream.pipe(res);
      });
    });

    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      if (!address || typeof address === 'string') {
        reject(new Error('Failed to bind local static server'));
        return;
      }
      resolve({ server, baseUrl: `http://127.0.0.1:${address.port}` });
    });
  });
}

async function launchBrowser() {
  const attempts = [
    { label: 'bundled-chromium', options: { headless: true, args: CHROMIUM_ARGS } },
    { label: 'msedge', options: { headless: true, channel: 'msedge', args: CHROMIUM_ARGS } },
    { label: 'chrome', options: { headless: true, channel: 'chrome', args: CHROMIUM_ARGS } },
  ];

  const errors = [];
  for (const attempt of attempts) {
    try {
      const browser = await chromium.launch(attempt.options);
      return { browser, label: attempt.label };
    } catch (err) {
      errors.push(`${attempt.label}: ${err?.message || String(err)}`);
    }
  }

  throw new Error(`Could not launch headless Chromium/Edge/Chrome:\n${errors.join('\n')}`);
}

function attachErrorCollectors(page) {
  const errors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      errors.push(`console.error: ${msg.text()}`);
    }
  });
  page.on('pageerror', (err) => {
    errors.push(`pageerror: ${err?.message || String(err)}`);
  });
  page.on('requestfailed', (req) => {
    errors.push(`requestfailed: ${req.url()} (${req.failure()?.errorText || 'unknown'})`);
  });
  return errors;
}

function round2(num) {
  return Math.round(Number(num) * 100) / 100;
}

function normalizeAnchors(rawAnchors) {
  const viewport = {
    width: SNAPSHOT_WIDTH,
    height: SNAPSHOT_HEIGHT,
  };

  const lanterns = (rawAnchors?.lanterns || []).map((item, idx) => ({
    ...(item.id ? { id: item.id } : { id: `lantern-${idx}` }),
    x: round2(item.x),
    y: round2(item.y),
    scale: round2(Number.isFinite(item.scale) ? item.scale : 1.0),
  }));

  const butterflies = (rawAnchors?.butterflies || []).map((item, idx) => ({
    ...(item.id ? { id: item.id } : { id: `butterfly-${idx}` }),
    x: round2(item.x),
    y: round2(item.y),
    scale: round2(Number.isFinite(item.scale) ? item.scale : 0.5),
    angle: round2(Number.isFinite(item.angle) ? item.angle : 0),
    pale: Boolean(item.pale),
    phase: round2(Number.isFinite(item.phase) ? item.phase : (idx * 0.85) % 6.28),
  }));

  const fireflies = (rawAnchors?.fireflies || []).map((item, idx) => ({
    ...(item.id ? { id: item.id } : { id: `firefly-${idx}` }),
    x: round2(item.x),
    y: round2(item.y),
    scale: round2(Number.isFinite(item.scale) ? item.scale : 0.8),
    opacity: round2(Number.isFinite(item.opacity) ? item.opacity : 0.85),
    phase: round2(Number.isFinite(item.phase) ? item.phase : (idx * 1.13) % 6.28),
  }));

  const bookBoxes = (rawAnchors?.bookBoxes || []).map((box, idx) => ({
    stackIndex: Number.isInteger(box.stackIndex) ? box.stackIndex : idx,
    left: round2(box.left),
    top: round2(box.top),
    right: round2(box.right),
    bottom: round2(box.bottom),
  }));

  for (const [kind, list] of [
    ['lantern', lanterns],
    ['butterfly', butterflies],
    ['firefly', fireflies],
  ]) {
    for (const item of list) {
      if (
        !Number.isFinite(item.x) ||
        !Number.isFinite(item.y) ||
        item.x < 0 ||
        item.x > SNAPSHOT_WIDTH ||
        item.y < 0 ||
        item.y > SNAPSHOT_HEIGHT
      ) {
        throw new Error(
          `Projected ${kind} anchor ${item.id} is out of bounds (${item.x}, ${item.y}) for ${SNAPSHOT_WIDTH}x${SNAPSHOT_HEIGHT}`
        );
      }
    }
  }

  return { viewport, lanterns, butterflies, fireflies, bookBoxes };
}

async function captureSnapshotAtDpr(browser, baseUrl, dpr, qualities, captureRawPng) {
  const context = await browser.newContext({
    viewport: { width: SNAPSHOT_WIDTH, height: SNAPSHOT_HEIGHT },
    deviceScaleFactor: dpr,
  });
  const page = await context.newPage();
  const errors = attachErrorCollectors(page);

  try {
    await page.goto(`${baseUrl}/?snapshot=1&t=0`, { waitUntil: 'networkidle', timeout: 30_000 });
    await page.waitForFunction(() => window.__MEADOW_READY__ === true, { timeout: 30_000 });

    if (errors.length > 0) {
      throw new Error(`Errors during snapshot render (dpr=${dpr}):\n${errors.join('\n')}`);
    }

    const result = await page.evaluate(
      ({ targetQualities, includeRawPng }) => {
        const canvas = document.getElementById('diorama-canvas');
        if (!canvas) {
          throw new Error('Missing #diorama-canvas');
        }
        const snap = window.__MEADOW_SNAPSHOT__();

        // Read RGBA pixels via a 2D canvas blit from the preserveDrawingBuffer WebGL canvas
        const probe = document.createElement('canvas');
        probe.width = canvas.width;
        probe.height = canvas.height;
        const ctx = probe.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          throw new Error('Could not create 2D context for pixel validation');
        }
        ctx.clearRect(0, 0, probe.width, probe.height);
        ctx.drawImage(canvas, 0, 0);
        const { data } = ctx.getImageData(0, 0, probe.width, probe.height);

        const totalPixels = probe.width * probe.height;
        let transparentCount = 0;
        let opaqueCount = 0;
        let sum = 0;
        let sumSq = 0;

        for (let i = 0; i < data.length; i += 4) {
          const a = data[i + 3];
          if (a === 0) {
            transparentCount += 1;
          } else if (a > 127) {
            const r = data[i];
            const g = data[i + 1];
            const b = data[i + 2];
            opaqueCount += 1;
            sum += r + g + b;
            sumSq += r * r + g * g + b * b;
          }
        }

        const transparentRatio = totalPixels > 0 ? transparentCount / totalPixels : 0;
        const channelCount = opaqueCount * 3;
        let rgbStdDev = 0;
        if (channelCount > 0) {
          const mean = sum / channelCount;
          const variance = Math.max(0, sumSq / channelCount - mean * mean);
          rgbStdDev = Math.sqrt(variance);
        }

        const encodings = [];
        for (const q of targetQualities) {
          const dataUri = snap.canvasDataUrl('image/webp', q);
          encodings.push({ quality: q, dataUri });
        }

        const rawPngDataUri = includeRawPng ? snap.canvasDataUrl('image/png') : null;

        return {
          clientWidth: canvas.clientWidth,
          clientHeight: canvas.clientHeight,
          pixelWidth: canvas.width,
          pixelHeight: canvas.height,
          anchors: snap.anchors,
          validation: snap.validation,
          transparentRatio,
          opaqueCount,
          rgbStdDev,
          encodings,
          rawPngDataUri,
        };
      },
      { targetQualities: qualities, includeRawPng: captureRawPng }
    );

    if (errors.length > 0) {
      throw new Error(`Errors after snapshot evaluation (dpr=${dpr}):\n${errors.join('\n')}`);
    }

    if (result.clientWidth !== SNAPSHOT_WIDTH || result.clientHeight !== SNAPSHOT_HEIGHT) {
      throw new Error(
        `Unexpected canvas CSS dimensions: ${result.clientWidth}x${result.clientHeight} (expected ${SNAPSHOT_WIDTH}x${SNAPSHOT_HEIGHT})`
      );
    }

    if (!result.validation?.finiteVertices) {
      throw new Error(
        `Scene validation failed: non-finite vertices in ${JSON.stringify(result.validation?.nanMeshes || [])}`
      );
    }

    if (result.transparentRatio < MIN_TRANSPARENT_RATIO) {
      throw new Error(
        `Transparent background ratio too low: ${(result.transparentRatio * 100).toFixed(1)}% (minimum ${MIN_TRANSPARENT_RATIO * 100}%)`
      );
    }

    if (result.opaqueCount === 0 || result.rgbStdDev < MIN_RGB_STD_DEV) {
      throw new Error(
        `Rendered 3D canvas looks flat/blank: opaqueCount=${result.opaqueCount}, rgbStdDev=${result.rgbStdDev.toFixed(2)} (minimum ${MIN_RGB_STD_DEV})`
      );
    }

    return result;
  } finally {
    await context.close();
  }
}

async function waitTwoFrames(page) {
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(resolve));
      })
  );
}

async function captureQaScreenshots(browser, baseUrl, qaDir, rawPngDataUri) {
  fs.mkdirSync(qaDir, { recursive: true });

  if (rawPngDataUri) {
    const prefix = 'data:image/png;base64,';
    if (!rawPngDataUri.startsWith(prefix)) {
      throw new Error('Unexpected raw PNG data URI format');
    }
    const pngBytes = Buffer.from(rawPngDataUri.slice(prefix.length), 'base64');
    fs.writeFileSync(path.join(qaDir, 'snapshot-raw.png'), pngBytes);
  }

  // Desktop 1440x900 live-mode QA views
  const desktopCtx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
  });
  const desktopPage = await desktopCtx.newPage();
  const desktopErrors = attachErrorCollectors(desktopPage);

  try {
    await desktopPage.goto(`${baseUrl}/`, { waitUntil: 'networkidle', timeout: 30_000 });
    await desktopPage.waitForFunction(() => window.__MEADOW_READY__ === true, { timeout: 30_000 });

    await desktopPage.evaluate(() => {
      window.__MEADOW_CONTROL__.freeze(0);
      window.__MEADOW_CONTROL__.resetView();
    });
    await waitTwoFrames(desktopPage);
    await desktopPage.screenshot({ path: path.join(qaDir, 'desktop-hero.png') });

    await desktopPage.evaluate(() => {
      window.__MEADOW_CONTROL__.selectBook(0);
    });
    await waitTwoFrames(desktopPage);
    await desktopPage.screenshot({ path: path.join(qaDir, 'desktop-selected.png') });

    await desktopPage.evaluate(() => {
      window.__MEADOW_CONTROL__.selectOak?.();
    });
    await waitTwoFrames(desktopPage);
    await desktopPage.screenshot({ path: path.join(qaDir, 'desktop-oak.png') });

    await desktopPage.evaluate(() => {
      window.__MEADOW_CONTROL__.selectBook(-1);
      window.__MEADOW_CONTROL__.setCamera(32, 18, 10.5);
    });
    await waitTwoFrames(desktopPage);
    await desktopPage.screenshot({ path: path.join(qaDir, 'desktop-shelf-closeup.png') });

    await desktopPage.evaluate(() => {
      window.__MEADOW_CONTROL__.setCamera(218, 28, 20);
    });
    await waitTwoFrames(desktopPage);
    await desktopPage.screenshot({ path: path.join(qaDir, 'desktop-back.png') });

    await desktopPage.evaluate(() => {
      window.__MEADOW_CONTROL__.setCamera(38, 58, 20);
    });
    await waitTwoFrames(desktopPage);
    await desktopPage.screenshot({ path: path.join(qaDir, 'desktop-high.png') });

    if (desktopErrors.length > 0) {
      throw new Error(`Errors during desktop QA capture:\n${desktopErrors.join('\n')}`);
    }
  } finally {
    await desktopCtx.close();
  }

  // Mobile 390x844 live-mode QA view
  const mobileCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  });
  const mobilePage = await mobileCtx.newPage();
  const mobileErrors = attachErrorCollectors(mobilePage);

  try {
    await mobilePage.goto(`${baseUrl}/`, { waitUntil: 'networkidle', timeout: 30_000 });
    await mobilePage.waitForFunction(() => window.__MEADOW_READY__ === true, { timeout: 30_000 });

    await mobilePage.evaluate(() => {
      window.__MEADOW_CONTROL__.freeze(0);
      window.__MEADOW_CONTROL__.resetView();
    });
    await waitTwoFrames(mobilePage);
    await mobilePage.screenshot({ path: path.join(qaDir, 'mobile-hero.png') });

    if (mobileErrors.length > 0) {
      throw new Error(`Errors during mobile QA capture:\n${mobileErrors.join('\n')}`);
    }
  } finally {
    await mobileCtx.close();
  }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const { server, baseUrl } = await startStaticServer(opts.dist);
  let browser = null;

  try {
    const launched = await launchBrowser();
    browser = launched.browser;
    console.log(`Launched headless browser via ${launched.label}`);

    let chosen = null;
    let rawPngDataUri = null;

    for (const tier of QUALITY_LADDER) {
      const needRawPng = Boolean(opts.qaDir) && !rawPngDataUri;
      const tierResult = await captureSnapshotAtDpr(
        browser,
        baseUrl,
        tier.dpr,
        tier.qualities,
        needRawPng
      );

      if (needRawPng && tierResult.rawPngDataUri) {
        rawPngDataUri = tierResult.rawPngDataUri;
      }

      for (const enc of tierResult.encodings) {
        if (!enc.dataUri.startsWith('data:image/webp;base64,')) {
          throw new Error(
            `Browser canvas.toDataURL('image/webp') did not return WebP data URI (got prefix: ${enc.dataUri.slice(0, 32)})`
          );
        }
        if (enc.dataUri.length < MAX_IMAGE_DATA_URI_BYTES) {
          chosen = {
            dpr: tier.dpr,
            quality: enc.quality,
            imageDataUri: enc.dataUri,
            anchors: normalizeAnchors(tierResult.anchors),
            validation: tierResult.validation,
            transparentRatio: tierResult.transparentRatio,
            rgbStdDev: tierResult.rgbStdDev,
          };
          break;
        }
      }

      if (chosen) break;
    }

    if (!chosen) {
      throw new Error(
        `Snapshot WebP data URI exceeded ${MAX_IMAGE_DATA_URI_BYTES} bytes at every (dpr, quality) tier`
      );
    }

    const payload = {
      schema_version: 1,
      width: SNAPSHOT_WIDTH,
      height: SNAPSHOT_HEIGHT,
      dpr: chosen.dpr,
      quality: chosen.quality,
      imageDataUri: chosen.imageDataUri,
      anchors: chosen.anchors,
      qaMetrics: {
        meshCount: chosen.validation.meshCount,
        bookCount: chosen.validation.bookCount,
        finiteVertices: Boolean(chosen.validation.finiteVertices),
        transparentRatio: Number(chosen.transparentRatio.toFixed(4)),
        rgbStdDev: Number(chosen.rgbStdDev.toFixed(2)),
        imageBytes: chosen.imageDataUri.length,
      },
    };

    fs.mkdirSync(path.dirname(opts.out), { recursive: true });
    fs.writeFileSync(opts.out, JSON.stringify(payload, null, 2) + '\n', 'utf-8');

    console.log(
      `Snapshot written to ${opts.out} | dpr=${payload.dpr} quality=${payload.quality} ` +
        `imageBytes=${payload.qaMetrics.imageBytes} transparentRatio=${payload.qaMetrics.transparentRatio} ` +
        `rgbStdDev=${payload.qaMetrics.rgbStdDev} meshes=${payload.qaMetrics.meshCount} books=${payload.qaMetrics.bookCount} ` +
        `anchors(L=${payload.anchors.lanterns.length},B=${payload.anchors.butterflies.length},F=${payload.anchors.fireflies.length})`
    );

    if (opts.qaDir) {
      await captureQaScreenshots(browser, baseUrl, opts.qaDir, rawPngDataUri);
      console.log(`QA screenshots written to ${opts.qaDir}`);
    }
  } finally {
    if (browser) {
      await browser.close();
    }
    await new Promise((resolve) => server.close(resolve));
  }
}

main().catch((err) => {
  console.error(err?.stack || String(err));
  process.exit(1);
});
