# CLAUDE.md

项目定位、目录职责、单集生产流与红线以根目录 [AGENTS.md](AGENTS.md) 为准。

## BWorkflow 激活约定

本项目启用 BWorkflow 交付流程。每条提问前，提问提交 hook（如 Claude Code 的 `UserPromptSubmit`）
会注入 `bwf.js status` 的结果。请据此行动：

1. **若 status 报未初始化** → 先引导用户走 S0 定级（调 `/S0-delivery-grade`），不要直接开工。
2. **否则按注入的 `current_stage` 调对应 skill**
   （S0→`/S0-delivery-grade` … S6→`/S6-delivery-change`，轻量模式设计锁定→`/SL-delivery-design`；
   S6 proposal 实现并验证通过后归档用 `/S6-archive`）。
3. **拎出人要判的点**：把 status 里的 [V] 查证项 / [H] 判断项以选择题形式交给用户，
   **不替用户下结论**；用户选择后由你调 `node .b_workflow/bin/bwf.js result <stage> <id> <choice-id>` 落库
   （`<choice-id>` 为报告 `human_verify.options[].id`，如 `va-accept`）。
4. **不直接编辑** `.b_workflow/state.yaml` 及报告末尾的 `verify / human_verify / result` 机器块；
   只通过 `node .b_workflow/bin/bwf.js` 维护。报告正文可以直接写。
5. **报告只写流程完成情况，不写项目决策**：报告（`.b_workflow/reports/`）只精炼记录本阶段门禁结论、
   `result`、待决 [V]/[H]、下一步与决策索引。**项目决策（方案 / 取舍 / 接口 / 范围 / 根因）一律沉淀到
   项目正式文档目录**（由项目约定，未约定时询问用户一次），报告里只放指向该文档的指针，
   绝不把决策正文写进报告。
6. 跨阶段门禁以上游报告的 `result` 为唯一可信来源，不要用 `test -f` 冒充。
