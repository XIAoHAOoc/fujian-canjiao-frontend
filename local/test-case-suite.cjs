#!/usr/bin/env node
// Portable targeted test runner for the case-learning and practice features.
const { spawnSync } = require('node:child_process');
const { existsSync } = require('node:fs');
const path = require('node:path');

const args=process.argv.slice(2);
if(args.length>1 || args.some(arg=>arg!=='--integration')){
  console.error('用法：node local/test-case-suite.cjs [--integration]');
  process.exit(2);
}
const root=path.resolve(__dirname,'..');
const tests=['local/test-case-practice-workflow.cjs','local/test-case-learning-analytics.cjs','local/test-case-challenge.cjs','local/test-case-exploration.cjs','local/test-case-story.cjs','local/test-student-sandbox.cjs','local/test-student-growth.cjs','local/test-student-expedition.cjs','local/test-student-room.cjs','local/test-student-arcade.cjs','local/test-monitoring-explorer.cjs','local/test-monitoring-multipoint.cjs','local/test-monitoring-reader.cjs','local/test-student-evidence-review.cjs','local/test-student-evidence-board.cjs','local/test-monitoring-location.cjs','local/test-diffusion-replay.cjs','local/test-diffusion-controlled-study.cjs','local/test-diffusion-parameter-sweep.cjs','local/test-diffusion-parameter-matrix.cjs','local/test-student-study.cjs','local/test-student-tool-workbench.cjs','local/test-diffusion-investigation.cjs','local/test-diffusion-spatial-comparison.cjs','local/test-student-monitoring-placement.cjs','local/test-student-monitoring-strategy.cjs','local/test-student-resource-comparison.cjs','local/test-student-phase-review.cjs','local/test-student-sampling-overlay.cjs','local/test-student-model-sample-comparison.cjs','local/test-student-sample-run-comparison.cjs','local/test-student-sampling-plan-comparison.cjs','local/test-student-resource-run-comparison.cjs','local/test-student-exploration-route.cjs','local/test-student-exploration-navigation.cjs','local/test-student-exploration-notebook.cjs','local/test-student-exploration-source-link.cjs'];
if(args.includes('--integration')){
  if(process.env.FJCJ_CASE_TEST_DB_PORT===undefined && !existsSync(path.join(root,'.local','config.json'))){
    console.error('集成测试需要专用 MariaDB：请配置本地课堂环境，或设置 FJCJ_CASE_TEST_DB_PORT、FJCJ_CASE_TEST_DB_USER、FJCJ_CASE_TEST_DB_PASSWORD。');
    process.exit(2);
  }
  tests.push('local/test-case-learning.cjs');
}
const result=spawnSync(process.execPath,['--test',...tests],{cwd:root,stdio:'inherit'});
if(result.error){console.error(result.error.message);process.exit(1);}
process.exit(result.status ?? 1);
