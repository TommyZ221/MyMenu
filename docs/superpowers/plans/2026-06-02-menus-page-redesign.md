# MenusPage 重新组织 (三段式 + 删除 + 重新生成) 实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把 MenusPage 改为"未来 / 今天 / 已完成"三段式分组，每行加 删除 + 重新生成 按钮；后端加 `POST /api/menus/:id/regenerate`。

**Architecture:**
- 后端：把 `generate()` 的核心逻辑抽成 private helper `_generateMenuFromConfig()`，新增 `regenerate()` 方法复用
- 前端：MenusPage 重写为三段式布局，按 `endDate`/`startDate` 与 today 比较分类

**Tech Stack:** React 18 + Tailwind（前端）；NestJS 10 + Prisma 6（后端）

**Spec:** `docs/superpowers/specs/2026-06-02-menus-page-redesign-design.md`

---

## 文件结构

**新增/修改文件**：
- `apps/api/src/menus/menus.service.ts`（改：抽 helper + 加 regenerate）
- `apps/api/src/menus/menus.controller.ts`（改：加 PATCH :id/regenerate）
- `apps/web/src/lib/menus.api.ts`（改：加 regenerate）
- `apps/web/src/pages/MenusPage.tsx`（重写：三段式）

---

## Task 1: 后端 - 抽 generate helper + 加 regenerate 方法

**Files:**
- Modify: `apps/api/src/menus/menus.service.ts`

- [ ] **Step 1: 抽 `_generateMenuFromConfig` private helper**

打开 `apps/api/src/menus/menus.service.ts`。把 `generate()` 方法（line 43-137）的核心逻辑抽成 private helper。当前 `generate()` 长这样：

```ts
async generate(userId: string, dto: GenerateMenuDto) {
  const config = await this.prisma.menuConfig.findFirst({ where: { id: dto.configId, userId } });
  if (!config) throw new NotFoundException(...);

  const startDate = new Date(dto.startDate); startDate.setUTCHours(0,0,0,0);
  const endDateStr = dto.endDate ?? dto.startDate;
  const endDate = new Date(endDateStr); endDate.setUTCHours(0,0,0,0);
  if (endDate < startDate) throw new BadRequestException('endDate must be >= startDate');
  const dayCount = ...; if (dayCount > 14) throw new BadRequestException('Date range too long (max 14 days)');

  const rules = config.rules as ...; if (!Array.isArray(rules) || rules.length === 0) throw new BadRequestException('Menu config has no rules');
  const sevenDaysAgo = new Date(); sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
  const recentMenuItems = await this.prisma.menuItem.findMany({ where: { recipe: { userId }, date: { gte: sevenDaysAgo } }, select: { recipeId: true, date: true } });
  const lastUsedMap = new Map<string, number>(); const now = Date.now();
  for (const it of recentMenuItems) { ... }
  const recipes = await this.prisma.recipe.findMany({ where: { userId }, select: { id: true, dishType: true, difficulty: true, durationMin: true } });
  if (recipes.length === 0) throw new BadRequestException('No recipes found...');
  const generatorRecipes = recipes.map(r => ({ id: r.id, dishType: r.dishType, difficulty: r.difficulty, durationMin: r.durationMin, lastUsedDaysAgo: lastUsedMap.has(r.id) ? lastUsedMap.get(r.id)! : null }));
  const { days, warnings } = generateMenu({ recipes: generatorRecipes, rules: rules as any, startDate: dto.startDate, endDate: endDateStr });
  const name = dto.name || `菜单 ${dto.startDate}${dayCount > 1 ? ` ~ ${endDateStr}` : ''}`;
  const menu = await this.prisma.menu.create({ data: { userId, name, startDate, endDate, configId: config.id, status: MenuStatus.ACTIVE, items: { create: days.flatMap(day => day.items.map((item, idx) => ({ date: new Date(`${day.date}T00:00:00Z`), mealType: (item.mealType ?? null) as any, dishType: item.dishType, position: idx, recipeId: item.recipeId }))) } }, include: { items: true } });
  return { menu, warnings };
}
```

**改成**：

```ts
async generate(userId: string, dto: GenerateMenuDto) {
  const config = await this.prisma.menuConfig.findFirst({ where: { id: dto.configId, userId } });
  if (!config) throw new NotFoundException(`Menu config ${dto.configId} not found`);

  return this._generateMenuFromConfig(userId, config, {
    startDate: dto.startDate,
    endDate: dto.endDate,
    name: dto.name,
  });
}

private async _generateMenuFromConfig(
  userId: string,
  config: { id: string; rules: unknown },
  opts: { startDate: string; endDate?: string; name?: string },
) {
  const startDate = new Date(opts.startDate);
  startDate.setUTCHours(0, 0, 0, 0);

  const endDateStr = opts.endDate ?? opts.startDate;
  const endDate = new Date(endDateStr);
  endDate.setUTCHours(0, 0, 0, 0);
  if (endDate < startDate) {
    throw new BadRequestException('endDate must be >= startDate');
  }
  const dayCount = Math.floor((endDate.getTime() - startDate.getTime()) / (24 * 60 * 60 * 1000)) + 1;
  if (dayCount > 14) {
    throw new BadRequestException('Date range too long (max 14 days)');
  }

  const rules = config.rules as { type: string; mealType?: string | null; difficultyMax?: string; durationMax?: number }[];
  if (!Array.isArray(rules) || rules.length === 0) {
    throw new BadRequestException('Menu config has no rules');
  }

  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
  const recentMenuItems = await this.prisma.menuItem.findMany({
    where: { recipe: { userId }, date: { gte: sevenDaysAgo } },
    select: { recipeId: true, date: true },
  });

  const lastUsedMap = new Map<string, number>();
  const now = Date.now();
  for (const it of recentMenuItems) {
    const daysAgo = Math.floor((now - it.date.getTime()) / (24 * 60 * 60 * 1000));
    const prev = lastUsedMap.get(it.recipeId);
    if (prev === undefined || daysAgo < prev) lastUsedMap.set(it.recipeId, daysAgo);
  }

  const recipes = await this.prisma.recipe.findMany({
    where: { userId },
    select: { id: true, dishType: true, difficulty: true, durationMin: true },
  });

  if (recipes.length === 0) {
    throw new BadRequestException('No recipes found. Please create some recipes first.');
  }

  const generatorRecipes = recipes.map(r => ({
    id: r.id,
    dishType: r.dishType,
    difficulty: r.difficulty,
    durationMin: r.durationMin,
    lastUsedDaysAgo: lastUsedMap.has(r.id) ? lastUsedMap.get(r.id)! : null,
  }));

  const { days, warnings } = generateMenu({
    recipes: generatorRecipes,
    rules: rules as any,
    startDate: opts.startDate,
    endDate: endDateStr,
  });

  const name = opts.name || `菜单 ${opts.startDate}${dayCount > 1 ? ` ~ ${endDateStr}` : ''}`;

  const menu = await this.prisma.menu.create({
    data: {
      userId,
      name,
      startDate,
      endDate,
      configId: config.id,
      status: MenuStatus.ACTIVE,
      items: {
        create: days.flatMap(day =>
          day.items.map((item, idx) => ({
            date: new Date(`${day.date}T00:00:00Z`),
            mealType: (item.mealType ?? null) as any,
            dishType: item.dishType,
            position: idx,
            recipeId: item.recipeId,
          })),
        ),
      },
    },
    include: { items: true },
  });

  return { menu, warnings };
}
```

(把 `generate()` 的全部内部实现搬到 `_generateMenuFromConfig`，`generate()` 只留调用)

- [ ] **Step 2: 加 `regenerate` 方法**

在 `regenerateItem()` 后加：

```ts
async regenerate(userId: string, menuId: string) {
  const oldMenu = await this.prisma.menu.findFirst({ where: { id: menuId, userId } });
  if (!oldMenu) throw new NotFoundException(`Menu ${menuId} not found`);

  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  if (oldMenu.endDate < today) {
    throw new BadRequestException('Cannot regenerate a completed menu (endDate is in the past)');
  }

  if (!oldMenu.configId) {
    throw new BadRequestException('Menu has no config to regenerate from');
  }

  const config = await this.prisma.menuConfig.findFirst({ where: { id: oldMenu.configId, userId } });
  if (!config) throw new NotFoundException(`Menu config ${oldMenu.configId} not found`);

  const startDateStr = oldMenu.startDate.toISOString().slice(0, 10);
  const endDateStr = oldMenu.endDate.toISOString().slice(0, 10);

  return this.prisma.$transaction(async (tx) => {
    await tx.menu.delete({ where: { id: oldMenu.id } });
    const result = await this._generateMenuFromConfigTx(tx, userId, config, {
      startDate: startDateStr,
      endDate: endDateStr,
      name: oldMenu.name,
    });
    return result.menu;
  });
}

private async _generateMenuFromConfigTx(
  tx: Prisma.TransactionClient,
  userId: string,
  config: { id: string; rules: unknown },
  opts: { startDate: string; endDate?: string; name?: string },
) {
  const startDate = new Date(opts.startDate);
  startDate.setUTCHours(0, 0, 0, 0);

  const endDateStr = opts.endDate ?? opts.startDate;
  const endDate = new Date(endDateStr);
  endDate.setUTCHours(0, 0, 0, 0);
  const dayCount = Math.floor((endDate.getTime() - startDate.getTime()) / (24 * 60 * 60 * 1000)) + 1;

  const rules = config.rules as { type: string; mealType?: string | null; difficultyMax?: string; durationMax?: number }[];
  if (!Array.isArray(rules) || rules.length === 0) {
    throw new BadRequestException('Menu config has no rules');
  }

  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
  const recentMenuItems = await tx.menuItem.findMany({
    where: { recipe: { userId }, date: { gte: sevenDaysAgo } },
    select: { recipeId: true, date: true },
  });

  const lastUsedMap = new Map<string, number>();
  const now = Date.now();
  for (const it of recentMenuItems) {
    const daysAgo = Math.floor((now - it.date.getTime()) / (24 * 60 * 60 * 1000));
    const prev = lastUsedMap.get(it.recipeId);
    if (prev === undefined || daysAgo < prev) lastUsedMap.set(it.recipeId, daysAgo);
  }

  const recipes = await tx.recipe.findMany({
    where: { userId },
    select: { id: true, dishType: true, difficulty: true, durationMin: true },
  });

  if (recipes.length === 0) {
    throw new BadRequestException('No recipes found. Please create some recipes first.');
  }

  const generatorRecipes = recipes.map(r => ({
    id: r.id,
    dishType: r.dishType,
    difficulty: r.difficulty,
    durationMin: r.durationMin,
    lastUsedDaysAgo: lastUsedMap.has(r.id) ? lastUsedMap.get(r.id)! : null,
  }));

  const { days } = generateMenu({
    recipes: generatorRecipes,
    rules: rules as any,
    startDate: opts.startDate,
    endDate: endDateStr,
  });

  const name = opts.name || `菜单 ${opts.startDate}${dayCount > 1 ? ` ~ ${endDateStr}` : ''}`;

  const menu = await tx.menu.create({
    data: {
      userId,
      name,
      startDate,
      endDate,
      configId: config.id,
      status: MenuStatus.ACTIVE,
      items: {
        create: days.flatMap(day =>
          day.items.map((item, idx) => ({
            date: new Date(`${day.date}T00:00:00Z`),
            mealType: (item.mealType ?? null) as any,
            dishType: item.dishType,
            position: idx,
            recipeId: item.recipeId,
          })),
        ),
      },
    },
    include: { items: true },
  });

  return { menu };
}
```

(注意：regenerate 需要事务，所以加一个 `_generateMenuFromConfigTx` 变体使用 `Prisma.TransactionClient`。**Plan 提示**：要避免 helper 重复，最理想是抽一个 `runGenerator(tx, ...)` 接受事务 client 或 prisma 都可以，但 Prisma 的 `TransactionClient` 接口窄（缺 `_count` 等）。为简单起见，**用两个 helper**，代码重复可接受——这是 plan-time 决策，避免过度抽象)

- [ ] **Step 3: 加 controller endpoint**

打开 `apps/api/src/menus/menus.controller.ts`，在 `@Patch(':menuId/items/:itemId')` 后加：

```ts
  @Post(':id/regenerate')
  regenerate(@CurrentUser() user: CurrentUserPayload, @Param('id') id: string) {
    return this.service.regenerate(user.id, id);
  }
```

(确认 import 已含 `Post` —— 当前 line 1 import 已有 `Post` ✅)

- [ ] **Step 4: 重启 API + 跑单测**

```bash
cd D:\项目管理\vibecoding\MyMenu
docker compose -f docker-compose.dev.yml restart api
Start-Sleep -Seconds 12
docker compose -f docker-compose.dev.yml exec api sh -c "cd /app/apps/api && pnpm test 2>&1 | tail -8"
```

Expected: 34/34 pass

- [ ] **Step 5: API 联调**

```bash
$tok = (Invoke-RestMethod -Method Post -Uri "http://localhost:3000/api/auth/login" -ContentType "application/json" -Body '{"username":"demo","password":"changeme123"}').accessToken
$h = @{Authorization="Bearer $tok"}

# 创建未来菜单（用于 regenerate 测试）
$body = @{configId='seed-config-meal'; startDate='2026-07-01'; endDate='2026-07-02'} | ConvertTo-Json
$future = Invoke-RestMethod -Method Post -Uri "http://localhost:3000/api/menus/generate" -Headers $h -ContentType "application/json" -Body $body
Write-Host "future id: $($future.menu.id), items: $($future.menu.items.Count)"

# 测试 regenerate
$oldId = $future.menu.id
$regen = Invoke-RestMethod -Method Post -Uri "http://localhost:3000/api/menus/$oldId/regenerate" -Headers $h
Write-Host "regenerated id: $($regen.id) (should differ from $oldId)"
Write-Host "items: $($regen.items.Count)"

# 测试 400: 对已完成菜单
$body2 = @{configId='seed-config-meal'; startDate='2026-05-01'; endDate='2026-05-02'} | ConvertTo-Json
$past = Invoke-RestMethod -Method Post -Uri "http://localhost:3000/api/menus/generate" -Headers $h -ContentType "application/json" -Body $body2
try { Invoke-RestMethod -Method Post -Uri "http://localhost:3000/api/menus/$($past.id)/regenerate" -Headers $h } catch { Write-Host "past regen 400 OK: $($_.Exception.Message)" }
```

Expected:
- regenerate id 跟原 id 不同
- 8 items
- past regen 抛 400

- [ ] **Step 6: Commit**

```bash
git add apps/api/src/menus/
git commit -m "feat(api): POST /api/menus/:id/regenerate 整菜单重新生成 (复用 generate 逻辑)"
```

---

## Task 2: 前端 - menus.api.ts 加 regenerate

**Files:**
- Modify: `apps/web/src/lib/menus.api.ts`

- [ ] **Step 1: 加 regenerate 方法**

打开 `apps/web/src/lib/menus.api.ts`，在 `regenerateItem` 后加：

```ts
  regenerate: (id: string) => api.post<Menu>(`/menus/${id}/regenerate`),
```

完整文件应改为：

```ts
import type { Menu, ShoppingList, GenerateMenuInput } from '@mymenu/shared-types';
import { api } from './api';

export interface MenuListItem {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  status: 'ACTIVE' | 'ARCHIVED';
  createdAt: string;
  _count: { items: number };
}

export const menusApi = {
  list: () => api.get<MenuListItem[]>('/menus'),
  get: (id: string) => api.get<Menu>(`/menus/${id}`),
  shoppingList: (id: string) => api.get<ShoppingList>(`/menus/${id}/shopping-list`),
  generate: (input: GenerateMenuInput) => api.post<{ menu: Menu; warnings: string[] }>('/menus/generate', input),
  remove: (id: string) => api.delete<void>(`/menus/${id}`),
  regenerate: (id: string) => api.post<Menu>(`/menus/${id}/regenerate`),
  regenerateItem: (menuId: string, itemId: string) =>
    api.patch<{ id: string; recipeId: string }>(`/menus/${menuId}/items/${itemId}`),
};
```

- [ ] **Step 2: TS 检查**

```bash
cd D:\项目管理\vibecoding\MyMenu
docker compose -f docker-compose.dev.yml exec web sh -c "cd /app/apps/web && pnpm tsc --noEmit 2>&1 | tail -5"
```

Expected: 0 新错误

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/lib/menus.api.ts
git commit -m "feat(web): menusApi 加 regenerate 方法"
```

---

## Task 3: 前端 - MenusPage 重写为三段式

**Files:**
- Modify: `apps/web/src/pages/MenusPage.tsx`

- [ ] **Step 1: 重写 MenusPage.tsx**

**整个文件**替换为：

```tsx
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { menusApi, MenuListItem } from '../lib/menus.api';

function fmtDate(s: string): string {
  return s.slice(0, 10);
}

function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

type MenuStatus = 'FUTURE' | 'TODAY' | 'PAST';

function classifyMenu(menu: MenuListItem, today: string): MenuStatus {
  const start = fmtDate(menu.startDate);
  const end = fmtDate(menu.endDate);
  if (end < today) return 'PAST';
  if (start > today) return 'FUTURE';
  return 'TODAY';
}

const STATUS_LABEL: Record<MenuStatus, string> = {
  FUTURE: '未来',
  TODAY: '进行中',
  PAST: '已完成',
};

const STATUS_BADGE: Record<MenuStatus, string> = {
  FUTURE: 'bg-purple-100 text-purple-700',
  TODAY: 'bg-green-100 text-green-700',
  PAST: 'bg-gray-100 text-gray-600',
};

const SECTION_ORDER: MenuStatus[] = ['FUTURE', 'TODAY', 'PAST'];
const SECTION_TITLE: Record<MenuStatus, string> = {
  FUTURE: '未来',
  TODAY: '今天',
  PAST: '已完成',
};

export default function MenusPage() {
  const navigate = useNavigate();
  const [menus, setMenus] = useState<MenuListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    try {
      setMenus(await menusApi.list());
    } catch (e) {
      setError((e as Error).message || '加载失败');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  const grouped = useMemo(() => {
    const today = todayISO();
    const buckets: Record<MenuStatus, MenuListItem[]> = { FUTURE: [], TODAY: [], PAST: [] };
    for (const m of menus) buckets[classifyMenu(m, today)].push(m);
    for (const status of SECTION_ORDER) {
      buckets[status].sort((a, b) => fmtDate(b.startDate).localeCompare(fmtDate(a.startDate)));
    }
    return buckets;
  }, [menus]);

  async function onDelete(m: MenuListItem) {
    if (!confirm(`确定要删除"${m.name}"吗？`)) return;
    setBusyId(m.id);
    try {
      await menusApi.remove(m.id);
      await load();
    } catch (e) {
      setError((e as Error).message || '删除失败');
    } finally {
      setBusyId(null);
    }
  }

  async function onRegenerate(m: MenuListItem) {
    if (!confirm(`重新生成"${m.name}"会删除当前所有菜品并重新随机，确定吗？`)) return;
    setBusyId(m.id);
    try {
      const newMenu = await menusApi.regenerate(m.id);
      navigate(`/menus/${newMenu.id}`);
    } catch (e) {
      setError((e as Error).message || '重新生成失败');
    } finally {
      setBusyId(null);
    }
  }

  if (loading) return <div className="min-h-screen flex items-center justify-center text-gray-500">加载中...</div>;

  return (
    <div className="min-h-screen bg-primary-50 p-4 md:p-8">
      <div className="max-w-3xl mx-auto">
        <div className="flex items-center justify-between mb-4">
          <Link to="/" className="text-sm text-primary-600 hover:underline">← 返回首页</Link>
          <Link
            to="/menus/new"
            className="bg-primary-500 hover:bg-primary-600 text-white text-sm font-medium px-4 py-2 rounded-md"
          >+ 生成新菜单</Link>
        </div>
        <h1 className="text-2xl font-bold text-primary-800 mb-4">菜单历史</h1>

        {error && <div className="bg-red-50 text-red-600 rounded-md p-3 mb-4 text-sm">{error}</div>}

        {!loading && menus.length === 0 && (
          <div className="text-center text-gray-500 py-8">
            <p className="mb-2">还没有菜单</p>
            <Link to="/menus/new" className="text-primary-600 hover:underline">生成第一个菜单 →</Link>
          </div>
        )}

        <div className="space-y-6">
          {SECTION_ORDER.map(status => {
            const items = grouped[status];
            if (items.length === 0) return null;
            return (
              <section key={status}>
                <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-2">
                  ── {SECTION_TITLE[status]} ({items.length}) ──
                </h2>
                <div className="space-y-3">
                  {items.map(m => (
                    <div
                      key={m.id}
                      onClick={() => navigate(`/menus/${m.id}`)}
                      className={`block bg-white rounded-lg p-4 shadow-sm hover:shadow-md transition cursor-pointer ${
                        status === 'PAST' ? 'opacity-60' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between mb-1 gap-2">
                        <h3 className="font-semibold text-primary-800 flex-1">{m.name}</h3>
                        <span className={`text-xs rounded-full px-2 py-0.5 whitespace-nowrap ${STATUS_BADGE[status]}`}>
                          {STATUS_LABEL[status]}
                        </span>
                      </div>
                      <p className="text-sm text-gray-600">
                        {fmtDate(m.startDate)}{fmtDate(m.startDate) !== fmtDate(m.endDate) && ` ~ ${fmtDate(m.endDate)}`} · {m._count.items} 道菜
                      </p>
                      <div className="flex items-center gap-2 mt-2 text-sm">
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); onDelete(m); }}
                          disabled={busyId === m.id}
                          className="text-red-500 hover:underline disabled:opacity-50"
                          title="删除菜单"
                        >🗑 删除</button>
                        {status !== 'PAST' && (
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); onRegenerate(m); }}
                            disabled={busyId === m.id}
                            className="text-purple-600 hover:underline disabled:opacity-50"
                            title="整菜单重新生成"
                          >🔄 重新生成</button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: 重启 web + TS 检查**

```bash
cd D:\项目管理\vibecoding\MyMenu
docker exec mymenu-web rm -rf /app/node_modules/.vite
docker compose -f docker-compose.dev.yml restart web
Start-Sleep -Seconds 12
docker compose -f docker-compose.dev.yml exec web sh -c "cd /app/apps/web && pnpm tsc --noEmit 2>&1 | tail -5"
```

Expected: 0 新错误

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/pages/MenusPage.tsx
git commit -m "feat(web): MenusPage 三段式分组 (未来/今天/已完成) + 删除/重新生成按钮"
```

---

## Task 4: 端到端验证

**Files:** 无（仅验证）

- [ ] **Step 1: 准备 3 个测试菜单（未来/今天/已完成）**

```bash
cd D:\项目管理\vibecoding\MyMenu
$tok = (Invoke-RestMethod -Method Post -Uri "http://localhost:3000/api/auth/login" -ContentType "application/json" -Body '{"username":"demo","password":"changeme123"}').accessToken
$h = @{Authorization="Bearer $tok"}

# 未来菜单
$body = @{configId='seed-config-meal'; startDate='2026-07-10'; endDate='2026-07-11'} | ConvertTo-Json
Invoke-RestMethod -Method Post -Uri "http://localhost:3000/api/menus/generate" -Headers $h -ContentType "application/json" -Body $body | Out-Null

# 今天菜单
$body2 = @{configId='seed-config-meal'; startDate='2026-06-02'; endDate='2026-06-02'} | ConvertTo-Json
$todayMenu = Invoke-RestMethod -Method Post -Uri "http://localhost:3000/api/menus/generate" -Headers $h -ContentType "application/json" -Body $body2
Write-Host "today menu: $($todayMenu.menu.id)"

# 已完成菜单
$body3 = @{configId='seed-config-meal'; startDate='2026-05-15'; endDate='2026-05-16'} | ConvertTo-Json
Invoke-RestMethod -Method Post -Uri "http://localhost:3000/api/menus/generate" -Headers $h -ContentType "application/json" -Body $body3 | Out-Null

# 验证 API 返回 3 个菜单
$list = Invoke-RestMethod -Uri "http://localhost:3000/api/menus" -Headers $h
Write-Host "total menus: $($list.Count)"
```

Expected: 3+ menus (含今天的、未来的、已完成的)

- [ ] **Step 2: 跑 Playwright 端到端**

```bash
& "C:\Program Files\Python314\python.exe" "C:\Users\24483\AppData\Local\Temp\opencode\e2e_menus_v2.py"
```

(我会用 webapp-testing skill 写新脚本 `e2e_menus_v2.py`，覆盖 5 项：)
- Login → 跳到 /menus
- 看到 3 段标题："未来" / "今天" / "已完成"
- 未来行有 🗑 + 🔄 按钮
- 今天行有 🗑 + 🔄 按钮
- 已完成行只有 🗑 按钮（无 🔄）
- 整行点击跳详情
- 点 🔄 跳到新菜单详情
- 点 🗑 弹 confirm（headless 时 accept dialog 删菜单）
- 截图保存到 `C:\Users\24483\AppData\Local\Temp\opencode\e2e_menus_*.png`

- [ ] **Step 3: 最终 commit（如有 TODO）**

```bash
cd D:\项目管理\vibecoding\MyMenu
git status
```

如果有未提交改动（如 e2e 脚本辅助文件），commit。

---

## 验收标准

- [ ] `POST /api/menus/:id/regenerate` 端点工作（200 OK + 新菜单 + 旧菜单删除）
- [ ] 400 当 endDate < today（已完成不允许重新生成）
- [ ] 404 当 menuId 不存在或不是自己的
- [ ] MenusPage 显示三段：未来 / 今天 / 已完成
- [ ] 未来 + 今天行有 🗑 + 🔄 按钮
- [ ] 已完成行只有 🗑 按钮
- [ ] 整行点击跳详情，按钮点击不跳详情
- [ ] 段为空时该段不显示
- [ ] TS check 0 新错误
- [ ] 34/34 单测 PASS
- [ ] 端到端 Playwright 通过
