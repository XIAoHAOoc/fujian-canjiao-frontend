# SDD ledger — plan: docs/superpowers/plans/2026-11-09-role-subsystem-pages.md

Spec approved by user 2026-11-09. Implementing inline in existing non-Git directory.
Pre-flight: Tasks 1→2 share pure route API and Bearer login audience; Tasks 2→3 share module/subsystem resolution. Interfaces match.
Task 1: complete — role route test observed RED (missing route feature assertion) then GREEN; backend real login 3 groups passed in temporary database. No session created on wrong audience.
Task 2: routes and auth adapter implemented, awaiting browser and deep-link verification. Teacher/student tokens split; legacy token verified via server before migration; old query navigation replaced with explicit system paths.
Task 3: role-specific portal and contextual subsystem header implemented; student management pages denied, awaiting browser verification.
Execution note: repeated permission handoff is unnecessary because user has explicitly approved implementation of this design. Existing directory has no Git metadata; no worktree or commits created.
Task 2: complete — 20 live HTTP routes match catch-all role pages; actual teacher/student login, old link conversion, tool refresh and independent logout verified. Fixed old local wildcard rewrite swallowing dynamic routes (live HTTP RED→GREEN after local config restart).
Task 3: complete — actual teacher 6 systems and student portal/course visibility checked; student management URL denied. Interface/courses/access tests 3+3+3+7+8 groups passed, local tsc passed. Browser proof .local/role-pages-browser-proof.json.
Final: fixed reviewer P2 login identity switch lost deep-link context — switchAudienceReturn regression RED→GREEN, route suite 3/3.
Final: full legacy Jest suite remains red at src/app.controller.spec.ts:19 TS2339 getHello missing, before any cases run; controller/test untouched. Reported in user guide and final limitation.
Verification limitation: full mobile workflow not exercised; responsive CSS retained. No independent deployment services created, per approved spec.

Final cleanup: both fixture users logged out in browser, only current role_ui test accounts disabled, their sessions revoked and local fixture credentials removed. Final local tsc exit0; route3 and subsystem3 groups passed after final copy change.
