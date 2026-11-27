#!/usr/bin/env node
/**
 * BWorkflow Runtime (bwf.js)
 *
 * 职责：以确定性脚本维护项目 .b_workflow/ 目录内的状态机与阶段报告。
 * Claude Code 可直接创建/编辑 .b_workflow/reports/ 下的报告文件正文；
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
const DESIGN_BEGIN_MARKER = '<!-- BEGIN_BWF_DESIGN_STATE -->';
const DESIGN_END_MARKER = '<!-- END_BWF_DESIGN_STATE -->';

const CHANGES_DIR = 'Document/changes';
const ARCHIVE_DIR = 'Document/archive';
const DESIGN_DIR = 'Document';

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
    // S1 为软 gate，无稳定机器信号可作前置；S2 入口由 S0.mode-chosen（传递）+ 人就绪软控，
    // 真正的关卡是 S2 自身硬 gate（design-approved）。故不再要求 S1.report-exists。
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
    },
    requires: [],
  },
};

const MODE_PATHS = {
  full: ['S0', 'S1', 'S2', 'S3', 'S4', 'S5'],
  lightweight: ['S0', 'SL', 'S4', 'S5'],
};

// 选项 id → state.project.mode（2026-07 起：human_verify.options 以稳定 id 裁决，文案可自由改）
const MODE_OPTION_ID_TO_MODE = {
  'mode-full': 'full',
  'mode-light': 'lightweight',
};
// 兼容旧报告（v1.x，option 无 id）：中文裁决文案 → 模式。无 option id 时回退到此表。
const MODE_CHOICE_TO_MODE = {
  '完整模式': 'full',
  '轻量模式': 'lightweight',
  '快速轻量通道': 'lightweight',
};

// 解析用户输入到某个 option：先按稳定 id 命中，回退到中文文案（兼容旧报告）。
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
// 文件 IO
// ============================================================================

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

const DEFAULT_REPORT_STATE = { verify: [], human_verify: [], result: {}, notice: [] };
const DEFAULT_DESIGN_STATE = { version: '1.0.0', changelog: [] };

function cloneDefault(defaultState) {
  return JSON.parse(JSON.stringify(defaultState));
}

// 通用：从带 HTML 注释 marker 包裹的 YAML 机器块中读取 { content, state }。
// content 为 marker 之前的正文（trimEnd）；文件不存在时 content 为 ''。
function loadMarkedBlock(filePath, beginMarker, endMarker, defaultState) {
  if (!fs.existsSync(filePath)) {
    return { content: '', state: cloneDefault(defaultState) };
  }
  const text = fs.readFileSync(filePath, 'utf8');
  const start = text.indexOf(beginMarker);
  const end = text.indexOf(endMarker);
  if (start === -1 || end === -1) {
    return { content: text, state: cloneDefault(defaultState) };
  }
  let yamlText = text.slice(start + beginMarker.length, end).trim();
  // 去掉可选的 ```yaml ... ``` 围栏
  if (yamlText.startsWith('```yaml')) {
    yamlText = yamlText.slice(7).trimStart();
  }
  if (yamlText.endsWith('```')) {
    yamlText = yamlText.slice(0, -3).trimEnd();
  }
  const state = loadYaml(yamlText) || cloneDefault(defaultState);
  return { content: text.slice(0, start).trimEnd(), state };
}

// 通用：把 { content, state } 写回带 marker 的 YAML 机器块。
// 注意：yamlText 后直接跟 ``` 围栏（无多余空行），所有写入路径统一为此格式。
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

// 检测裸机器块：文件存在、缺 BEGIN/END marker、但含 ```yaml 围栏且内有 verify/human_verify/result 键。
// 裸 yaml 块 runtime 不识别（loadMarkedBlock 静默返回默认空 state），verify 会空跑；
// verify / result / validate 用它给出显式告警。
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
// proposal / design 文档辅助函数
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

function loadAnyReport(filePath) {
  return loadMarkedBlock(filePath, BEGIN_MARKER, END_MARKER, DEFAULT_REPORT_STATE);
}

function saveAnyReport(filePath, content, state) {
  saveMarkedBlock(filePath, BEGIN_MARKER, END_MARKER, content, state);
}

function loadDesignState(docPath) {
  return loadMarkedBlock(docPath, DESIGN_BEGIN_MARKER, DESIGN_END_MARKER, DEFAULT_DESIGN_STATE);
}

function saveDesignState(docPath, content, state) {
  saveMarkedBlock(docPath, DESIGN_BEGIN_MARKER, DESIGN_END_MARKER, content, state);
}

function bumpVersion(version, segment) {
  const [major, minor, patch] = String(version).split('.').map(Number);
  if (Number.isNaN(major) || Number.isNaN(minor) || Number.isNaN(patch)) {
    return '1.0.0';
  }
  if (segment === 'major') return `${major + 1}.0.0`;
  if (segment === 'minor') return `${major}.${minor + 1}.0`;
  return `${major}.${minor}.${patch + 1}`;
}

function deriveProposalStatus(state) {
  const result = state.result || {};
  const approved = result['proposal-approved'];
  const rejected = approved && approved.status === 'fail';
  if (rejected) return 'REJECTED';

  const archive = result['archive-completed'];
  if (archive && archive.status === 'pass') return 'ARCHIVED';

  const verifies = state.verify || [];
  const allMachinePass = verifies.every(v => {
    const r = result[v.id];
    return r && r.status === 'pass';
  });
  const approvedPass = approved && approved.status === 'pass' && approved.by && approved.by.startsWith('user');

  if (approvedPass && allMachinePass) return 'IMPLEMENTED';
  if (approvedPass) return 'APPROVED';
  return 'PROPOSED';
}

function refreshProposalStatus(state) {
  const newStatus = deriveProposalStatus(state);
  state.result['proposal-status'] = {
    status: newStatus,
    choice: newStatus,
    note: '',
    by: 'machine',
  };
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

function hasApprovedProposal() {
  const s6 = loadReport('S6');
  const r = s6.state.result && s6.state.result['proposal-approved'];
  if (r && r.status === 'pass' && r.by && r.by.startsWith('user')) return true;

  for (const p of listProposals()) {
    const { state } = loadAnyReport(p);
    const ps = state.result && state.result['proposal-status'];
    if (ps && (ps.choice === 'APPROVED' || ps.choice === 'IMPLEMENTED' || ps.choice === 'ARCHIVED')) {
      return true;
    }
  }
  return false;
}

// ============================================================================
// loop / escalation helpers —— 已移除（2026-07）
// 「同一验收项两轮同根因未过必须升级」改由规则承载：见 rules/S6-需求变更.md，
// Agent 在 S5 报告中标记每验收项本轮第 N 次失败，N>=2 且同根因时自行生成 [H] loop-escalation。
// runtime 不再维护 loop_context / cycle 计数 / 动态注入。
// ============================================================================

// ============================================================================
// 状态机逻辑
// ============================================================================

function now() {
  return new Date().toISOString();
}

function getResult(stage, id) {
  const { state } = loadReport(stage);
  return state.result && state.result[id];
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

  // 规范存储：有稳定 id 则存 id（2026-07 起），否则存原始文案（旧报告兼容）。
  const record = {
    status,
    choice: opt && opt.id ? opt.id : choice,
    note,
    by,
  };
  if (opt && opt.choice) record.choice_text = opt.choice;
  state.result[id] = record;

  // 若操作对象是 proposal 文件，自动推导并维护 proposal-status
  if (isProposal) refreshProposalStatus(state);
  saveEither(isProposal, stage, content, state);

  const result = { id, status, choice, note, by };
  if (then) result.then = then;
  return result;
}

function resolveVerifyCommand(stage, v) {
  const cfg = loadConfig();
  const stageCfg = cfg && cfg.verify && cfg.verify[stage];
  // config 显式覆盖即优先生效；否则用报告里的 run 原文。
  if (stageCfg && stageCfg[v.id] != null) return stageCfg[v.id];
  return v.run;
}

function runVerify(stage) {
  const isProposal = isProposalPath(stage);
  const { content, state } = isProposal ? loadAnyReport(stage) : loadReport(stage);
  if (!state.verify) state.verify = [];

  const results = {};
  for (const v of state.verify) {
    let passed = false;
    let error = null;
    try {
      const cmd = isProposal ? v.run : resolveVerifyCommand(stage, v);
      if (!cmd) {
        error = 'missing run command';
      } else {
        execSync(cmd, { stdio: 'pipe', cwd: process.cwd() });
        passed = true;
      }
    } catch (e) {
      passed = false;
      error = e.stderr ? e.stderr.toString().trim() : e.message;
      if (v.degrade_if_no_git === 'agent-self-report' && !fs.existsSync(path.join(process.cwd(), '.git'))) {
        passed = true;
        error = '[弱判定] 工程无 git，由 agent 自报；实际提交状态待人复核';
      }
    }
    results[v.id] = { passed, error };
  }

  // 更新 result 中对应的机器项（若有）
  if (!state.result) state.result = {};
  for (const v of state.verify) {
    state.result[v.id] = {
      status: results[v.id].passed ? 'pass' : 'fail',
      choice: results[v.id].passed ? 'passed' : 'failed',
      note: results[v.id].error || '',
      by: 'machine',
    };
  }

  // 若操作对象是 proposal 文件，自动推导并维护 proposal-status
  if (isProposal) refreshProposalStatus(state);
  saveEither(isProposal, stage, content, state);
  return results;
}

function checkGuard(stage) {
  const state = loadState();
  if (!state) return { ok: false, reason: 'state.yaml 不存在，请先 bwf init', failures: [], warnings: [] };

  const cfg = STAGES[stage];
  const mode = state.project && state.project.mode;

  // failures = 阻塞（结构性）；warnings = 提示（上游 requires 未决，不阻塞；硬 gate 由人判守住）
  const failures = [];
  const warnings = [];

  for (const req of cfg.requires) {
    if (req.or) {
      // S4 的特殊情况：S2 或 SL 通过即可
      const altStage = req.or;
      const altReq = { stage: altStage, result: req.result, status: req.status };
      const mainOk = checkSingleRequirement(req);
      const altOk = checkSingleRequirement(altReq);
      if (!mainOk && !altOk) warnings.push(`${req.stage}.${req.result} 或 ${altStage}.${req.result} 未通过（提示）`);
    } else {
      if (!checkSingleRequirement(req)) warnings.push(`${req.stage}.${req.result} 未通过（提示）`);
    }
  }

  // 模式路径（结构性，仍阻塞）：阶段必须属于当前模式
  const current = state.current_stage;
  // 特例：从 S6 回 S2/SL 属于变更循环重入（含跨模式重锁），不检查模式路径
  const s6Relock = current === 'S6' && (stage === 'S2' || stage === 'SL');
  // S6 是模式无关的变更入口，任何阶段均可进入，不参与模式路径校验
  const isChangeEntry = stage === 'S6';
  if (mode && MODE_PATHS[mode] && !MODE_PATHS[mode].includes(stage) && !s6Relock && !isChangeEntry) {
    failures.push(`阶段 ${stage} 不在 ${mode} 模式路径中`);
  }

  if (s6Relock && !hasApprovedProposal()) {
    warnings.push('从 S6 回 S2/SL 需要已批准的 proposal（提示）');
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

  // 人判项必须由用户确认；机器项由 machine 通过即可
  const isHuman = (state.human_verify || []).some(h => h.id === req.result);
  if (isHuman) {
    return r.by && r.by.startsWith('user');
  }
  return r.by && (r.by.startsWith('user') || r.by === 'machine');
}

// (S2 中途降级已移除（2026-07）：默认轻量，完整模式为 S0 一次性 opt-in；hasDowngradeToSL 删除)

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
    version: '1.0.0',
    project: {
      name: projectName,
      mode: null,
      initialized_at: now(),
    },
    current_stage: 'S0',
    stage_history: [{ stage: 'S0', entered_at: now() }],
  };
  saveState(state);

  if (!fs.existsSync(CONFIG_FILE)) {
    const cfg = {
      version: '1.0.0',
      project: projectName,
      verify: {
        S4: {
          tests: 'npm test',
          build: 'npm run build',
          'quality-gates-passed': 'npm run quality',
        },
        S5: {
          'acceptance-scenarios-passed': 'npm run smoke',
        },
        package: {
          build: 'npm run build',
          dist: 'npm run dist',
        },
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
  const report = reportPath(current);
  const reportExists = fs.existsSync(report);

  const blockers = [];
  if (!reportExists) blockers.push(`当前阶段报告不存在: ${report}`);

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

  // 扫描 Document/changes/ 中的未归档 proposal
  const pendingProposals = [];
  for (const p of listProposals()) {
    const { state: ps } = loadAnyReport(p);
    const st = ps.result && ps.result['proposal-status'];
    const archived = st && (st.choice === 'ARCHIVED' || st.choice === 'REJECTED');
    if (st && !archived) {
      pendingProposals.push({ file: path.basename(p), status: st.choice || 'PROPOSED' });
    }
  }

  // 决策 2：S5 通过即阶段结束，无线性下一阶段；变更进 S6。仅在此情形下给人一句提示，其余阶段 undefined（JSON 序列化省略）。
  const s5Done = current === 'S5'
    && reportState.result && reportState.result['value-accepted']
    && reportState.result['value-accepted'].status === 'pass';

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
    advisory: s5Done
      ? 'S5 已通过，价值已交付；无线性下一阶段。如需变更，进入 S6（transition S6）。'
      : undefined,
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
  // 裸机器块告警须在 setResult 前检测：写入后 runtime 会补写标记块，事后检测不再触发
  const warning = bareMachineBlockWarning(isProposalPath(stage) ? stage : reportPath(stage));
  // 校验 choice 是否命中 human_verify.options（按稳定 id 优先，回退中文文案），避免无效输入沉默写入 pending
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

  // 模式裁决通过后同步到 state.yaml（仅 S0 mode-chosen；S2 中途降级已移除）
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
    return { ok: false, reason: '用法: bwf archive <proposal-path> --type <Type-A|B|0|D> --docs <list>' };
  }
  if (!fs.existsSync(proposalPath)) {
    return { ok: false, reason: `proposal 不存在: ${proposalPath}` };
  }

  let type = null;
  let docs = [];
  for (let i = 1; i < args.length; i += 2) {
    const key = args[i];
    const value = args[i + 1];
    if (key === '--type') type = value;
    if (key === '--docs') docs = value ? value.split(',').map(s => s.trim()).filter(Boolean) : [];
  }

  if (!type || !['Type-A', 'Type-B', 'Type-0', 'Type-D'].includes(type)) {
    return { ok: false, reason: `--type 必须是 Type-A / Type-B / Type-0 / Type-D 之一` };
  }

  const { content: proposalContent, state: proposalState } = loadAnyReport(proposalPath);
  const ps = proposalState.result && proposalState.result['proposal-status'];
  const status = ps ? ps.choice : '';
  if (status !== 'APPROVED' && status !== 'IMPLEMENTED') {
    return { ok: false, reason: `proposal 当前状态为 ${status || 'PROPOSED'}，必须先批准并验证通过才能归档` };
  }

  // 从 proposal 文件名提取编号
  const proposalName = path.basename(proposalPath, '.md');
  const match = proposalName.match(/proposal-(\d+)/);
  const proposalNumber = match ? match[1] : proposalName;

  // 确定 merge order 与 bump 规则
  const bumpRules = {
    'Type-0': { constitution: 'major', spec: 'minor', plan: 'minor', domainModel: 'minor' },
    'Type-A': { spec: 'minor', plan: 'patch', domainModel: 'patch' },
    'Type-B': { plan: 'patch', domainModel: 'patch' },
    'Type-D': { plan: 'patch', domainModel: 'patch' },
  };
  const rules = bumpRules[type];

  // 排序 docs：constitution > spec > domain-model > plan
  const order = ['constitution.md', 'spec.md', 'design/domain-model.md'];
  const sortedDocs = docs.slice().sort((a, b) => {
    const ia = order.indexOf(a);
    const ib = order.indexOf(b);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a.localeCompare(b);
  });

  const archivedDocs = [];
  const updatedDocs = [];

  ensureDir(ARCHIVE_DIR);

  for (const doc of sortedDocs) {
    const docPath = path.join(DESIGN_DIR, doc);
    if (!fs.existsSync(docPath)) {
      return { ok: false, reason: `受影响文档不存在: ${docPath}` };
    }

    const { content, state } = loadDesignState(docPath);
    const oldVersion = state.version || '1.0.0';

    // 复制旧版到 archive
    const baseName = path.basename(doc, '.md');
    const archiveName = `${baseName}-v${oldVersion}.md`;
    const archivePath = path.join(ARCHIVE_DIR, archiveName);
    fs.copyFileSync(docPath, archivePath);
    archivedDocs.push({ doc, from: docPath, to: archivePath, version: oldVersion });

    // bump 版本
    let segment = 'patch';
    if (doc === 'constitution.md' && rules.constitution) segment = rules.constitution;
    else if (doc === 'spec.md' && rules.spec) segment = rules.spec;
    else if (doc === 'design/domain-model.md' && rules.domainModel) segment = rules.domainModel;
    else if (doc.startsWith('plan-') && rules.plan) segment = rules.plan;

    state.version = bumpVersion(oldVersion, segment);
    if (!Array.isArray(state.changelog)) state.changelog = [];
    state.changelog.push({
      date: new Date().toISOString().slice(0, 10),
      proposal: proposalNumber,
      type,
      summary: `归档合并 proposal-${proposalNumber}`,
    });

    saveDesignState(docPath, content, state);
    updatedDocs.push({ doc, from: oldVersion, to: state.version });
  }

  // 移动 proposal 到 archive
  const archiveProposalName = `${proposalName}-${todaySuffix()}-merged.md`;
  const archiveProposalPath = path.join(ARCHIVE_DIR, archiveProposalName);

  if (!proposalState.result) proposalState.result = {};
  proposalState.result['archive-completed'] = {
    status: 'pass',
    choice: 'archived',
    note: `已归档到 ${archiveProposalPath}`,
    by: 'machine',
  };
  const archivedStatus = deriveProposalStatus(proposalState);
  proposalState.result['proposal-status'] = {
    status: archivedStatus,
    choice: archivedStatus,
    note: '',
    by: 'machine',
  };

  saveAnyReport(proposalPath, proposalContent, proposalState);
  fs.renameSync(proposalPath, archiveProposalPath);

  return {
    ok: true,
    proposal: proposalPath,
    archived_to: archiveProposalPath,
    archived_docs: archivedDocs,
    updated_docs: updatedDocs,
    proposal_status: archivedStatus,
  };
}

function validateNoticeBlock(notice, reportPath, errors) {
  if (notice === undefined || notice === null) return;
  if (!Array.isArray(notice)) {
    errors.push(`${reportPath}: notice 必须是数组`);
    return;
  }
  const seen = new Set();
  for (const n of notice) {
    if (!n || typeof n !== 'object') {
      errors.push(`${reportPath}: notice 每项必须是对象`);
      continue;
    }
    if (!n.id) errors.push(`${reportPath}: notice 项缺少 id`);
    if (!n.desc) errors.push(`${reportPath}: notice 项 ${n.id || '?'} 缺少 desc`);
    if (n.id) {
      if (seen.has(n.id)) errors.push(`${reportPath}: notice id "${n.id}" 重复`);
      seen.add(n.id);
    }
    if (n.level && !['info', 'warn', 'error'].includes(n.level)) {
      errors.push(`${reportPath}: notice 项 ${n.id || '?'} level 必须是 info/warn/error 之一`);
    }
  }
}

function cmdValidate() {
  const errors = [];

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
      } catch (e) {
        errors.push(`${p} 解析失败: ${e.message}`);
      }
    }
  }

  // 校验 Document/changes/ 下 proposal 文件的 notice 格式
  if (fs.existsSync(CHANGES_DIR)) {
    const files = fs.readdirSync(CHANGES_DIR).filter(f => f.endsWith('.md'));
    for (const f of files) {
      const p = path.join(CHANGES_DIR, f);
      const bare = bareMachineBlockWarning(p);
      if (bare) errors.push(bare);
      try {
        const { state: reportState } = loadAnyReport(p);
        validateNoticeBlock(reportState.notice, p, errors);
      } catch (e) {
        errors.push(`${p} 解析失败: ${e.message}`);
      }
    }
  }

  return errors.length === 0
    ? { ok: true, message: '验证通过' }
    : { ok: false, reason: errors.join('; ') };
}

function cmdHelp() {
  return {
    ok: true,
    message: `
用法: node .b_workflow/bin/bwf.js <command> [args]

命令:
  init [project-name]       初始化 .b_workflow/ 与 bworkflow.yaml
  status                    输出当前阶段、阻塞项、下一步建议
  verify <stage|proposal-path>
                            运行阶段报告或 proposal 的 [M-cmd] verify 命令
  result <stage|proposal-path> <id> <choice> [note]
                            记录人对 human_verify 项的选择（choice 可填选项 id 或中文文案）
  transition <stage>        在门禁满足时推进当前阶段（变更：transition S6）
  guard <stage>             检查进入某阶段的前置条件
  archive <proposal-path> --type <Type> --docs <list>
                            归档已批准的 proposal 并回写 design 文档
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
