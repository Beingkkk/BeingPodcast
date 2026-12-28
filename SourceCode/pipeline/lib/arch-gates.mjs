import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runDeployPreflight } from './deploy-preflight.mjs';
import { ROOT, WEB_DIR } from './paths.mjs';

const SOURCE_EXTS = new Set(['.js', '.mjs', '.cjs', '.ts', '.tsx', '.jsx']);

const LAYER_RULES = [
  {
    fromDir: 'SourceCode/web/src/types',
    forbidPrefixes: ['../lib/', '../hooks/', '../context/', '../components/', '../pages/'],
    reason: 'types 层为最底层共享契约，不得反向依赖其他业务层',
  },
  {
    fromDir: 'SourceCode/web/src/lib',
    ignoreFiles: ['SourceCode/web/src/lib/routePreload.tsx'],
    forbidPrefixes: ['../hooks/', '../context/', '../components/', '../pages/'],
    reason: 'lib 工具层不得反向依赖 hooks/context/components/pages',
  },
  {
    fromDir: 'SourceCode/web/src/hooks',
    forbidPrefixes: ['../components/', '../pages/'],
    reason: 'hooks 层不得反向依赖 components/pages',
  },
  {
    fromDir: 'SourceCode/web/src/components',
    forbidPrefixes: ['../pages/'],
    reason: 'components 层不得反向依赖 pages',
  },
];

const TEST_DIRS = ['SourceCode/pipeline/test', 'SourceCode/web/e2e'];

function toPosix(p) {
  return String(p || '').replace(/\\/g, '/');
}

function walkFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.git' || entry.name === 'dist') {
      continue;
    }
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, out);
    else out.push(full);
  }
  return out;
}

function stripComments(code) {
  return String(code || '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:\\])\/\/.*$/gm, '$1');
}

function extractImports(code) {
  const specs = [];
  const re =
    /(?:import|export)\s+(?:[\s\S]*?\s+from\s+)?['"]([^'"]+)['"]|import\s*\(\s*['"]([^'"]+)['"]\s*\)/g;
  let m;
  while ((m = re.exec(code)) !== null) {
    specs.push(m[1] || m[2]);
  }
  return specs;
}

/**
 * Run lightweight static architecture gates plus optional dist preflight check:
 * 1. Enforce unidirectional layer imports inside SourceCode/web/src.
 * 2. Block proposal-numbered fragment test files in pipeline & e2e suites.
 * 3. Block destructive `generate-demo.mjs` from re-entering bworkflow.yaml verify gates.
 * 4. Chain `runDeployPreflight()` automatically when dist/index.html is present.
 */
export function runArchGates({
  rootDir = ROOT,
  includePreflight = true,
} = {}) {
  const errors = [];
  const warnings = [];

  // 1. 分层单向依赖边
  for (const rule of LAYER_RULES) {
    const absDir = path.join(rootDir, rule.fromDir);
    const ignoreSet = new Set((rule.ignoreFiles || []).map(toPosix));
    for (const file of walkFiles(absDir)) {
      if (!SOURCE_EXTS.has(path.extname(file))) continue;
      const rel = toPosix(path.relative(rootDir, file));
      if (ignoreSet.has(rel)) continue;
      const clean = stripComments(fs.readFileSync(file, 'utf8'));
      for (const imp of extractImports(clean)) {
        if (rule.forbidPrefixes.some((prefix) => imp.startsWith(prefix))) {
          errors.push(`[依赖方向] ${rel} 引入 "${imp}"：${rule.reason}`);
        }
      }
    }
  }

  // 2. 禁止按 proposal 编号堆砌碎片测试文件
  for (const relDir of TEST_DIRS) {
    const absDir = path.join(rootDir, relDir);
    for (const file of walkFiles(absDir)) {
      const base = path.basename(file);
      if (/^proposal-\d+.*\.(test|spec)\.[^.]+$/i.test(base)) {
        const rel = toPosix(path.relative(rootDir, file));
        errors.push(
          `[碎片测试] ${rel}：回归用例应归入对应领域契约测试，禁止按 proposal 编号堆砌孤立文件`
        );
      }
    }
  }

  // 3. 禁止 bworkflow.yaml 日常门禁回流破坏性 generate-demo.mjs
  const bwfConfigPath = path.join(rootDir, 'bworkflow.yaml');
  if (fs.existsSync(bwfConfigPath)) {
    const cfgText = fs.readFileSync(bwfConfigPath, 'utf8');
    if (/generate-demo\.mjs/.test(cfgText)) {
      errors.push(
        '[门禁防污染] bworkflow.yaml 不得调用 generate-demo.mjs（会向真实 SourceCode/episodes/ 写入示例单集）'
      );
    }
  }

  // 4. 若已存在构建产物 dist/index.html，自动联动发布前架构与容量水位门禁
  let preflightStats = null;
  if (includePreflight) {
    const distIndex = path.join(rootDir === ROOT ? WEB_DIR : path.join(rootDir, 'SourceCode', 'web'), 'dist', 'index.html');
    if (fs.existsSync(distIndex)) {
      const preflight = runDeployPreflight({
        distDir: path.dirname(distIndex),
      });
      preflightStats = preflight.stats;
      errors.push(...preflight.errors.map((e) => `[deploy-preflight] ${e}`));
      warnings.push(...(preflight.warnings || []).map((w) => `[deploy-preflight] ${w}`));
    } else {
      warnings.push('未检测到 SourceCode/web/dist/index.html，已跳过构建产物 preflight 检查');
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    preflightStats,
  };
}

const isCli =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isCli) {
  const skipPreflight = process.argv.includes('--skip-preflight');
  const res = runArchGates({ includePreflight: !skipPreflight });
  if (res.warnings.length > 0) {
    console.warn('架构门禁提醒：');
    for (const w of res.warnings) console.warn(`  - ${w}`);
  }
  if (!res.ok) {
    console.error(`架构防回流门禁失败（${res.errors.length} 项违规）：`);
    for (const e of res.errors) console.error(`  - ${e}`);
    process.exit(1);
  }
  const extra = res.preflightStats
    ? `；preflight 同步通过（${res.preflightStats.episodeCount} 期，catalog ${(res.preflightStats.catalogBytes / 1024).toFixed(1)} KB）`
    : '';
  console.log(`架构防回流门禁通过（0 项违规${extra}）`);
}
