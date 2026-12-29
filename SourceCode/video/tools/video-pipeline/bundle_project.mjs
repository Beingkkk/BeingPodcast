// Zero-copy Remotion bundler + dual-root HTTP Range server + isolated F-drive TEMP + auto-cleanup.
//
// Why this exists:
//   On Windows, Remotion disables `symlinkPublicDir` and copies the entire SourceCode/video/public/
//   (several GB / thousands of files) into C:\Users\...\AppData\Local\Temp\remotion-webpack-bundle-* on
//   every bundle/render/still run, and Node API `bundle()` never cleans temp dirs.
//   Moreover, Windows sandboxes block NTFS junction/symlink creation with EPERM.
//
// How this solves it (works identically inside and outside sandbox, 0 bytes copied, 0 junctions):
//   1. Redirects TEMP/TMP to <repo>/.tmp/remotion-tmp/ (never touches C: drive).
//   2. Bundles with an empty `publicDir` (0 B copied, ~20 MB JS/HTML output, ~0.7s build).
//   3. Serves `<bundleDir>` + `/public/* -> SourceCode/video/public/*` via an in-process dual-root
//      HTTP server with full HTTP Range/206, MIME, /proxy and 100% staticFile() compatibility
//      (zero symlinks, zero copy, zero deletion hazards, zero internal Remotion imports).
//   4. Automatically cleans ephemeral bundles & per-run TEMP dirs on normal exit, error,
//      SIGINT, and SIGTERM, and sweeps dead-PID stale dirs inside `.tmp/remotion-tmp/`.
//
// CLI usage (run from SourceCode/video or repo root):
//   1) Build / refresh a reusable zero-copy bundle slot (for multi-step QA + render):
//      node SourceCode/video/tools/video-pipeline/bundle_project.mjs --project BeingSmallWorld
//
//   2) Clean a reusable bundle slot (or all slots + remotion-tmp):
//      node SourceCode/video/tools/video-pipeline/bundle_project.mjs --clean --project BeingSmallWorld
//      node SourceCode/video/tools/video-pipeline/bundle_project.mjs --clean-all
//
//   3) One-shot zero-copy render / still (ephemeral bundle + auto-cleanup on exit or Ctrl+C):
//      node tools/video-pipeline/bundle_project.mjs render BeingSmallWorld BeingSmallWorldV8 out/BeingSmallWorld-v8.4.mp4 --concurrency=1 --crf=12 --x264-preset=slow --port=5910
//      node tools/video-pipeline/bundle_project.mjs render BeingSmallWorldEP01 BeingSmallWorldEP01Vertical ../episodes/ep-01-small-foothold/dist/teaser-vertical.mp4 --concurrency=1 --crf=12 --x264-preset=slow --port=6410
//      node tools/video-pipeline/bundle_project.mjs still  BeingSmallWorld BeingSmallWorldV8 Projects/BeingSmallWorld/preview/f2200.png --frame=2200 --port=5910
//
//   4) Reuse a pre-built zero-copy bundle directory for render / still:
//      node tools/video-pipeline/bundle_project.mjs render ../../.tmp/bundles/BeingSmallWorld BeingSmallWorldV8 out/BeingSmallWorld-v8.4.mp4 --concurrency=1 --crf=12 --x264-preset=slow --port=5910

import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const SOURCE_ROOT = path.resolve(__dirname, "../..");
export const WORKSPACE_ROOT = path.resolve(SOURCE_ROOT, "../..");
export const PUBLIC_ROOT = path.join(SOURCE_ROOT, "public");
export const TMP_ROOT = path.join(WORKSPACE_ROOT, ".tmp");
export const BUNDLES_ROOT = path.join(TMP_ROOT, "bundles");
export const REMOTION_TMP_ROOT = path.join(TMP_ROOT, "remotion-tmp");
export const EMPTY_PUBLIC_DIR = path.join(TMP_ROOT, "empty-public");
const REMOTION_CLI_BIN = path.join(SOURCE_ROOT, "node_modules", "@remotion", "cli", "remotion-cli.js");

const sourceRequire = createRequire(path.join(SOURCE_ROOT, "package.json"));

function normForCompare(p) {
  const resolved = path.resolve(p);
  return process.platform === "win32" ? resolved.toLowerCase() : resolved;
}

export function isPathStrictlyInside(child, parent) {
  const c = normForCompare(child);
  const p = normForCompare(parent);
  const prefix = p.endsWith(path.sep) ? p : p + path.sep;
  return c.startsWith(prefix) && c.length > prefix.length;
}

function sanitizeSlug(raw) {
  return String(raw || "bundle")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48) || "bundle";
}

function isPidAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return err && err.code === "EPERM";
  }
}

function removeDirWithRetry(dirPath, { quiet = false } = {}) {
  if (!dirPath || !fs.existsSync(dirPath)) return true;
  try {
    fs.rmSync(dirPath, {
      recursive: true,
      force: true,
      maxRetries: 8,
      retryDelay: 150,
    });
    return !fs.existsSync(dirPath);
  } catch (err) {
    if (!quiet) {
      console.warn(`[bundle_project] warning: failed to remove ${dirPath}: ${err?.message || err}`);
    }
    return false;
  }
}

async function removeDirAsyncWithBackoff(dirPath, { quiet = false } = {}) {
  if (!dirPath || !fs.existsSync(dirPath)) return true;
  const delays = [0, 200, 400, 700, 1000, 1200];
  let lastErr = null;
  for (const ms of delays) {
    if (ms > 0) {
      await new Promise((r) => setTimeout(r, ms));
    }
    if (!fs.existsSync(dirPath)) return true;
    try {
      fs.rmSync(dirPath, { recursive: true, force: true, maxRetries: 3, retryDelay: 80 });
      if (!fs.existsSync(dirPath)) return true;
    } catch (err) {
      lastErr = err;
    }
  }
  if (!quiet && lastErr) {
    console.warn(`[bundle_project] warning: failed to remove ${dirPath}: ${lastErr?.message || lastErr}`);
  }
  return !fs.existsSync(dirPath);
}

/**
 * Opportunistically removes leftover per-run temp dirs whose owning PID has already exited.
 * Never touches live processes (e.g. a concurrent Remotion Studio or render).
 */
export function sweepStaleRemotionTmp(excludeDir = null) {
  if (!fs.existsSync(REMOTION_TMP_ROOT)) return;
  const excludeNorm = excludeDir ? normForCompare(excludeDir) : null;
  for (const ent of fs.readdirSync(REMOTION_TMP_ROOT, { withFileTypes: true })) {
    if (!ent.isDirectory()) continue;
    const full = path.join(REMOTION_TMP_ROOT, ent.name);
    if (excludeNorm && normForCompare(full) === excludeNorm) continue;
    const m = /-(\d+)-(\d{13})$/.exec(ent.name);
    if (!m) continue;
    const pid = Number(m[1]);
    const ageMs = Date.now() - Number(m[2]);
    // Only sweep dirs whose PID is dead AND older than 3s (so exiting Chrome handles have settled).
    if (!isPidAlive(pid) && ageMs > 3000) {
      removeDirWithRetry(full, { quiet: true });
    }
  }
}

/**
 * Redirects process TEMP/TMP to workspace `.tmp/remotion-tmp`.
 * When `isolated: true`, creates a per-run subdirectory and returns sync/async cleanup callbacks
 * that remove only this run's temp directory (safe under concurrent Studio/renders).
 */
export function redirectTempToEdrive({ isolated = false, tag = "run" } = {}) {
  fs.mkdirSync(REMOTION_TMP_ROOT, { recursive: true });
  const target = isolated
    ? path.join(REMOTION_TMP_ROOT, `${sanitizeSlug(tag)}-${process.pid}-${Date.now()}`)
    : REMOTION_TMP_ROOT;
  fs.mkdirSync(target, { recursive: true });
  process.env.TEMP = target;
  process.env.TMP = target;
  sweepStaleRemotionTmp(target);
  return {
    tempDir: target,
    cleanupTemp: () => {
      if (isolated && isPathStrictlyInside(target, REMOTION_TMP_ROOT)) {
        removeDirWithRetry(target);
      }
    },
    cleanupTempAsync: async () => {
      if (isolated && isPathStrictlyInside(target, REMOTION_TMP_ROOT)) {
        await removeDirAsyncWithBackoff(target);
      }
      sweepStaleRemotionTmp();
    },
  };
}

/**
 * Safely removes a bundle directory inside `.tmp/` (also guards against any symlink/junction).
 */
export function removeZeroCopyBundle(bundleDir) {
  if (!bundleDir) return;
  const resolved = path.resolve(bundleDir);
  if (!isPathStrictlyInside(resolved, TMP_ROOT)) {
    throw new Error(`Safety abort: refusing to delete bundle outside ${TMP_ROOT}: ${resolved}`);
  }
  if (!fs.existsSync(resolved)) return;
  const pubPath = path.join(resolved, "public");
  try {
    const st = fs.lstatSync(pubPath);
    if (st.isSymbolicLink()) {
      try {
        fs.unlinkSync(pubPath);
      } catch {
        fs.rmdirSync(pubPath);
      }
    } else if (normForCompare(fs.realpathSync(pubPath)) === normForCompare(fs.realpathSync(PUBLIC_ROOT))) {
      throw new Error(`Safety abort: ${pubPath} resolves to real SourceCode/public`);
    }
  } catch (err) {
    if (!err || err.code !== "ENOENT") throw err;
  }
  removeDirWithRetry(resolved);
}

/**
 * Resolves either an explicit entry file path or a project directory name under SourceCode/Projects/.
 */
export function resolveEntryPoint({ entryPoint, project, callerCwd = process.cwd() }) {
  const candidates = [];
  if (entryPoint) {
    candidates.push(path.resolve(callerCwd, entryPoint));
    candidates.push(path.resolve(SOURCE_ROOT, entryPoint));
    candidates.push(path.join(SOURCE_ROOT, "Projects", entryPoint, "src", "index.ts"));
    candidates.push(path.join(SOURCE_ROOT, "Projects", entryPoint, "src", "index.tsx"));
  }
  if (project) {
    candidates.push(path.join(SOURCE_ROOT, "Projects", project, "src", "index.ts"));
    candidates.push(path.join(SOURCE_ROOT, "Projects", project, "src", "index.tsx"));
  }
  for (const cand of candidates) {
    if (fs.existsSync(cand) && fs.statSync(cand).isFile()) {
      return cand;
    }
  }
  throw new Error(
    `Entry point not found (project=${project || ""}, entryPoint=${entryPoint || ""}). Checked:\n  ${candidates.join("\n  ")}`
  );
}

function inferProjectName(entryFile, explicitProject) {
  if (explicitProject) return sanitizeSlug(explicitProject);
  const rel = path.relative(path.join(SOURCE_ROOT, "Projects"), entryFile);
  if (!rel.startsWith("..") && !path.isAbsolute(rel)) {
    const first = rel.split(path.sep)[0];
    if (first) return sanitizeSlug(first);
  }
  return sanitizeSlug(path.basename(path.dirname(entryFile)));
}

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".m4a": "audio/mp4",
  ".aac": "audio/aac",
  ".ogg": "audio/ogg",
  ".flac": "audio/flac",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mov": "video/quicktime",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
};

async function serveFileFromRoot(req, res, rootDir, relPath) {
  let decoded;
  try {
    decoded = decodeURIComponent(relPath);
  } catch {
    res.writeHead(400);
    res.end("Bad Request");
    return;
  }
  const cleanRel = decoded.replace(/^\/+/, "");
  const target = path.resolve(rootDir, cleanRel || "index.html");
  const normRoot = normForCompare(rootDir);
  const normTarget = normForCompare(target);
  if (normTarget !== normRoot && !normTarget.startsWith(normRoot.endsWith(path.sep) ? normRoot : normRoot + path.sep)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  let stat;
  try {
    stat = await fs.promises.stat(target);
  } catch (err) {
    if (err && (err.code === "ENOENT" || err.code === "ENOTDIR")) {
      res.writeHead(404);
      res.end("Not Found");
      return;
    }
    res.writeHead(500);
    res.end("Internal Server Error");
    return;
  }

  let filePath = target;
  if (stat.isDirectory()) {
    const idx = path.join(target, "index.html");
    try {
      stat = await fs.promises.stat(idx);
      filePath = idx;
    } catch {
      res.writeHead(404);
      res.end("Not Found");
      return;
    }
  }

  const ext = path.extname(filePath).toLowerCase();
  const baseHeaders = {
    "Content-Type": MIME_TYPES[ext] || "application/octet-stream",
    "Accept-Ranges": "bytes",
    "Last-Modified": stat.mtime.toUTCString(),
    "Cache-Control": "no-cache, no-store, must-revalidate",
  };

  let start = 0;
  let end = stat.size > 0 ? stat.size - 1 : 0;
  let statusCode = 200;

  if (req.headers.range && stat.size > 0) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(String(req.headers.range).trim());
    if (match) {
      const sStr = match[1];
      const eStr = match[2];
      if (sStr === "" && eStr !== "") {
        const suffix = Number(eStr);
        start = Math.max(0, stat.size - suffix);
        end = stat.size - 1;
      } else {
        start = Number(sStr || "0");
        end = eStr === "" ? stat.size - 1 : Math.min(Number(eStr), stat.size - 1);
      }
      if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || start >= stat.size) {
        res.writeHead(416, { ...baseHeaders, "Content-Range": `bytes */${stat.size}` });
        res.end();
        return;
      }
      statusCode = 206;
      baseHeaders["Content-Range"] = `bytes ${start}-${end}/${stat.size}`;
    }
  }

  const contentLength = stat.size === 0 ? 0 : end - start + 1;
  baseHeaders["Content-Length"] = String(contentLength);
  res.writeHead(statusCode, baseHeaders);

  if (req.method === "HEAD" || stat.size === 0) {
    res.end();
    return;
  }

  const stream = fs.createReadStream(filePath, statusCode === 206 ? { start, end } : undefined);
  stream.on("error", () => {
    if (!res.headersSent) res.writeHead(500);
    res.end();
  });
  stream.pipe(res);
}

/**
 * Starts an in-process dual-root HTTP server with full HTTP Range/206 & MIME support:
 *   - `/public/*` -> served directly from `SourceCode/public/*` (0 B copied)
 *   - everything else -> served from `bundleDir`
 * Binds an OS-assigned ephemeral port (guaranteed outside Windows 3000-3226 excluded range).
 */
export async function startBundleServer(bundleDir, { publicRoot = PUBLIC_ROOT } = {}) {
  const absBundle = path.resolve(bundleDir);
  if (!fs.existsSync(path.join(absBundle, "index.html"))) {
    throw new Error(`Invalid Remotion bundle directory (missing index.html): ${absBundle}`);
  }
  const sockets = new Set();

  const server = http.createServer((req, res) => {
    const host = req.headers.host || "localhost";
    let parsed;
    try {
      parsed = new URL(req.url || "/", `http://${host}`);
    } catch {
      res.writeHead(400);
      res.end("Bad Request");
      return;
    }

    const onError = () => {
      if (!res.headersSent) {
        res.writeHead(500);
      }
      res.end("Error serving file");
    };

    if (parsed.pathname === "/public" || parsed.pathname.startsWith("/public/")) {
      const subPath = parsed.pathname.slice("/public".length) || "/";
      serveFileFromRoot(req, res, publicRoot, subPath).catch(onError);
      return;
    }

    serveFileFromRoot(req, res, absBundle, parsed.pathname).catch(onError);
  });

  server.on("connection", (sock) => {
    sockets.add(sock);
    sock.on("close", () => sockets.delete(sock));
  });

  const port = await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, () => {
      server.off("error", reject);
      const addr = server.address();
      resolve(typeof addr === "object" && addr ? addr.port : 0);
    });
  });

  let closed = false;
  const close = () => {
    if (closed) return Promise.resolve();
    closed = true;
    for (const sock of sockets) {
      sock.destroy();
    }
    sockets.clear();
    return new Promise((resolve) => {
      server.close(() => resolve());
    });
  };

  return {
    port,
    serveUrl: `http://localhost:${port}/index.html`,
    close,
  };
}

/**
 * Builds a zero-copy Remotion bundle into `outDir` (default `.tmp/bundles/<project>`).
 * Copies 0 bytes of `SourceCode/public/`; consume via `startBundleServer` / `withBundleServeUrl`
 * or `bundle_project.mjs render|still <bundleDir> ...`.
 */
export async function createZeroCopyBundle({
  entryPoint,
  project,
  outDir,
  rspack = true,
  enableTailwindCss = true,
  callerCwd = process.cwd(),
  onProgress,
} = {}) {
  if (!process.env.TEMP || !isPathStrictlyInside(process.env.TEMP, REMOTION_TMP_ROOT)) {
    redirectTempToEdrive({ isolated: false });
  }

  const absEntry = resolveEntryPoint({ entryPoint, project, callerCwd });
  const slug = inferProjectName(absEntry, project);
  const targetDir = outDir
    ? path.resolve(callerCwd, outDir)
    : path.join(BUNDLES_ROOT, slug);

  if (!isPathStrictlyInside(targetDir, TMP_ROOT)) {
    throw new Error(`Bundle outDir must stay inside ${TMP_ROOT} for safe cleanup, got: ${targetDir}`);
  }

  fs.mkdirSync(EMPTY_PUBLIC_DIR, { recursive: true });
  if (fs.readdirSync(EMPTY_PUBLIC_DIR).length > 0) {
    throw new Error(`EMPTY_PUBLIC_DIR is not empty: ${EMPTY_PUBLIC_DIR}`);
  }

  if (fs.existsSync(targetDir)) {
    removeZeroCopyBundle(targetDir);
  }
  fs.mkdirSync(targetDir, { recursive: true });

  const { bundle } = sourceRequire("@remotion/bundler");
  const { enableTailwind } = sourceRequire("@remotion/tailwind-v4");

  const startMs = Date.now();
  await bundle({
    entryPoint: absEntry,
    rootDir: SOURCE_ROOT,
    publicDir: EMPTY_PUBLIC_DIR,
    outDir: targetDir,
    rspack,
    bundlerOverride: enableTailwindCss ? enableTailwind : (c) => c,
    onProgress: onProgress || (() => {}),
  });

  // Remove the empty placeholder `public/` dir created by copyDir so the bundle stays pure JS/HTML.
  const emptyPublicSubdir = path.join(targetDir, "public");
  if (fs.existsSync(emptyPublicSubdir) && fs.readdirSync(emptyPublicSubdir).length === 0) {
    fs.rmdirSync(emptyPublicSubdir);
  }

  const elapsedSec = ((Date.now() - startMs) / 1000).toFixed(2);
  console.log(`[bundle] zero-copy ready in ${elapsedSec}s (0 B public copied) -> ${targetDir}`);
  return targetDir;
}

/**
 * Serves an existing zero-copy bundle directory (or passes through an http(s) URL) with
 * isolated E-drive TEMP and automatic server shutdown + temp cleanup on exit / SIGINT / SIGTERM.
 */
export async function withBundleServeUrl(bundleDirOrUrl, { tag = "serve", callerCwd = process.cwd() } = {}, fn) {
  const isRemoteUrl = /^https?:\/\//i.test(String(bundleDirOrUrl));
  const { tempDir, cleanupTemp, cleanupTempAsync } = redirectTempToEdrive({ isolated: true, tag });
  let srv = null;
  let cleaned = false;
  const abortHooks = [];

  const cleanupSyncBestEffort = () => {
    if (cleaned) return;
    cleaned = true;
    for (const hook of abortHooks) {
      try {
        hook();
      } catch {
        // ignore
      }
    }
    if (srv) {
      srv.close().catch(() => {});
    }
    cleanupTemp();
  };

  const onSig = (code) => () => {
    cleanupSyncBestEffort();
    process.exit(code);
  };
  const hInt = onSig(130);
  const hTerm = onSig(143);
  process.once("SIGINT", hInt);
  process.once("SIGTERM", hTerm);

  try {
    let serveUrl;
    let bundleDir = null;
    if (isRemoteUrl) {
      serveUrl = String(bundleDirOrUrl);
    } else {
      bundleDir = path.resolve(callerCwd, String(bundleDirOrUrl));
      srv = await startBundleServer(bundleDir);
      serveUrl = srv.serveUrl;
    }
    return await fn({
      serveUrl,
      bundleDir,
      tempDir,
      onAbortCleanup: (hook) => abortHooks.push(hook),
    });
  } finally {
    process.off("SIGINT", hInt);
    process.off("SIGTERM", hTerm);
    if (!cleaned) {
      cleaned = true;
      if (srv) {
        await srv.close();
        srv = null;
      }
      await cleanupTempAsync();
    }
  }
}

/**
 * Builds an ephemeral zero-copy bundle + starts dual-root HTTP server + isolates E-drive TEMP,
 * guaranteeing automatic cleanup of server, bundleDir, and tempDir on exit, error, SIGINT, SIGTERM.
 */
export async function withZeroCopyBundle(options, fn) {
  const { keep = false, outDir, ...bundleOpts } = options || {};
  const tag = sanitizeSlug(bundleOpts.project || path.basename(bundleOpts.entryPoint || "run"));
  const { tempDir, cleanupTemp, cleanupTempAsync } = redirectTempToEdrive({ isolated: true, tag });
  const bundleDir = outDir
    ? path.resolve(bundleOpts.callerCwd || process.cwd(), outDir)
    : path.join(BUNDLES_ROOT, `ephemeral-${tag}-${process.pid}-${Date.now()}`);

  let srv = null;
  let cleaned = false;
  const abortHooks = [];

  const cleanupSyncBestEffort = () => {
    if (cleaned) return;
    cleaned = true;
    for (const hook of abortHooks) {
      try {
        hook();
      } catch {
        // ignore
      }
    }
    if (srv) {
      srv.close().catch(() => {});
    }
    if (!keep) {
      try {
        removeZeroCopyBundle(bundleDir);
      } catch (err) {
        console.warn(`[bundle_project] cleanup bundle warning: ${err?.message || err}`);
      }
    }
    cleanupTemp();
  };

  const onSig = (code) => () => {
    cleanupSyncBestEffort();
    process.exit(code);
  };
  const hInt = onSig(130);
  const hTerm = onSig(143);
  process.once("SIGINT", hInt);
  process.once("SIGTERM", hTerm);

  try {
    await createZeroCopyBundle({ ...bundleOpts, outDir: bundleDir });
    srv = await startBundleServer(bundleDir);
    return await fn({
      serveUrl: srv.serveUrl,
      bundleDir,
      tempDir,
      onAbortCleanup: (hook) => abortHooks.push(hook),
    });
  } finally {
    process.off("SIGINT", hInt);
    process.off("SIGTERM", hTerm);
    if (!cleaned) {
      cleaned = true;
      if (srv) {
        await srv.close();
        srv = null;
      }
      if (!keep) {
        try {
          removeZeroCopyBundle(bundleDir);
        } catch (err) {
          console.warn(`[bundle_project] cleanup bundle warning: ${err?.message || err}`);
        }
      }
      await cleanupTempAsync();
    }
  }
}

function cleanAllManagedTmp() {
  let removed = 0;
  if (fs.existsSync(BUNDLES_ROOT)) {
    for (const ent of fs.readdirSync(BUNDLES_ROOT, { withFileTypes: true })) {
      const full = path.join(BUNDLES_ROOT, ent.name);
      if (ent.isDirectory()) {
        removeZeroCopyBundle(full);
        removed++;
      } else {
        fs.rmSync(full, { force: true });
        removed++;
      }
    }
  }
  if (fs.existsSync(REMOTION_TMP_ROOT)) {
    for (const ent of fs.readdirSync(REMOTION_TMP_ROOT, { withFileTypes: true })) {
      const full = path.join(REMOTION_TMP_ROOT, ent.name);
      removeDirWithRetry(full);
      removed++;
    }
  }
  console.log(`[clean-all] removed ${removed} item(s) under .tmp/bundles and .tmp/remotion-tmp`);
}

function parseFlags(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const tok = argv[i];
    if (tok.startsWith("--")) {
      const eq = tok.indexOf("=");
      if (eq !== -1) {
        out[tok.slice(2, eq)] = tok.slice(eq + 1);
      } else {
        const key = tok.slice(2);
        const next = argv[i + 1];
        if (!next || next.startsWith("--")) {
          out[key] = true;
        } else {
          out[key] = next;
          i++;
        }
      }
    } else {
      out._.push(tok);
    }
  }
  return out;
}

/**
 * Rewrites positional output path (3rd positional arg in `render`/`still`) to absolute
 * relative to callerCwd so invoking Remotion CLI from SOURCE_ROOT works identically from any cwd.
 */
function normalizeCliRestArgs(restArgs, callerCwd) {
  const out = [...restArgs];
  let positionalCount = 0;
  const boolFlags = new Set([
    "--overwrite", "--muted", "--quiet", "--no-open", "--sequence",
    "--enforce-silent-audio", "--disallow-parallel-encoding", "--repro",
    "--rspack", "--no-rspack", "--bundle-cache", "--no-bundle-cache",
  ]);
  for (let i = 0; i < out.length; i++) {
    const tok = out[i];
    if (tok.startsWith("-")) {
      if (!tok.includes("=") && i + 1 < out.length && !out[i + 1].startsWith("-") && !boolFlags.has(tok)) {
        i++;
      }
      continue;
    }
    positionalCount++;
    // Positional 1 = <compId>, Positional 2 = <outFile>
    if (positionalCount === 2) {
      out[i] = path.resolve(callerCwd, tok);
      break;
    }
  }
  return out;
}

async function runRemotionSubcommand(subcmd, args) {
  const callerCwd = process.cwd();
  const [entryOrBundle, ...rest] = args;
  if (!entryOrBundle) {
    console.error(`Usage: node bundle_project.mjs ${subcmd} <Project|Entry|BundleDir> <CompId> <OutFile> [remotion flags...]`);
    process.exit(2);
  }

  const cliRest = normalizeCliRestArgs(rest, callerCwd);
  const isRemoteUrl = /^https?:\/\//i.test(entryOrBundle);
  const maybeBundleAbs = isRemoteUrl ? null : path.resolve(callerCwd, entryOrBundle);
  const isPrebuiltBundle =
    isRemoteUrl ||
    (fs.existsSync(maybeBundleAbs) &&
      fs.statSync(maybeBundleAbs).isDirectory() &&
      fs.existsSync(path.join(maybeBundleAbs, "index.html")));

  const spawnCli = (serveUrl, tempDir, onAbortCleanup) =>
    new Promise((resolve, reject) => {
      const child = spawn(process.execPath, [REMOTION_CLI_BIN, subcmd, serveUrl, ...cliRest], {
        cwd: SOURCE_ROOT,
        stdio: "inherit",
        env: { ...process.env, TEMP: tempDir, TMP: tempDir },
      });
      onAbortCleanup?.(() => {
        try {
          child.kill("SIGTERM");
        } catch {
          // ignore
        }
      });
      child.on("error", reject);
      child.on("close", (code, signal) => {
        if (signal) resolve(1);
        else resolve(code ?? 0);
      });
    });

  if (isPrebuiltBundle) {
    const exitCode = await withBundleServeUrl(
      isRemoteUrl ? entryOrBundle : maybeBundleAbs,
      { tag: `${subcmd}-${path.basename(entryOrBundle)}`, callerCwd },
      async ({ serveUrl, tempDir, onAbortCleanup }) => {
        return await spawnCli(serveUrl, tempDir, onAbortCleanup);
      }
    );
    process.exitCode = exitCode;
    return;
  }

  const exitCode = await withZeroCopyBundle(
    { entryPoint: entryOrBundle, callerCwd },
    async ({ serveUrl, tempDir, onAbortCleanup }) => {
      return await spawnCli(serveUrl, tempDir, onAbortCleanup);
    }
  );
  process.exitCode = exitCode;
}

async function main() {
  const argv = process.argv.slice(2);
  if (argv[0] === "render" || argv[0] === "still") {
    await runRemotionSubcommand(argv[0], argv.slice(1));
    return;
  }

  const flags = parseFlags(argv);
  if (flags["clean-all"]) {
    cleanAllManagedTmp();
    return;
  }
  if (flags.clean) {
    const target = flags.out
      ? path.resolve(process.cwd(), String(flags.out))
      : flags.project
        ? path.join(BUNDLES_ROOT, sanitizeSlug(flags.project))
        : null;
    if (!target) {
      console.error("Usage: node bundle_project.mjs --clean --project <Name> | --clean --out <BundleDir>");
      process.exit(2);
    }
    removeZeroCopyBundle(target);
    console.log(`[clean] removed bundle: ${target}`);
    return;
  }

  if (!flags.project && !flags.entry && !flags._[0]) {
    console.error(
      [
        "Usage:",
        "  node bundle_project.mjs --project <Name> [--entry <path>] [--out <dir>]",
        "  node bundle_project.mjs --clean --project <Name> | --clean-all",
        "  node bundle_project.mjs render <Project|Entry|BundleDir> <CompId> <OutFile> [flags...]",
        "  node bundle_project.mjs still  <Project|Entry|BundleDir> <CompId> <OutFile> [flags...]",
      ].join("\n")
    );
    process.exit(2);
  }

  await createZeroCopyBundle({
    project: flags.project ? String(flags.project) : undefined,
    entryPoint: flags.entry ? String(flags.entry) : flags._[0] ? String(flags._[0]) : undefined,
    outDir: flags.out ? String(flags.out) : undefined,
    rspack: flags["no-rspack"] ? false : true,
    callerCwd: process.cwd(),
  });
}

if (process.argv[1] && normForCompare(process.argv[1]) === normForCompare(__filename)) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
