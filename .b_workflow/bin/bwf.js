#!/usr/bin/env node
/**
 * BWorkflow Runtime (bwf.js) v3.0.0
 *
 * 职责：以确定性脚本维护项目 .b_workflow/ 目录内的状态机、阶段报告、
 * 跨平台内置 verify 门禁与外环架构体检节拍。
 * Coding Agent 可直接创建/编辑 .b_workflow/reports/ 下的报告文件正文；
 * 但不直接编辑 state.yaml 与报告末尾的 verify/human_verify/result 机器块，
 * 这些只通过本脚本读写。
 *
 * 约定：
 * - 项目根目录：调用本脚本时所在的目录（cwd）。
 * - 状态文件：.b_workflow/state.yaml
 * - 报告目录：.b_workflow/reports/
 * - 项目配置：bworkflow.yaml（项目根，用户可编辑）
 * - 报告文件：Markdown，末尾用 HTML 注释包裹 YAML 机器块。
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const yaml = require('js-yaml');

const BWF_DIR = '.b_workflow';
const STATE_FILE = path.join(BWF_DIR, 'state.yaml');
const REPORTS_DIR = path.join(BWF_DIR, 'reports');
const CONFIG_FILE = 'bworkflow.yaml';

const BEGIN_MARKER = '<!-- BEGIN_BWF_STATE -->';
const END_MARKER = '<!-- END_BWF_STATE -->';

const CHANGES_DIR = 'Document/changes';
const ARCHIVE_DIR = 'Document/archive';
const ARCHIVE_INDEX_FILE = path.join(ARCHIVE_DIR, 'INDEX.md');

const DEFAULT_HEALTH_CONFIG = {
  enabled: 'auto',
  interval_changes: 8,
  interval_days: 3,
  min_changes_for_days: 3,
  lightweight_upgrade_changes: 5,
};

// ============================================================================
// 阶段定义
// ============================================================================

const STAGES = {
  S0: {
    name: '项目定级',
    report: 'S0-grade-report.md',
    gate: 'hard',
    next: { full: 'S1', lightweight: 'SL' },
    requires: [],
  },
  S1: {
    name: '调研',
    report: 'S1-input-report.md',
    gate: 'soft',
    next: { full: 'S2' },
    requires: [{ stage: 'S0', result: 'mode-chosen', status: 'pass' }],
  },
  S2: {
    name: '设计锁定',
    report: 'S2-design-report.md',
    gate: 'hard',
    next: { full: 'S3' },
    requires: [],
  },
  S3: {
    name: '核心难点 Spike',
    report: 'S3-spike-report.md',
    gate: 'soft',
    next: { full: 'S4' },
    requires: [{ stage: 'S2', result: 'design-approved', status: 'pass' }],
  },
  SL: {
    name: '轻量设计锁定',
    report: 'SL-design-report.md',
    gate: 'hard',
    next: { lightweight: 'S4' },
    requires: [{ stage: 'S0', result: 'mode-chosen', status: 'pass' }],
  },
  S4: {
    name: '开发落地',
    report: 'S4-implement-report.md',
    gate: 'soft',
    next: { full: 'S5', lightweight: 'S5' },
    requires: [
      { stage: 'S2', result: 'design-approved', status: 'pass', or: 'SL' },
      { stage: 'SL', result: 'design-approved', status: 'pass', or: 'S2' },
    ],
  },
  S5: {
    name: '用户验证',
    report: 'S5-verify-report.md',
    gate: 'hard',
    next: { full: null, lightweight: null },
    requires: [
      { stage: 'S4', result: 'quality-gates-passed', status: 'pass' },
      { stage: 'S4', result: 'code-review-passed', status: 'pass' },
    ],
  },
  S6: {
    name: '需求变更',
    report: 'S6-change-report.md',
    gate: 'soft',
    next: {
      relock_full: 'S2',
      relock_lightweight: 'SL',
      implement: 'S4',
      verify: 'S5',
      health: 'SH',
    },
    requires: [],
  },
  SH: {
    name: '架构与测试体检',
    report: 'SH-health-report.md',
    gate: 'soft',
    next: {
      implement: 'S4',
      verify: 'S5',
      change: 'S6',
      relock_full: 'S2',
      relock_lightweight: 'SL',
    },
    requires: [],
  },
};

const MODE_PATHS = {
  full: ['S0', 'S1', 'S2', 'S3', 'S4', 'S5'],
  lightweight: ['S0', 'SL', 'S4', 'S5'],
};

const MODE_OPTION_ID_TO_MODE = {
  'mode-full': 'full',
  'mode-light': 'lightweight',
};

// 兼容旧报告（v1.x，option 无 id）：中文裁决文案 → 模式
const MODE_CHOICE_TO_MODE = {
  '完整模式': 'full',
  '轻量模式': 'lightweight',
  '快速轻量通道': 'lightweight',
};

function resolveOption(hv, input) {
  if (!hv || !Array.isArray(hv.options)) return null;
  return hv.options.find(o => o.id && o.id === input)
    || hv.options.find(o => o.choice === input)
    || null;
}

function modeForDecision(opt, input) {
  if (opt && opt.id && MODE_OPTION_ID_TO_MODE[opt.id]) return MODE_OPTION_ID_TO_MODE[opt.id];
  const text = opt ? opt.choice : input;
  return MODE_CHOICE_TO_MODE[text] || null;
}

// ============================================================================
// YAML 工具（使用 js-yaml）
// ============================================================================

function dumpYaml(obj) {
  return yaml.dump(obj, {
    indent: 2,
    lineWidth: -1,
    noRefs: true,
    sortKeys: false,
    quotingType: '"',
    forceQuotes: false,
  });
}

function loadYaml(text) {
  return yaml.load(text);
}

// ============================================================================
// 文件 IO 与路径工具
// ============================================================================

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function normalizeRel(p) {
  return String(p || '')
    .replace(/\\/g, '/')
    .replace(/^\.\//, '')
    .replace(/\/+$/, '');
}

const DEFAULT_REPORT_STATE = { verify: [], human_verify: [], result: {}, notice: [] };

function cloneDefault(defaultState) {
  return JSON.parse(JSON.stringify(defaultState));
}

function loadMarkedBlock(filePath, beginMarker, endMarker, defaultState) {
  if (!fs.existsSync(filePath)) {
    return { content: '', state: cloneDefault(defaultState) };
  }
  const text = fs.readFileSync(filePath, 'utf8');
  const start = text.lastIndexOf(beginMarker);
  const end = text.lastIndexOf(endMarker);
  if (start === -1 || end === -1 || end <= start) {
    return { content: text, state: cloneDefault(defaultState) };
  }
  let yamlText = text.slice(start + beginMarker.length, end).trim();
  if (yamlText.startsWith('```yaml')) {
    yamlText = yamlText.slice(7).trimStart();
  }
  if (yamlText.endsWith('```')) {
    yamlText = yamlText.slice(0, -3).trimEnd();
  }
  const state = loadYaml(yamlText) || cloneDefault(defaultState);
  return { content: text.slice(0, start).trimEnd(), state };
}

function saveMarkedBlock(filePath, beginMarker, endMarker, content, state) {
  ensureDir(path.dirname(filePath));
  const yamlText = dumpYaml(state);
  const body = content ? `${content}\n\n` : '';
  const full = `${body}${beginMarker}\n\n\`\`\`yaml\n${yamlText}\`\`\`\n\n${endMarker}\n`;
  fs.writeFileSync(filePath, full, 'utf8');
}

function loadState() {
  if (!fs.existsSync(STATE_FILE)) return null;
  return loadYaml(fs.readFileSync(STATE_FILE, 'utf8'));
}

function bareMachineBlockWarning(filePath) {
  if (!fs.existsSync(filePath)) return null;
  const text = fs.readFileSync(filePath, 'utf8');
  if (text.includes(BEGIN_MARKER) && text.includes(END_MARKER)) return null;
  if (/```ya?ml[\s\S]*?^[ \t]*(verify|human_verify|result):/m.test(text)) {
    return `${filePath} 缺少 ${BEGIN_MARKER} / ${END_MARKER} 标记，机器块未被识别（裸 yaml 块 runtime 不识别）`;
  }
  return null;
}

function saveState(state) {
  ensureDir(BWF_DIR);
  fs.writeFileSync(STATE_FILE, dumpYaml(state) + '\n', 'utf8');
}

function loadConfig() {
  if (!fs.existsSync(CONFIG_FILE)) return null;
  return loadYaml(fs.readFileSync(CONFIG_FILE, 'utf8'));
}

function reportPath(stage) {
  return path.join(REPORTS_DIR, STAGES[stage].report);
}

function loadReport(stage) {
  return loadMarkedBlock(reportPath(stage), BEGIN_MARKER, END_MARKER, DEFAULT_REPORT_STATE);
}

function saveReport(stage, content, state) {
  saveMarkedBlock(reportPath(stage), BEGIN_MARKER, END_MARKER, content, state);
}

// ============================================================================
// Git 工作区洁净检查（跨平台，屏蔽 stderr CRLF 噪声）
// ============================================================================

function getGitDirtyFiles({ ignorePaths = [], ignoreDirs = [] } = {}) {
  try {
    execSync('git rev-parse --is-inside-work-tree', {
      stdio: 'pipe',
      cwd: process.cwd(),
    });
  } catch (_) {
    return { isGit: false, dirty: [] };
  }

  let stdout = '';
  try {
    stdout = execSync('git -c core.quotepath=false status --porcelain -uall', {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      cwd: process.cwd(),
    });
  } catch (e) {
    return { isGit: true, dirty: [], error: e.message };
  }

  const ignoreExact = new Set(ignorePaths.map(normalizeRel).filter(Boolean));
  const ignorePrefixes = ignoreDirs.map(d => {
    const n = normalizeRel(d);
    return n ? `${n}/` : '';
  }).filter(Boolean);

  const dirty = [];
  for (const line of stdout.split(/\r?\n/)) {
    if (line.length < 4) continue;
    let rawPath = line.slice(3).trim();
    const arrow = rawPath.indexOf(' -> ');
    if (arrow !== -1) rawPath = rawPath.slice(arrow + 4).trim();
    if (rawPath.startsWith('"') && rawPath.endsWith('"')) {
      rawPath = rawPath.slice(1, -1);
    }
    const rel = normalizeRel(rawPath);
    if (!rel) continue;
    if (ignoreExact.has(rel)) continue;
    if (ignorePrefixes.some(pre => rel.startsWith(pre) || rel === pre.slice(0, -1))) continue;
    dirty.push(rel);
  }

  return { isGit: true, dirty };
}

// ============================================================================
// proposal 辅助函数（v3.0 简化为 3 态：open / merged / rejected；兼容读取 2.x 旧态）
// ============================================================================

function isProposalPath(arg) {
  return typeof arg === 'string' && (arg.includes('/') || arg.includes('\\') || arg.endsWith('.md'));
}

function listProposals() {
  if (!fs.existsSync(CHANGES_DIR)) return [];
  return fs.readdirSync(CHANGES_DIR)
    .filter(f => /^proposal-\d+\.md$/.test(f))
    .map(f => path.join(CHANGES_DIR, f));
}

function listPendingProposals() {
  const pending = [];
  for (const p of listProposals()) {
    const { state: ps } = loadAnyReport(p);
    const st = ps.result && ps.result['proposal-status'];
    const choice = st ? st.choice : deriveProposalStatus(ps);
    if (!isTerminalProposalStatus(choice)) {
      pending.push({ file: path.basename(p), path: p, status: choice || 'open' });
    }
  }
  return pending;
}

function loadAnyReport(filePath) {
  return loadMarkedBlock(filePath, BEGIN_MARKER, END_MARKER, DEFAULT_REPORT_STATE);
}

function saveAnyReport(filePath, content, state) {
  saveMarkedBlock(filePath, BEGIN_MARKER, END_MARKER, content, state);
}

function isProposalRejected(state) {
  const approved = state.result && state.result['proposal-approved'];
  if (!approved) return false;
  return approved.choice === 'pa-reject' || approved.choice === '拒绝' || approved.choice_text === '拒绝';
}

function isProposalApproved(state) {
  const approved = state.result && state.result['proposal-approved'];
  return Boolean(approved && approved.status === 'pass' && approved.by && approved.by.startsWith('user'));
}

function deriveProposalStatus(state) {
  if (isProposalRejected(state)) return 'rejected';
  const archive = state.result && state.result['archive-completed'];
  if (archive && archive.status === 'pass') return 'merged';
  return 'open';
}

function refreshProposalStatus(state) {
  const newStatus = deriveProposalStatus(state);
  if (!state.result) state.result = {};
  state.result['proposal-status'] = {
    status: newStatus,
    choice: newStatus,
    note: '',
    by: 'machine',
  };
}

function isTerminalProposalStatus(choice) {
  return ['merged', 'rejected', 'ARCHIVED', 'REJECTED'].includes(choice);
}

function saveEither(isProposal, stage, content, state) {
  if (isProposal) {
    saveAnyReport(stage, content, state);
  } else {
    saveReport(stage, content, state);
  }
}

function todaySuffix() {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}${mm}${dd}`;
}

function todayIso() {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function hasApprovedProposal() {
  const s6 = loadReport('S6');
  const r = s6.state.result && s6.state.result['proposal-approved'];
  if (r && r.status === 'pass' && r.by && r.by.startsWith('user')) return true;

  for (const p of listProposals()) {
    const { state } = loadAnyReport(p);
    if (isProposalApproved(state)) return true;
    const ps = state.result && state.result['proposal-status'];
    if (ps && ['APPROVED', 'IMPLEMENTED', 'ARCHIVED', 'merged'].includes(ps.choice)) {
      return true;
    }
  }
  return false;
}

// 兼容 2.x 存量 5 列 INDEX.md：自动按既有表格分隔行列数补齐单元格
function appendArchiveIndex(proposalName, archiveFileName, type, summary) {
  ensureDir(ARCHIVE_DIR);
  let cols = 4;
  if (!fs.existsSync(ARCHIVE_INDEX_FILE)) {
    const header = [
      '# archive 索引',
      '',
      '每行对应一个已归档 proposal；设计文档历史由 Git 追溯。检索历史先读本文件，命中后再打开原文。',
      '',
      '| proposal | 类型 | 归档日期 | 一句话变更（含涉及模块 / 根因） |',
      '|---|---|---|---|',
      '',
    ].join('\n');
    fs.writeFileSync(ARCHIVE_INDEX_FILE, header, 'utf8');
  } else {
    const existing = fs.readFileSync(ARCHIVE_INDEX_FILE, 'utf8');
    const sepMatch = existing.match(/^\|(?:\s*:?-{3,}:?\s*\|)+$/m);
    if (sepMatch) {
      const detected = (sepMatch[0].match(/\|/g) || []).length - 1;
      if (detected >= 4) cols = detected;
    }
    if (existing.length > 0 && !existing.endsWith('\n')) {
      fs.appendFileSync(ARCHIVE_INDEX_FILE, '\n', 'utf8');
    }
  }
  const safeSummary = String(summary).replace(/\|/g, '\\|').replace(/\r?\n/g, ' ').trim();
  const cells = [`[${proposalName}](${archiveFileName})`, type || '-', todayIso(), safeSummary];
  while (cells.length < cols) cells.push('-');
  const row = `| ${cells.join(' | ')} |\n`;
  fs.appendFileSync(ARCHIVE_INDEX_FILE, row, 'utf8');
}

// ============================================================================
// 外环架构体检节拍（SH）
// ============================================================================

function ensureHealthState(state) {
  if (!state.health || typeof state.health !== 'object') {
    state.health = {
      enabled: 'auto',
      changes_since_check: 0,
      total_changes: 0,
      checks_completed: 0,
      last_check_at: null,
      first_change_at: null,
      snoozed_until_changes: 0,
    };
  }
  if (state.health.total_changes === undefined) state.health.total_changes = Number(state.health.changes_since_check || 0);
  if (state.health.checks_completed === undefined) state.health.checks_completed = 0;
  return state.health;
}

function evaluateHealth(state, cfg) {
  const mode = state && state.project ? state.project.mode : null;
  const cfgH = (cfg && cfg.health && typeof cfg.health === 'object') ? cfg.health : {};
  const stH = (state && state.health && typeof state.health === 'object') ? state.health : {};

  const enabledSetting = (stH.enabled !== undefined && stH.enabled !== 'auto')
    ? stH.enabled
    : (cfgH.enabled !== undefined ? cfgH.enabled : DEFAULT_HEALTH_CONFIG.enabled);

  const isActive = enabledSetting === 'auto'
    ? mode === 'full'
    : Boolean(enabledSetting);

  const intervalChanges = Number(cfgH.interval_changes ?? DEFAULT_HEALTH_CONFIG.interval_changes);
  const intervalDays = Number(cfgH.interval_days ?? DEFAULT_HEALTH_CONFIG.interval_days);
  const minChangesForDays = Number(cfgH.min_changes_for_days ?? DEFAULT_HEALTH_CONFIG.min_changes_for_days);
  const lightweightUpgradeChanges = Number(cfgH.lightweight_upgrade_changes ?? DEFAULT_HEALTH_CONFIG.lightweight_upgrade_changes);

  const changes = Number(stH.changes_since_check || 0);
  const totalChanges = Number(stH.total_changes ?? changes);
  const checksCompleted = Number(stH.checks_completed || 0);
  const snoozedUntil = Number(stH.snoozed_until_changes || 0);
  const lastCheckAt = stH.last_check_at || null;
  const firstChangeAt = stH.first_change_at || null;
  const anchor = lastCheckAt || firstChangeAt;

  let daysSinceCheck = 0;
  if (anchor) {
    const ms = Date.now() - Date.parse(anchor);
    if (!Number.isNaN(ms) && ms > 0) {
      daysSinceCheck = Math.floor(ms / 86400000);
    }
  }

  const snoozed = snoozedUntil > 0 && changes < snoozedUntil;
  let healthDue = false;
  let dueReason = null;
  let healthAdvisory;
  let systemUpgradeAdvisory;

  if (isActive) {
    const dueByChanges = changes >= intervalChanges;
    const dueByDays = changes >= minChangesForDays && daysSinceCheck >= intervalDays;
    if (!snoozed && (dueByChanges || dueByDays)) {
      healthDue = true;
      dueReason = dueByChanges
        ? `累计变更已达 ${changes} 轮（阈值 ${intervalChanges}）`
        : `活跃迭代已满 ${daysSinceCheck} 天且累计 ${changes} 轮变更（阈值 ${intervalDays} 天 / ${minChangesForDays} 轮）`;
      healthAdvisory = `${dueReason}。建议在自然交界点进入 /SH-delivery-health 做一次架构与测试体检（或执行 bwf health snooze 3 暂缓）。`;
    }
  } else if (mode === 'lightweight' && enabledSetting === 'auto') {
    if (!snoozed && changes >= lightweightUpgradeChanges) {
      systemUpgradeAdvisory = `轻量项目已累计 ${changes} 轮变更（阈值 ${lightweightUpgradeChanges}），可能已从探索期进入系统期。建议升级完整模式或执行 bwf health enable 开启架构体检。`;
    }
  }

  return {
    enabled: enabledSetting,
    active: isActive,
    changes_since_check: changes,
    total_changes: totalChanges,
    checks_completed: checksCompleted,
    days_since_check: daysSinceCheck,
    last_check_at: lastCheckAt,
    snoozed,
    snoozed_until_changes: snoozedUntil,
    thresholds: {
      interval_changes: intervalChanges,
      interval_days: intervalDays,
      min_changes_for_days: minChangesForDays,
      lightweight_upgrade_changes: lightweightUpgradeChanges,
    },
    health_due: healthDue,
    due_reason: dueReason || undefined,
    health_advisory: healthAdvisory,
    system_upgrade_advisory: systemUpgradeAdvisory,
  };
}

function recordHealthChange(state) {
  if (!state) return;
  const h = ensureHealthState(state);
  h.changes_since_check = Number(h.changes_since_check || 0) + 1;
  h.total_changes = Number(h.total_changes || 0) + 1;
  if (!h.last_check_at && !h.first_change_at) {
    h.first_change_at = now();
  }
  saveState(state);
}

// ============================================================================
// 跨平台内置 verify 执行器（零外部壳层依赖）
// ============================================================================

function tokenizeBuiltin(cmd) {
  const tokens = [];
  const re = /"([^"]*)"|'([^']*)'|(\S+)/g;
  let m;
  while ((m = re.exec(cmd)) !== null) {
    tokens.push(m[1] !== undefined ? m[1] : (m[2] !== undefined ? m[2] : m[3]));
  }
  return tokens;
}

function globToRegex(pattern) {
  const escaped = pattern.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.');
  return new RegExp(`^${escaped}$`);
}

function runBuiltinExists(args) {
  let nonEmpty = false;
  const targets = [];
  for (const a of args) {
    if (a === '--nonempty') nonEmpty = true;
    else targets.push(a);
  }
  const target = targets[0];
  if (!target) return { passed: false, error: 'bworkflow-exists 缺少目标路径参数' };

  if (nonEmpty) {
    if (!fs.existsSync(target)) return { passed: false, error: `目录不存在: ${target}` };
    const stat = fs.statSync(target);
    if (!stat.isDirectory()) return { passed: false, error: `路径不是目录: ${target}` };
    const entries = fs.readdirSync(target);
    if (entries.length === 0) return { passed: false, error: `目录为空: ${target}` };
    return { passed: true, error: null };
  }

  if (target.includes('*') || target.includes('?')) {
    const dir = path.dirname(target);
    const base = path.basename(target);
    if (!fs.existsSync(dir)) return { passed: false, error: `目录不存在: ${dir}` };
    const re = globToRegex(base);
    const matched = fs.readdirSync(dir).some(f => re.test(f));
    return matched
      ? { passed: true, error: null }
      : { passed: false, error: `未找到匹配文件: ${target}` };
  }

  return fs.existsSync(target)
    ? { passed: true, error: null }
    : { passed: false, error: `路径不存在: ${target}` };
}

function runBuiltinReviewPass(args, defaultTargetFile) {
  const target = args[0] || defaultTargetFile;
  if (!target) return { passed: false, error: 'bworkflow-review-pass 缺少目标文件' };
  if (!fs.existsSync(target)) return { passed: false, error: `审查目标文件不存在: ${target}` };
  const text = fs.readFileSync(target, 'utf8');
  const cut = text.lastIndexOf(BEGIN_MARKER);
  const body = cut === -1 ? text : text.slice(0, cut);
  return /^review-verdict:\s*pass\s*$/m.test(body)
    ? { passed: true, error: null }
    : { passed: false, error: `${target} 正文未找到行首 "review-verdict: pass"` };
}

function runBuiltinMatch(args) {
  const [pattern, file] = args;
  if (!pattern || !file) return { passed: false, error: '用法: bworkflow-match <regex> <file>' };
  if (!fs.existsSync(file)) return { passed: false, error: `文件不存在: ${file}` };
  let re;
  try {
    re = new RegExp(pattern, 'm');
  } catch (e) {
    return { passed: false, error: `无效正则 "${pattern}": ${e.message}` };
  }
  const text = fs.readFileSync(file, 'utf8');
  return re.test(text)
    ? { passed: true, error: null }
    : { passed: false, error: `${file} 未匹配正则: ${pattern}` };
}

function runBuiltinGitClean(v, defaultTargetFile) {
  const { isGit, dirty, error } = getGitDirtyFiles({
    ignorePaths: [STATE_FILE, defaultTargetFile],
  });
  if (!isGit) {
    if (v && v.degrade_if_no_git === 'agent-self-report') {
      return { passed: true, error: '[弱判定] 工程无 git，由 agent 自报；实际提交状态待人复核' };
    }
    return { passed: false, error: '当前目录不是 git 仓库' };
  }
  if (error) return { passed: false, error: `git status 执行失败: ${error}` };
  if (dirty.length > 0) {
    const preview = dirty.slice(0, 10).join(', ') + (dirty.length > 10 ? ' ...' : '');
    return { passed: false, error: `未提交文件 (${dirty.length}): ${preview}` };
  }
  return { passed: true, error: null };
}

// ============================================================================
// 状态机逻辑
// ============================================================================

function now() {
  return new Date().toISOString();
}

function setResult(stage, id, choice, note = '', by = 'user') {
  const isProposal = isProposalPath(stage);
  const { content, state } = isProposal ? loadAnyReport(stage) : loadReport(stage);
  if (!state.result) state.result = {};

  const hv = (state.human_verify || []).find(h => h.id === id);
  const opt = resolveOption(hv, choice);
  let status = 'pending';
  let then = null;
  if (opt) {
    status = opt.status || 'pending';
    then = opt.then || null;
  }

  const record = {
    status,
    choice: opt && opt.id ? opt.id : choice,
    note,
    by,
  };
  if (opt && opt.choice) record.choice_text = opt.choice;
  state.result[id] = record;

  if (isProposal) refreshProposalStatus(state);
  saveEither(isProposal, stage, content, state);

  const result = { id, status, choice, note, by };
  if (then) result.then = then;
  return result;
}

// 解析 verify 命令：支持阶段级 bworkflow.yaml 覆盖与跨阶段占位（bworkflow-arch-gates / bworkflow-full-tests / bworkflow-acceptance）。
function resolveVerifyCommand(stage, v, isProposal) {
  const cfg = loadConfig();
  const stageCfg = (!isProposal && cfg && cfg.verify && cfg.verify[stage]) ? cfg.verify[stage] : null;
  const raw = (stageCfg && stageCfg[v.id] !== undefined && stageCfg[v.id] !== null)
    ? String(stageCfg[v.id]).trim()
    : (v.run != null ? String(v.run).trim() : '');

  if (raw === 'bworkflow-arch-gates' || v.id === 'arch-gates') {
    const configured = cfg && cfg.verify && (
      (cfg.verify.S4 && cfg.verify.S4['arch-gates'] != null ? String(cfg.verify.S4['arch-gates']).trim() : null)
      ?? (cfg.verify.arch_gates != null ? String(cfg.verify.arch_gates).trim() : null)
    );
    const effective = (raw && raw !== 'bworkflow-arch-gates') ? raw : (configured || '');
    if (!effective) {
      return { cmd: '', skip: true, reason: '未配置 arch-gates，自动跳过' };
    }
    return { cmd: effective, skip: false };
  }

  if (raw === 'bworkflow-full-tests') {
    const fullCmd = cfg && cfg.verify && cfg.verify.S4 && cfg.verify.S4.tests
      ? String(cfg.verify.S4.tests).trim()
      : 'npm test';
    return { cmd: fullCmd, skip: false };
  }

  if (raw === 'bworkflow-acceptance') {
    const accCmd = cfg && cfg.verify && cfg.verify.S5 && cfg.verify.S5['acceptance-scenarios-passed']
      ? String(cfg.verify.S5['acceptance-scenarios-passed']).trim()
      : 'npm run smoke';
    return { cmd: accCmd, skip: false };
  }

  return { cmd: raw, skip: false };
}

function tryRunBuiltinCommand(cmd, v, defaultTargetFile) {
  const tokens = tokenizeBuiltin(cmd);
  if (tokens.length === 0) return null;
  const head = tokens[0];
  const args = tokens.slice(1);
  if (head === 'bworkflow-exists') return runBuiltinExists(args);
  if (head === 'bworkflow-review-pass') return runBuiltinReviewPass(args, defaultTargetFile);
  if (head === 'bworkflow-match') return runBuiltinMatch(args);
  if (head === 'bworkflow-git-clean') return runBuiltinGitClean(v, defaultTargetFile);
  return null;
}

function runVerify(stage) {
  const isProposal = isProposalPath(stage);
  const targetFile = isProposal ? stage : reportPath(stage);
  const { content, state } = isProposal ? loadAnyReport(stage) : loadReport(stage);
  if (!state.verify) state.verify = [];

  const results = {};
  for (const v of state.verify) {
    let passed = false;
    let error = null;
    const resolved = resolveVerifyCommand(stage, v, isProposal);
    if (resolved.skip) {
      passed = true;
      error = resolved.reason;
    } else if (!resolved.cmd) {
      passed = false;
      error = 'missing run command';
    } else {
      const builtin = tryRunBuiltinCommand(resolved.cmd, v, targetFile);
      if (builtin) {
        passed = builtin.passed;
        error = builtin.error;
      } else {
        try {
          execSync(resolved.cmd, { stdio: 'pipe', cwd: process.cwd() });
          passed = true;
        } catch (e) {
          passed = false;
          error = e.stderr ? e.stderr.toString().trim() : e.message;
          if (v.degrade_if_no_git === 'agent-self-report' && !fs.existsSync(path.join(process.cwd(), '.git'))) {
            passed = true;
            error = '[弱判定] 工程无 git，由 agent 自报；实际提交状态待人复核';
          }
        }
      }
    }
    results[v.id] = { passed, error };
  }

  if (!state.result) state.result = {};
  for (const v of state.verify) {
    state.result[v.id] = {
      status: results[v.id].passed ? 'pass' : 'fail',
      choice: results[v.id].passed ? 'passed' : 'failed',
      note: results[v.id].error || '',
      by: 'machine',
    };
  }

  if (isProposal) refreshProposalStatus(state);
  saveEither(isProposal, stage, content, state);
  return results;
}

function checkGuard(stage) {
  const state = loadState();
  if (!state) return { ok: false, reason: 'state.yaml 不存在，请先 bwf init', failures: [], warnings: [] };

  const cfg = STAGES[stage];
  const mode = state.project && state.project.mode;
  const current = state.current_stage;

  const failures = [];
  const warnings = [];

  // 外环（S6 / SH）返回已进入过的历史主线阶段时，不重复报陈旧上游 requires 提示
  const visitedTarget = Array.isArray(state.stage_history)
    && state.stage_history.some(h => h && h.stage === stage);
  const returningFromOuter = (current === 'S6' || current === 'SH') && visitedTarget;

  if (!returningFromOuter) {
    for (const req of cfg.requires) {
      if (req.or) {
        const altStage = req.or;
        const altReq = { stage: altStage, result: req.result, status: req.status };
        const mainOk = checkSingleRequirement(req);
        const altOk = checkSingleRequirement(altReq);
        if (!mainOk && !altOk) warnings.push(`${req.stage}.${req.result} 或 ${altStage}.${req.result} 未通过（提示）`);
      } else {
        if (!checkSingleRequirement(req)) warnings.push(`${req.stage}.${req.result} 未通过（提示）`);
      }
    }
  }

  const s6Relock = current === 'S6' && (stage === 'S2' || stage === 'SL');
  const shRelock = current === 'SH' && (stage === 'S2' || stage === 'SL');
  const isOuterEntry = stage === 'S6' || stage === 'SH';
  if (mode && MODE_PATHS[mode] && !MODE_PATHS[mode].includes(stage) && !s6Relock && !shRelock && !isOuterEntry) {
    failures.push(`阶段 ${stage} 不在 ${mode} 模式路径中`);
  }

  if (s6Relock && !hasApprovedProposal()) {
    warnings.push('从 S6 回 S2/SL 需要已批准的 proposal（提示）');
  }

  // SH 入口工作区与活跃提案洁净提示（不阻塞只读六问诊断，防止业务 diff 与纯重构 diff 混单）
  if (stage === 'SH') {
    const pending = listPendingProposals();
    if (pending.length > 0) {
      warnings.push(`当前存在未归档 proposal（${pending.map(p => p.file).join(', ')}）：可先做只读六问诊断，但落地纯重构前请先提交并归档在途业务变更。`);
    }
    const { isGit, dirty } = getGitDirtyFiles({ ignoreDirs: [BWF_DIR] });
    if (isGit && dirty.length > 0) {
      const preview = dirty.slice(0, 5).join(', ') + (dirty.length > 5 ? ' 等' : '');
      warnings.push(`当前工作区存在未提交业务改动（${preview}）：可先做只读诊断，落地纯重构前请先提交隔离，避免业务与重构 diff 混单。`);
    }
  }

  return {
    ok: failures.length === 0,
    reason: failures.join('; '),
    failures,
    warnings,
  };
}

function checkSingleRequirement(req) {
  const { state } = loadReport(req.stage);
  const r = state.result && state.result[req.result];
  if (!r || r.status !== req.status) return false;

  const isHuman = (state.human_verify || []).some(h => h.id === req.result);
  if (isHuman) {
    return Boolean(r.by && r.by.startsWith('user'));
  }
  return Boolean(r.by && (r.by.startsWith('user') || r.by === 'machine'));
}

function advanceStage(targetStage) {
  const state = loadState();
  const guard = checkGuard(targetStage);
  if (!guard.ok) return guard;

  state.current_stage = targetStage;
  if (!state.stage_history) state.stage_history = [];
  state.stage_history.push({ stage: targetStage, entered_at: now() });
  saveState(state);
  const out = { ok: true, stage: targetStage };
  if (guard.warnings && guard.warnings.length) out.warnings = guard.warnings;
  return out;
}

// ============================================================================
// 命令
// ============================================================================

function cmdInit(args) {
  const projectName = args[0] || path.basename(process.cwd());

  ensureDir(BWF_DIR);
  ensureDir(REPORTS_DIR);

  const state = {
    version: '3.0.0',
    project: {
      name: projectName,
      mode: null,
      initialized_at: now(),
    },
    current_stage: 'S0',
    stage_history: [{ stage: 'S0', entered_at: now() }],
    health: {
      enabled: 'auto',
      changes_since_check: 0,
      total_changes: 0,
      checks_completed: 0,
      last_check_at: null,
      first_change_at: null,
      snoozed_until_changes: 0,
    },
  };
  saveState(state);

  if (!fs.existsSync(CONFIG_FILE)) {
    const cfg = {
      version: '3.0.0',
      project: projectName,
      verify: {
        S4: {
          tests: 'npm test',
          tests_smoke: 'npm run smoke',
          tests_scoped: '',
          build: 'npm run build',
          'quality-gates-passed': 'npm run quality',
          'arch-gates': '',
        },
        S5: {
          'acceptance-scenarios-passed': 'npm run smoke',
        },
        package: {
          build: 'npm run build',
          dist: 'npm run dist',
        },
      },
      health: {
        enabled: 'auto',
        interval_changes: 8,
        interval_days: 3,
        min_changes_for_days: 3,
        lightweight_upgrade_changes: 5,
      },
    };
    fs.writeFileSync(CONFIG_FILE, dumpYaml(cfg) + '\n', 'utf8');
  }

  return { ok: true, message: `已初始化 ${BWF_DIR}/ 与 ${CONFIG_FILE}` };
}

function cmdStatus() {
  const state = loadState();
  if (!state) return { ok: false, reason: '未初始化，请运行 bwf init' };

  const current = state.current_stage;
  const cfg = STAGES[current];
  if (!cfg) return { ok: false, reason: `未知当前阶段: ${current}` };

  const report = reportPath(current);
  const reportExists = fs.existsSync(report);

  const { state: reportState } = loadReport(current);
  const pendingHuman = (reportState.human_verify || []).filter(h => {
    const r = reportState.result && reportState.result[h.id];
    return !r || r.status === 'pending';
  }).map(h => h.id);

  const failedMachine = (reportState.verify || []).filter(v => {
    const r = reportState.result && reportState.result[v.id];
    return r && r.status === 'fail';
  }).map(v => v.id);

  const notices = (reportState.notice || []).map(n => ({
    id: n.id,
    level: n.level || 'info',
    desc: n.desc,
  }));

  const pendingProposals = listPendingProposals().map(({ file, status }) => ({ file, status }));

  const s5Done = current === 'S5'
    && reportState.result && reportState.result['value-accepted']
    && reportState.result['value-accepted'].status === 'pass';

  const projectCfg = loadConfig();
  const health = evaluateHealth(state, projectCfg);

  return {
    ok: true,
    project: state.project,
    current_stage: current,
    stage_name: cfg.name,
    gate_type: cfg.gate,
    report,
    report_exists: reportExists,
    pending_human_verifies: pendingHuman,
    failed_machine_verifies: failedMachine,
    notices,
    pending_proposals: pendingProposals,
    next_stages: cfg.next,
    health: {
      active: health.active,
      changes_since_check: health.changes_since_check,
      total_changes: health.total_changes,
      checks_completed: health.checks_completed,
      days_since_check: health.days_since_check,
      snoozed: health.snoozed,
      health_due: health.health_due,
    },
    advisory: s5Done
      ? 'S5 已通过，价值已交付；无线性下一阶段。如需变更，进入 S6（transition S6）。'
      : undefined,
    health_advisory: health.health_advisory,
    system_upgrade_advisory: health.system_upgrade_advisory,
  };
}

function cmdVerify(args) {
  const target = args[0];
  if (!target) return { ok: false, reason: '用法: bwf verify <stage|proposal-path>' };
  const isProposal = isProposalPath(target);
  if (!isProposal && !STAGES[target]) return { ok: false, reason: `未知阶段或路径: ${target}` };
  const warning = bareMachineBlockWarning(isProposal ? target : reportPath(target));
  const results = runVerify(target);
  return warning ? { ok: true, target, warning, results } : { ok: true, target, results };
}

function cmdResult(args) {
  const [stage, id, choice, ...noteParts] = args;
  const note = noteParts.join(' ');
  if (!stage || !id || !choice) {
    return { ok: false, reason: '用法: bwf result <stage|proposal-path> <id> <choice> [note]' };
  }
  if (!isProposalPath(stage) && !STAGES[stage]) {
    return { ok: false, reason: `未知阶段或路径: ${stage}` };
  }
  const warning = bareMachineBlockWarning(isProposalPath(stage) ? stage : reportPath(stage));

  let matchedOpt = null;
  {
    const isProposal = isProposalPath(stage);
    const { state } = isProposal ? loadAnyReport(stage) : loadReport(stage);
    const hv = (state.human_verify || []).find(h => h.id === id);
    if (hv && Array.isArray(hv.options) && hv.options.length > 0) {
      matchedOpt = resolveOption(hv, choice);
      if (!matchedOpt) {
        const legal = hv.options.map(o => {
          const label = o.id ? `${o.id}（${o.choice}）` : `"${o.choice}"`;
          let s = `${label} (→ ${o.status || 'pending'}`;
          if (o.then) s += `, then ${o.then}`;
          s += ')';
          return s;
        }).join('\n   - ');
        return { ok: false, reason: `无效 choice: "${choice}"。${id} 的合法选项（可填选项 id 或中文文案）：\n   - ${legal}` };
      }
    }
  }
  const r = setResult(stage, id, choice, note, 'user');

  const newMode = modeForDecision(matchedOpt, choice);
  if (stage === 'S0' && id === 'mode-chosen' && r.status === 'pass' && newMode) {
    const state = loadState();
    if (state && state.project) {
      state.project.mode = newMode;
      saveState(state);
    }
  }

  return warning ? { ok: true, result: r, warning } : { ok: true, result: r };
}

function cmdTransition(args) {
  const target = args[0];
  if (!target || !STAGES[target]) return { ok: false, reason: `未知阶段: ${target}` };
  return advanceStage(target);
}

function cmdGuard(args) {
  const stage = args[0];
  if (!stage || !STAGES[stage]) return { ok: false, reason: `未知阶段: ${stage}` };
  return checkGuard(stage);
}

function cmdArchive(args) {
  const proposalPath = args[0];
  if (!proposalPath || !proposalPath.endsWith('.md')) {
    return { ok: false, reason: '用法: bwf archive <proposal-path> [--type <Type-A|Type-B|Type-0|Type-D>] [--summary "<一句话变更>"]' };
  }
  if (!fs.existsSync(proposalPath)) {
    return { ok: false, reason: `proposal 不存在: ${proposalPath}` };
  }

  let type = null;
  let summary = null;
  let legacyDocsPassed = false;
  for (let i = 1; i < args.length; i += 2) {
    const key = args[i];
    const value = args[i + 1];
    if (key === '--type') type = value;
    else if (key === '--summary') summary = value;
    else if (key === '--docs') legacyDocsPassed = true;
  }

  if (type && !['Type-A', 'Type-B', 'Type-0', 'Type-D'].includes(type)) {
    return { ok: false, reason: '--type 必须是 Type-A / Type-B / Type-0 / Type-D 之一' };
  }

  const { content: proposalContent, state: proposalState } = loadAnyReport(proposalPath);
  const rejected = isProposalRejected(proposalState);

  if (!rejected) {
    if (!isProposalApproved(proposalState)) {
      return { ok: false, reason: 'proposal 尚未经用户批准（proposal-approved 须为 pass 且 by: user），不能归档' };
    }
    const verifies = proposalState.verify || [];
    const failedOrPending = verifies.filter(v => {
      const r = proposalState.result && proposalState.result[v.id];
      return !r || r.status !== 'pass';
    }).map(v => v.id);
    if (failedOrPending.length > 0) {
      return { ok: false, reason: `proposal 尚有未通过的 verify 项: ${failedOrPending.join(', ')}` };
    }
  }

  const proposalName = path.basename(proposalPath, '.md');
  const suffix = rejected ? 'rejected' : 'merged';
  const archiveProposalName = `${proposalName}-${todaySuffix()}-${suffix}.md`;
  const archiveProposalPath = path.join(ARCHIVE_DIR, archiveProposalName);

  ensureDir(ARCHIVE_DIR);

  if (!proposalState.result) proposalState.result = {};
  proposalState.result['archive-completed'] = {
    status: 'pass',
    choice: suffix,
    note: `已归档到 ${archiveProposalPath}`,
    by: 'machine',
  };
  const finalStatus = deriveProposalStatus(proposalState);
  proposalState.result['proposal-status'] = {
    status: finalStatus,
    choice: finalStatus,
    note: '',
    by: 'machine',
  };

  saveAnyReport(proposalPath, proposalContent, proposalState);
  fs.renameSync(proposalPath, archiveProposalPath);

  let indexUpdated = false;
  if (summary && summary.trim()) {
    appendArchiveIndex(proposalName, archiveProposalName, type, summary);
    indexUpdated = true;
  }

  let healthInfo;
  if (!rejected) {
    const appState = loadState();
    if (appState) {
      recordHealthChange(appState);
      const h = evaluateHealth(appState, loadConfig());
      healthInfo = {
        changes_since_check: h.changes_since_check,
        total_changes: h.total_changes,
        checks_completed: h.checks_completed,
        health_due: h.health_due,
        health_advisory: h.health_advisory,
        system_upgrade_advisory: h.system_upgrade_advisory,
      };
    }
  }

  const out = {
    ok: true,
    proposal: proposalPath,
    archived_to: archiveProposalPath,
    proposal_status: finalStatus,
    index_updated: indexUpdated,
    health: healthInfo,
  };
  if (legacyDocsPassed) {
    out.note = 'v3.0 起已取消设计文档副本拷贝与 SemVer 版本块，--docs 参数已忽略（设计文档历史由 Git 追溯）。';
  }
  return out;
}

function cmdHealth(args) {
  const sub = args[0] || 'status';
  const state = loadState();
  if (!state) return { ok: false, reason: '未初始化，请运行 bwf init' };
  const cfg = loadConfig();

  if (sub === 'status') {
    return { ok: true, health: evaluateHealth(state, cfg) };
  }

  if (sub === 'tick') {
    recordHealthChange(state);
    return {
      ok: true,
      action: 'tick',
      note: args.slice(1).join(' ') || undefined,
      health: evaluateHealth(state, cfg),
    };
  }

  if (sub === 'done') {
    const h = ensureHealthState(state);
    h.changes_since_check = 0;
    h.checks_completed = Number(h.checks_completed || 0) + 1;
    h.last_check_at = now();
    h.first_change_at = null;
    h.snoozed_until_changes = 0;
    saveState(state);
    return { ok: true, action: 'done', health: evaluateHealth(state, cfg) };
  }

  if (sub === 'snooze') {
    const n = parseInt(args[1], 10);
    const delta = (!Number.isNaN(n) && n > 0) ? n : 3;
    const h = ensureHealthState(state);
    h.snoozed_until_changes = Number(h.changes_since_check || 0) + delta;
    saveState(state);
    return {
      ok: true,
      action: 'snooze',
      snoozed_for_changes: delta,
      health: evaluateHealth(state, cfg),
    };
  }

  if (sub === 'enable' || sub === 'disable') {
    const h = ensureHealthState(state);
    h.enabled = sub === 'enable';
    saveState(state);
    return { ok: true, action: sub, health: evaluateHealth(state, cfg) };
  }

  return {
    ok: false,
    reason: `未知 health 子命令: ${sub}（支持 status / tick / done / snooze [N] / enable / disable）`,
  };
}

function validateNoticeBlock(notice, reportFilePath, errors) {
  if (notice === undefined || notice === null) return;
  if (!Array.isArray(notice)) {
    errors.push(`${reportFilePath}: notice 必须是数组`);
    return;
  }
  const seen = new Set();
  for (const n of notice) {
    if (!n || typeof n !== 'object') {
      errors.push(`${reportFilePath}: notice 每项必须是对象`);
      continue;
    }
    if (!n.id) errors.push(`${reportFilePath}: notice 项缺少 id`);
    if (!n.desc) errors.push(`${reportFilePath}: notice 项 ${n.id || '?'} 缺少 desc`);
    if (n.id) {
      if (seen.has(n.id)) errors.push(`${reportFilePath}: notice id "${n.id}" 重复`);
      seen.add(n.id);
    }
    if (n.level && !['info', 'warn', 'error'].includes(n.level)) {
      errors.push(`${reportFilePath}: notice 项 ${n.id || '?'} level 必须是 info/warn/error 之一`);
    }
  }
}

function collectHumanVerifyWarnings(reportState, filePath, warnings) {
  const hvs = Array.isArray(reportState.human_verify) ? reportState.human_verify : [];
  const res = (reportState.result && typeof reportState.result === 'object') ? reportState.result : {};
  for (const hv of hvs) {
    if (hv && hv.id && !Object.prototype.hasOwnProperty.call(res, hv.id)) {
      warnings.push(`${filePath}: human_verify "${hv.id}" 未在 result 中初始化（若属条件触发项，未命中时请勿写入 human_verify）`);
    }
  }
}

function cmdValidate() {
  const errors = [];
  const warnings = [];

  if (!fs.existsSync(STATE_FILE)) errors.push('state.yaml 不存在');
  if (!fs.existsSync(CONFIG_FILE)) errors.push('bworkflow.yaml 不存在');

  const state = loadState();
  if (state) {
    if (!state.version) errors.push('state.version 缺失');
    if (!state.project) errors.push('state.project 缺失');
    if (!state.current_stage) errors.push('state.current_stage 缺失');
    if (state.current_stage && !STAGES[state.current_stage]) {
      errors.push(`未知 current_stage: ${state.current_stage}`);
    }
  }

  for (const stage of Object.keys(STAGES)) {
    const p = reportPath(stage);
    if (fs.existsSync(p)) {
      const bare = bareMachineBlockWarning(p);
      if (bare) errors.push(bare);
      try {
        const { state: reportState } = loadReport(stage);
        validateNoticeBlock(reportState.notice, p, errors);
        collectHumanVerifyWarnings(reportState, p, warnings);
      } catch (e) {
        errors.push(`${p} 解析失败: ${e.message}`);
      }
    }
  }

  if (fs.existsSync(CHANGES_DIR)) {
    const files = fs.readdirSync(CHANGES_DIR).filter(f => f.endsWith('.md'));
    for (const f of files) {
      const p = path.join(CHANGES_DIR, f);
      const bare = bareMachineBlockWarning(p);
      if (bare) errors.push(bare);
      try {
        const { state: reportState } = loadAnyReport(p);
        validateNoticeBlock(reportState.notice, p, errors);
        collectHumanVerifyWarnings(reportState, p, warnings);
      } catch (e) {
        errors.push(`${p} 解析失败: ${e.message}`);
      }
    }
  }

  if (errors.length === 0) {
    const out = { ok: true, message: '验证通过' };
    if (warnings.length > 0) out.warnings = warnings;
    return out;
  }
  return { ok: false, reason: errors.join('; '), warnings: warnings.length ? warnings : undefined };
}

function cmdHelp() {
  return {
    ok: true,
    message: `
用法: node .b_workflow/bin/bwf.js <command> [args]

命令:
  init [project-name]       初始化 .b_workflow/ 与 bworkflow.yaml
  status                    输出当前阶段、阻塞项、外环体检节拍与下一步建议
  verify <stage|proposal-path>
                            运行阶段报告或 proposal 的 [M-cmd] verify 命令
  result <stage|proposal-path> <id> <choice> [note]
                            记录人对 human_verify 项的选择（choice 可填选项 id 或中文文案）
  transition <stage>        在门禁满足时推进当前阶段（变更：S6；体检：SH）
  guard <stage>             检查进入某阶段的前置条件
  archive <proposal-path> [--type <Type>] [--summary "<一句话变更>"]
                            轻量归档 proposal（移入 Document/archive/，自动累加体检计数）
  health <status|tick|done|snooze|enable|disable> [arg]
                            查询或更新外环架构体检节拍计数
  validate                  校验状态与报告格式

阶段: ${Object.keys(STAGES).join(', ')}
`.trim(),
  };
}

// ============================================================================
// 主入口
// ============================================================================

function main() {
  const [cmd, ...args] = process.argv.slice(2);

  const handlers = {
    init: cmdInit,
    status: cmdStatus,
    verify: cmdVerify,
    result: cmdResult,
    transition: cmdTransition,
    guard: cmdGuard,
    archive: cmdArchive,
    health: cmdHealth,
    validate: cmdValidate,
    help: cmdHelp,
  };

  const handler = handlers[cmd] || cmdHelp;
  const result = handler(args);
  console.log(JSON.stringify(result, null, 2));
  process.exit(result.ok ? 0 : 1);
}

if (require.main === module) {
  main();
} else {
  module.exports = { loadYaml, dumpYaml };
}
