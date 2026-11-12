# 师生分端与独立子系统网页 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement task-by-task. Steps use checkbox syntax for tracking.

**Goal:** 为原六分类提供独立网页，教师学生分开登录及展示。
**Architecture:** 复用Next页面业务组件，新增显式师生路由适配与纯函数导航；Bearer会话分端存储，后台登录先验证目标端角色。保留旧深链并迁移已有会话。
**Tech Stack:** Next.js pages router、React、Ant Design、Express、MariaDB。
**Spec:** docs/superpowers/specs/2026-11-09-role-subsystem-pages-design.md（用户2026-11-09批准）

## Global Constraints

- 共用数据库与现有业务服务，不改写历史记录。
- 服务器身份与原业务权限决定访问，不信任网址端标记。
- 在当前用户指定目录实施；本项目没有Git元数据，不创建或提交Git仓库。
- 用户已同意实施，按当前会话直接执行，不重复申请同一范围授权。

## Review Focus

- 同浏览器两端登录和退出互不覆盖。
- 旧链接携带课次、事件及工具返回上下文不丢失。
- 学生直接输入教师或管理路径不渲染管理内容。
- 动态路径参数与查询同名时以路径为准；未知路径不静默进入其他系统。
- 权限不足的用户不加载不应读取的管理资料。

### Task 1: 路由与会话边界
**Files:** 新建next/components/local-operations/role-routes.ts、local/login-audience.cjs；修改local/server.cjs；新建local/test-role-pages.cjs。
**Interfaces:** audienceForRole(role)、tokenKeyFor(audience)、parseRoleRoute(path,query)、roleDestination(audience,query)、loginAudienceAllowed(role,audience)。具体地址遵照设计。
- [x] 添加纯路由与身份测试，先观察不存在功能的断言失败。
- [x] 实现纯路由解析、限定内部返回地址、原查询上下文兼容及服务端创建session前的角色验证。
- [x] 运行测试及本地身份接口测试（teacher/student/admin、错误身份无新session）。

### Task 2: 独立页面及登录适配
**Files:** 新建next/pages/teacher/[[...path]].tsx、next/pages/student/[[...path]].tsx；修改next/pages/local-teaching.tsx；新增角色登录组件；必要时更新local/tsconfig.json。
**Interfaces:** 复用TeachingApp，按URL路径派生module/subsystem与token；现有工具仍收到兼容query。
- [x] 扩充任务1测试覆盖深链回跳、路径冲突、保留工具状态、教师端拒绝学生。
- [x] 实现两端路由、登录页、旧会话验证迁移和旧路径跳转；退出与401只清理当前端。
- [x] 原导航回调生成真实独立功能地址；非法路径显示拒绝，登录后恢复合法深链。
- [x] 路由测试、旧subsystems测试和类型检查通过。

### Task 3: 师生内容与上手
**Files:** 修改subsystem-portal.tsx、original-shell.tsx及相关CSS；新增师生使用说明。
- [x] 补充角色可见性测试：学生无教学管理/案例配置/全局总览，保留模型与被授权操作。
- [x] 门户与子系统首页按身份显示不同标题、行动与指南；教师有备课发布评阅，学生有学习任务实验反馈。
- [x] 浏览器分别验证师生门户、六系统地址、深链刷新、错端拒绝与双端会话；记录证据。
- [x] 运行local/test.cjs、test-access.cjs、test-subsystems.cjs、新测试与本地类型检查，评审实际变更，更新文档。

验收边界：上述本地业务、权限与路由验证完成；旧Jest模板测试因getHello缺失未通过，手机全流程未专项验收。详见同目录progress文档及根目录师生端使用说明。
