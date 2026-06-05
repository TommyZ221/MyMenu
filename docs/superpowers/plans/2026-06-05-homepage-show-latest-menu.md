# 首页展示最新菜单 实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 首页始终展示日期范围内最新生成的菜单，允许 DB 中同一日期范围存在多条记录。

**Architecture:** `findAll()` 增加 `createdAt desc` 二级排序，去掉 Schema 中之前加的 `@@unique` 约束。

**Tech Stack:** NestJS / Prisma / PostgreSQL

---

### Task 1: `findAll()` 加二级排序

**Files:**
- Modify: `apps/api/src/menus/menus.service.ts:13-18`

- [ ] **Step 1: 修改 `findAll` 排序**

```typescript
async findAll(userId: string) {
    return this.prisma.menu.findMany({
      where: { userId },
      orderBy: [{ startDate: 'desc' }, { createdAt: 'desc' }],
      include: { _count: { select: { items: true } } },
    });
  }
```

- [ ] **Step 2: 确认改动**

```bash
grep -A 5 "orderBy" apps/api/src/menus/menus.service.ts
```
Expected: `[{ startDate: 'desc' }, { createdAt: 'desc' }]`

---

### Task 2: 去掉 Schema `@@unique` 约束

**Files:**
- Modify: `apps/api/prisma/schema.prisma:106`

- [ ] **Step 1: 删除 `@@unique` 行**

`@@unique([userId, startDate, endDate])` 已在前一轮改动中移入，确认不存在：

```bash
grep "@@unique" apps/api/prisma/schema.prisma
```
Expected: 不含 `startDate, endDate`

- [ ] **Step 2: 同步数据库**

```bash
docker compose exec api sh -c "cd /app/apps/api && npx prisma db push --accept-data-loss"
```
Expected: Your database is now in sync with your Prisma schema.

---

### Task 3: 重启 API 并验证

- [ ] **Step 1: 触发重新编译**

```bash
docker compose exec api sh -c "touch /app/apps/api/src/main.ts"
```

- [ ] **Step 2: 确认编译无错误**

```bash
docker compose logs api --tail=10 | grep "Found 0 errors"
```
Expected: Found 0 errors. Watching for file changes.
