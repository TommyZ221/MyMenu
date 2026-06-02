# MenusPage 重新组织设计

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this design task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把 MenusPage 从"按日期倒序平铺"改为"未来 / 今天 / 已完成"三段式分组，每行加 删除 + 重新生成 按钮，让用户对菜单历史状态一目了然。

**Date:** 2026-06-02
**Architecture:**
- 前端：按 `startDate`/`endDate` 与 today 比较计算三态；UI 重新布局
- 后端：加 `POST /api/menus/:id/regenerate`（用原 config + 原日期范围覆盖）

**Tech Stack:** React 18 + Tailwind CSS（前端）；NestJS 10 + Prisma 6（后端）

---

## 背景

V2 已上线，但 MenusPage 存在三个体验问题：
1. 列表平铺，不区分"未来"和"已完成"，用户看不出哪些是即将到来的、哪些是过期菜单
2. 删除按钮缺失（虽然详情页有，但用户期望在列表里直接删）
3. 重新生成按钮缺失（详情页只有单道菜的重新生成，没有整个菜单的重新生成）

## 状态判定

**纯前端按日期计算**（不依赖后端 `status` 字段，后端 status 保持 ACTIVE/ARCHIVED 语义不变）：

| 状态 | 判定 | 视觉 |
|------|------|------|
| 未来 | `startDate > today` | 紫色徽章"未来 N 天" |
| 今天 | `endDate >= today && startDate <= today` | 绿色徽章"进行中" |
| 已完成 | `endDate < today` | 灰色徽章"已完成" + opacity 0.6 |

`today` 解释为本地日期午夜（与后端 `startDate`/`endDate` 写入时归零到 UTC 00:00:00 的字段对比时，用本地 today 字符串 `YYYY-MM-DD` 转 UTC 00:00:00 后比对）。

**边界用例**：
- 1 天菜单（startDate === endDate）落在今天 → 今天
- 跨天菜单（第 1 天是今天，最后一天是明天）→ 今天
- 跨天菜单（最后一天是昨天）→ 已完成

**排序**：
- 段内：未来 desc（最近未来在上）；今天 任意（只有 1 个或 0 个）；已完成 desc（最近在上）

## 按钮矩阵

| 状态 | 删除按钮 | 重新生成按钮 |
|------|----------|--------------|
| 未来 | ✅ | ✅ |
| 今天 | ✅ | ✅ |
| 已完成 | ✅ | ❌ |

- **删除** = `DELETE /api/menus/:id`（已存在）
- **重新生成** = `POST /api/menus/:id/regenerate`（新增）

两个操作都弹 `confirm()` 二次确认。

## 后端新端点

### `POST /api/menus/:id/regenerate`

**Files:**
- Modify: `apps/api/src/menus/menus.controller.ts`
- Modify: `apps/api/src/menus/menus.service.ts`

行为：
1. 查 menu（userId 隔离）→ 404 if not found
2. 验证 `endDate >= today` → 否则 400 "Cannot regenerate a completed menu"
3. 读 `configId` + `startDate` + `endDate` + `name`
4. 事务：
   - 删旧 menu（cascade 删 items）
   - 调 generator（复用现有 `generateMenu`）用原 config + 原日期范围
   - 写新 menu（同名）
   - 返回新 menu
5. 不返回 warnings（regenerate 假设菜足够，否则跟原 generate 一样静默降级 + warn）

**错误码**：
- 404 menu not found
- 400 endDate < today（不允许重新生成已完成的菜单）

## 前端 UI

### MenusPage.tsx 重新组织

**Files:**
- Modify: `apps/web/src/pages/MenusPage.tsx`
- Modify: `apps/web/src/lib/menus.api.ts`

布局（ASCII）：

```
┌─────────────────────────────────────────┐
│  ← 返回首页      [+ 生成新菜单]          │
├─────────────────────────────────────────┤
│  菜单历史                                │
│                                         │
│  ── 未来 (2) ─────────────────────      │
│  ┌─────────────────────────────────┐    │
│  │ 菜单名           [未来]  🗑  🔄  │    │
│  │ 2026-07-01 ~ 2026-07-02 · 8 道菜 │    │
│  └─────────────────────────────────┘    │
│                                         │
│  ── 今天 (1) ─────────────────────      │
│  ┌─────────────────────────────────┐    │
│  │ 菜单名           [进行中] 🗑  🔄 │    │
│  │ 2026-06-15 ~ 2026-06-16 · 8 道菜 │    │
│  └─────────────────────────────────┘    │
│                                         │
│  ── 已完成 (3) ───────────────────      │
│  ┌─────────────────────────────────┐    │
│  │ 菜单名           [已完成] 🗑     │    │  opacity 0.6
│  │ 2026-05-01 ~ 2026-05-02 · 8 道菜 │    │
│  └─────────────────────────────────┘    │
│                                         │
└─────────────────────────────────────────┘
```

实现要点：
- 整行不再是 `<Link>`（避免按钮被吞），改 `<div>` + `onClick` 跳详情；按钮 `<button>` 显式 `e.stopPropagation()`
- 段标题用 `sticky top-0` 黏顶（移动端体验）
- 段为空时不显示该段（不显示"未来 (0)"标题）
- 全部为空时显示空状态引导"还没有菜单"
- `🗑` = 红色文字按钮"删除"（带 hover 显示完整文字）
- `🔄` = 紫色文字按钮"重新生成"（带 hover 显示完整文字）
- 移动端按钮只显示 emoji + 鼠标悬停时显示文字 tooltip

**TypeScript 接口**：
```ts
type MenuStatus = 'FUTURE' | 'TODAY' | 'PAST';

function classifyMenu(menu: MenuListItem, todayISO: string): MenuStatus {
  const start = menu.startDate.slice(0, 10);
  const end = menu.endDate.slice(0, 10);
  if (end < todayISO) return 'PAST';
  if (start > todayISO) return 'FUTURE';
  return 'TODAY';
}
```

## 验收标准

- [ ] MenusPage 显示三段（未来 / 今天 / 已完成），段标题清晰
- [ ] 未来菜单显示紫色徽章"未来" + 🗑 + 🔄 按钮
- [ ] 今天菜单显示绿色徽章"进行中" + 🗑 + 🔄 按钮
- [ ] 已完成菜单显示灰色徽章"已完成" + 🗑 按钮（无 🔄）
- [ ] 段为空时不显示该段
- [ ] 整行点击跳详情，按钮点击不跳详情
- [ ] 删除按钮带 confirm 二次确认，200 OK 后从列表移除
- [ ] 重新生成按钮带 confirm 二次确认，调 `POST /api/menus/:id/regenerate`，成功后刷新列表（菜单 id 变了）
- [ ] 后端 `POST /api/menus/:id/regenerate`：
  - 已完成菜单（endDate < today）→ 400
  - 不存在 / 别人的菜单 → 404
  - 正常情况 → 200 OK + 新 menu（同名同日期同 config）
- [ ] TS check 0 新错误
- [ ] 端到端浏览器验证：未来 / 今天 / 已完成 三种菜单各一个，确认视觉与行为
