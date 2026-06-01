# MyMenu v1.0 MVP Implementation Plan — 总览

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 构建 MyMenu v1.0 MVP——一个 Web 应用，让用户管理个人菜谱、生成可配置菜单、自动汇总采购清单。

**Architecture:** 前后端分离 monorepo（pnpm workspaces）。前端 React + Vite + TailwindCSS + shadcn/ui；后端 NestJS + Prisma + PostgreSQL + JWT。Docker Compose 跨平台部署（Windows 开发、Linux 生产）。

**Tech Stack:** Node.js 20, TypeScript 5, pnpm 9, React 18, Vite 5, NestJS 10, Prisma 5, PostgreSQL 15, TailwindCSS 3, shadcn/ui, JWT, Docker.

**Spec Reference:** `docs/superpowers/specs/2026-06-01-mymenu-design.md`

---

## 阶段文件

| 阶段 | 文档 | 估时 | 目标 |
|------|------|------|------|
| **P0** | [`P0-scaffolding.md`](./P0-scaffolding.md) | 3-4 天 | 脚手架 + 用户注册登录 |
| **P1** | [`P1-recipes.md`](./P1-recipes.md) | 5-7 天 | 菜谱 CRUD 完整 |
| **P2** | [`P2-menus.md`](./P2-menus.md) | 5-7 天 | 菜单生成 + 采购清单 |
| **P3** | [`P3-polish.md`](./P3-polish.md) | 3-5 天 | 基础调料、种子、部署、测试 |

**累计 16-23 天**（4-6 周），按顺序执行，每个阶段产出可独立演示的版本。

---

## 仓库结构（最终）

```
MyMenu/
├── apps/
│   ├── api/                       # NestJS 后端
│   └── web/                       # React 前端
├── packages/
│   └── shared-types/              # 前后端共享 TS 类型
├── docker/
│   ├── api.dev.Dockerfile
│   ├── web.dev.Dockerfile
│   ├── api.Dockerfile
│   ├── web.Dockerfile
│   ├── nginx.conf
│   └── postgres-init/01-extensions.sql
├── scripts/
│   ├── backup.sh
│   └── restore.sh
├── docker-compose.dev.yml
├── docker-compose.prod.yml
├── package.json
├── pnpm-workspace.yaml
├── .env.example
├── README.md
└── docs/superpowers/
    ├── specs/2026-06-01-mymenu-design.md
    └── plans/                     # 本目录
```

---

## 跨阶段约定

- **测试**：
  - 后端 e2e 测试：`apps/api/test/*.e2e-spec.ts`，用 supertest
  - 后端单元测试：`apps/api/src/**/*.spec.ts`，用 vitest
  - 核心算法（`menu-generator.service.ts` + `shopping-list.service.ts`）必须 100% 覆盖
- **Git**：每个任务完成后单独 commit，使用 Conventional Commits 格式
- **代码风格**：遵循每个工具的默认配置（prettier + eslint）
- **包管理**：所有路径用 workspace 引用（`workspace:*`），不用 `file:` 路径

---

## 跨阶段验证

完成所有阶段后，必须能完整跑通：

```bash
git clone <repo> && cd MyMenu
pnpm install
docker compose -f docker-compose.dev.yml up -d
docker compose exec api pnpm prisma migrate deploy
docker compose exec api pnpm prisma db seed
# 浏览器访问 http://localhost:5173
# 1. 注册新用户
# 2. 创建 3 道菜谱（不同类型）
# 3. 添加基础调料
# 4. 创建 1 套菜单配置（如 3 菜 = 1 荤 + 1 小荤 + 1 素）
# 5. 生成 7 天菜单
# 6. 查看采购清单（合并正确、调料已过滤）
```

---

## 实施流程

1. 按顺序执行 P0 → P1 → P2 → P3
2. 每个阶段完成后跑该阶段的验证清单
3. 跨阶段开始前先确保上一阶段已 commit 并工作正常
4. 如有问题，回滚到上一个 commit 而不是修复
