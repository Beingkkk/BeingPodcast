import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { CLOUDFLARE_DEPLOY, CONFIG_DIR, WEB_DIR, readJson } from './lib/paths.mjs';
import { runDeployPreflight } from './lib/deploy-preflight.mjs';

const CF_API = 'https://api.cloudflare.com/client/v4';

function loadCfCredentials() {
  const envFile = path.join(os.homedir(), '.env');
  const fileEnv = {};
  if (fs.existsSync(envFile)) {
    for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
      const t = line.trim();
      if (!t || t.startsWith('#')) continue;
      const idx = t.indexOf('=');
      if (idx > 0) {
        fileEnv[t.slice(0, idx).trim()] = t.slice(idx + 1).trim().replace(/^["']|["']$/g, '');
      }
    }
  }
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID || process.env.CFK_ACCOUNT_ID || fileEnv.CFK_ACCOUNT_ID;
  const apiToken = process.env.CLOUDFLARE_API_TOKEN || process.env.CFK_TOKEN || fileEnv.CFK_TOKEN;
  if (!accountId || !apiToken) {
    throw new Error('缺少 CFK_ACCOUNT_ID 或 CFK_TOKEN（已检查环境变量与 ~/.env）');
  }
  return { accountId, apiToken };
}

async function cfRequest(method, apiPath, apiToken, body) {
  const res = await fetch(`${CF_API}${apiPath}`, {
    method,
    headers: {
      Authorization: `Bearer ${apiToken}`,
      'Content-Type': 'application/json',
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok && data.success !== false, status: res.status, data };
}

/**
 * Ensure the Cloudflare Pages project exists via REST API before delegating to cloudflare-deploy.
 * Avoids wrangler 4.168+ Workers-delegation failures on `pages project create`.
 */
async function ensurePagesProject(projectName) {
  const { accountId, apiToken } = loadCfCredentials();
  const basePath = `/accounts/${accountId}/pages/projects`;
  const getRes = await cfRequest('GET', `${basePath}/${projectName}`, apiToken);
  if (getRes.ok) return;
  if (getRes.status !== 404) {
    const msg = (getRes.data.errors || []).map((e) => e?.message).filter(Boolean).join('; ') || `HTTP ${getRes.status}`;
    throw new Error(`查询 Pages 项目失败：${msg}`);
  }

  console.log(`正在通过 Cloudflare API 创建 Pages 项目 "${projectName}" ...`);
  const createRes = await cfRequest('POST', basePath, apiToken, {
    name: projectName,
    production_branch: 'main',
  });
  if (!createRes.ok) {
    const msg = (createRes.data.errors || []).map((e) => e?.message).filter(Boolean).join('; ') || `HTTP ${createRes.status}`;
    throw new Error(`创建 Pages 项目失败：${msg}`);
  }
}

/**
 * Idempotently bind a custom domain to the Cloudflare Pages project and poll until active.
 */
async function ensureCustomDomain(projectName, domain) {
  const { accountId, apiToken } = loadCfCredentials();
  const normDomain = domain.toLowerCase();
  const domainsPath = `/accounts/${accountId}/pages/projects/${projectName}/domains`;

  console.log(`正在检查并绑定自定义域名 ${normDomain} ...`);
  const listRes = await cfRequest('GET', domainsPath, apiToken);
  if (!listRes.ok) {
    const msg = (listRes.data.errors || []).map((e) => e?.message).filter(Boolean).join('; ') || `HTTP ${listRes.status}`;
    throw new Error(`读取域名列表失败：${msg}`);
  }

  const existing = (listRes.data.result || []).find((d) => d && d.name === normDomain);
  if (!existing) {
    const addRes = await cfRequest('POST', domainsPath, apiToken, { name: normDomain });
    if (!addRes.ok) {
      const msg = (addRes.data.errors || []).map((e) => e?.message).filter(Boolean).join('; ') || `HTTP ${addRes.status}`;
      throw new Error(`添加自定义域名失败：${msg}`);
    }
  }

  const deadline = Date.now() + 180_000;
  for (;;) {
    const checkRes = await cfRequest('GET', `${domainsPath}/${normDomain}`, apiToken);
    if (!checkRes.ok) {
      const msg = (checkRes.data.errors || []).map((e) => e?.message).filter(Boolean).join('; ') || `HTTP ${checkRes.status}`;
      throw new Error(`查询域名状态失败：${msg}`);
    }
    const status = checkRes.data.result?.status;
    if (status === 'active') {
      console.log(`自定义域名已生效：https://${normDomain}`);
      return;
    }
    if (status === 'error' || status === 'blocked' || status === 'deactivated') {
      throw new Error(`域名 ${normDomain} 验证失败（状态：${status}）`);
    }
    if (Date.now() > deadline) {
      throw new Error(`域名 ${normDomain} 在 3 分钟内未完成生效（当前状态：${status}）`);
    }
    await new Promise((r) => setTimeout(r, 3000));
  }
}

async function main() {
  const noDomain = process.argv.includes('--no-domain');
  const skipBuild = process.argv.includes('--skip-build');
  const domainOnly = process.argv.includes('--domain-only');
  const site = readJson(path.join(CONFIG_DIR, 'site.json'));

  if (domainOnly) {
    if (!site.cfDomain) throw new Error('site.json 未配置 cfDomain');
    await ensureCustomDomain(site.cfProject, site.cfDomain);
    return;
  }

  if (!skipBuild) {
    console.log('1/4 构建静态官网...');
    const buildRes = spawnSync('pnpm', ['--dir', WEB_DIR, 'run', 'build'], {
      stdio: 'inherit',
      shell: process.platform === 'win32',
    });
    if (buildRes.status !== 0) {
      process.exit(buildRes.status || 1);
    }
  } else {
    console.log('1/4 已跳过构建，直接部署现有 dist...');
  }

  const distDir = path.join(WEB_DIR, 'dist');
  console.log('2/5 执行上线前缓存、字体与产物防复发门禁检查...');
  const preflight = runDeployPreflight({ distDir, site });
  for (const w of preflight.warnings) {
    console.warn(`[preflight warn] ${w}`);
  }
  if (!preflight.ok) {
    console.error(`上线前门禁未通过，已中止部署（共 ${preflight.errors.length} 项）：`);
    for (const err of preflight.errors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }
  console.log(
    `门禁通过（${preflight.stats.episodeCount} 期节目，catalog v=${preflight.stats.catalogHash}）`
  );

  console.log(`3/5 检查并确保 Pages 项目 ${site.cfProject} 存在...`);
  await ensurePagesProject(site.cfProject);

  console.log(`4/5 部署静态产物到 Cloudflare Pages (${site.cfProject})...`);
  const deployRes = spawnSync(
    process.execPath,
    [CLOUDFLARE_DEPLOY, distDir, '--project', site.cfProject],
    { stdio: 'inherit' }
  );
  if (deployRes.status !== 0) {
    process.exit(deployRes.status || 1);
  }

  if (!noDomain && site.cfDomain) {
    console.log(`5/5 绑定自定义域名 ${site.cfDomain}...`);
    await ensureCustomDomain(site.cfProject, site.cfDomain);
  }
}

main().catch((err) => {
  console.error(err?.message || err);
  process.exit(1);
});
