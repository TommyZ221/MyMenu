# 菜单配置模型重构实施计划（一顿=一道菜）

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把 menuConfig 从"1 rule = 1 天 1 道菜"改为"1 rule = 1 天 1 道菜（多 rule = 多道菜同天）"，让用户配置 4 个 rule 就是 1 天 4 道菜。

**Architecture:** 算法层加 `startDate` 入参，所有 rule 共享同一日期。数据层只清空 MenuConfig + Menu + MenuItem，seed 新默认配置。UI 文案全面改"第 N 天"为"第 N 道菜"。

**Tech Stack:** TypeScript、NestJS、Prisma、PostgreSQL、React 18、Zustand

**Spec:** `docs/superpowers/specs/2026-06-02-menu-config-meal-model-design.md`

---

## 文件改动总览

| 路径 | 操作 | 责任 |
|---|---|---|
| `apps/api/src/menus/menu-generator.ts` | 改 | 算法加 startDate 入参 |
| `apps/api/src/menus/menu-generator.spec.ts` | 改 | 更新单测 |
| `apps/api/src/menus/menus.service.ts` | 改 | 传入 startDate |
| `apps/api/test/menus.e2e-spec.ts` | 改 | 更新 e2e |
| `apps/api/prisma/seed.ts` | 改 | 改默认配置 |
| `apps/web/src/pages/MenuConfigsPage.tsx` | 改 | 文案 |
| `apps/web/src/pages/GenerateMenuPage.tsx` | 改 | 文案 |
| `apps/web/src/pages/MenuDetailPage.tsx` | 改 | 文案 + 排序 |

---

## Task 1: 改算法 - `menu-generator.ts` 加 startDate 参数

**Files:**
- Modify: `apps/api/src/menus/menu-generator.ts:18-22,73-97`

- [ ] **Step 1: 修改 GeneratorInput 接口**

把 `apps/api/src/menus/menu-generator.ts` 第 18-22 行：

```typescript
export interface GeneratorInput {
  recipes: GeneratorRecipe[];
  rules: GeneratorRule[];
  random?: () => number;
}
```

改为：

```typescript
export interface GeneratorInput {
  recipes: GeneratorRecipe[];
  rules: GeneratorRule[];
  startDate: string;
  random?: () => number;
}
```

- [ ] **Step 2: 改 generateMenu 函数体**

把 `apps/api/src/menus/menu-generator.ts` 第 73-97 行的 `generateMenu` 函数：

```typescript
export function generateMenu(input: GeneratorInput): GeneratorOutput {
  const random = input.random ?? Math.random;
  const warnings: string[] = [];
  const days: GeneratedDay[] = [];
  const usedInMenu = new Set<string>();

  input.rules.forEach((rule, dayIdx) => {
    const date = dateToString(new Date(Date.UTC(2000, 0, dayIdx + 1)));
    const eligible = input.recipes.filter(r => isEligible(r, rule, usedInMenu));
    if (eligible.length === 0) {
      warnings.push(`Day ${dayIdx + 1} (${date}): no eligible recipe for type ${rule.type}`);
      days.push({ date, items: [] });
      return;
    }
    const pick = eligible.length === 1
      ? eligible[0]
      : weightedPick(eligible, eligible.map(weightOf), random);
    usedInMenu.add(pick.id);
    days.push({
      date,
      items: [{ dishType: pick.dishType, recipeId: pick.id, recipeName: pick.name }],
    });
  });

  return { days, warnings };
}
```

改为：

```typescript
export function generateMenu(input: GeneratorInput): GeneratorOutput {
  const random = input.random ?? Math.random;
  const warnings: string[] = [];
  const usedInMenu = new Set<string>();

  if (input.rules.length === 0) {
    return { days: [], warnings: ['没有配置任何菜'] };
  }

  const items: { dishType: DishType; recipeId: string; recipeName: string }[] = [];
  input.rules.forEach((rule, idx) => {
    const eligible = input.recipes.filter(r => isEligible(r, rule, usedInMenu));
    if (eligible.length === 0) {
      warnings.push(`第 ${idx + 1} 道菜：找不到 ${rule.type} 类型的菜谱`);
      return;
    }
    const pick = eligible.length === 1
      ? eligible[0]
      : weightedPick(eligible, eligible.map(weightOf), random);
    usedInMenu.add(pick.id);
    items.push({ dishType: pick.dishType, recipeId: pick.id, recipeName: pick.name });
  });

  return { days: [{ date: input.startDate, items }], warnings };
}
```

- [ ] **Step 3: 提交**

```bash
cd "D:\项目管理\vibecoding\MyMenu"
git add apps/api/src/menus/menu-generator.ts
git commit -m "refactor(menu-generator): 1 menuConfig = 1 天, rules = 多道菜同天"
```

---

## Task 2: 改单测 - `menu-generator.spec.ts`

**Files:**
- Modify: `apps/api/src/menus/menu-generator.spec.ts`（全文）

- [ ] **Step 1: 重写单测以匹配新语义**

把整个 `apps/api/src/menus/menu-generator.spec.ts` 文件替换为：

```typescript
import { generateMenu, GeneratorRecipe, GeneratorRule } from './menu-generator';

const makeRecipe = (overrides: Partial<GeneratorRecipe>): GeneratorRecipe => ({
  id: 'r-' + Math.random().toString(36).slice(2),
  name: 'Test Recipe',
  dishType: 'MEAT',
  difficulty: 'EASY',
  durationMin: 30,
  lastUsedDaysAgo: null,
  ...overrides,
});

const callGenerate = (rules: GeneratorRule[], recipes: GeneratorRecipe[], startDate = '2026-06-02') =>
  generateMenu({ rules, recipes, startDate });

describe('menu-generator (1 day, N dishes)', () => {
  it('generates 1 day with N dishes from N rules', () => {
    const recipes = [
      makeRecipe({ id: 'meat', name: '红烧肉', dishType: 'MEAT' }),
      makeRecipe({ id: 'veg', name: '清炒白菜', dishType: 'VEG' }),
      makeRecipe({ id: 'soup', name: '紫菜汤', dishType: 'SOUP' }),
    ];
    const rules: GeneratorRule[] = [
      { type: 'MEAT' },
      { type: 'VEG' },
      { type: 'SOUP' },
    ];
    const result = callGenerate(rules, recipes);
    expect(result.days).toHaveLength(1);
    expect(result.days[0].date).toBe('2026-06-02');
    expect(result.days[0].items).toHaveLength(3);
    expect(result.days[0].items.map(i => i.recipeId)).toEqual(['meat', 'veg', 'soup']);
  });

  it('uses provided startDate', () => {
    const recipes = [makeRecipe({ id: 'a', dishType: 'MEAT' })];
    const result = callGenerate([{ type: 'MEAT' }], recipes, '2026-12-25');
    expect(result.days[0].date).toBe('2026-12-25');
  });

  it('returns empty when no rules', () => {
    const result = callGenerate([], []);
    expect(result.days).toEqual([]);
    expect(result.warnings).toContain('没有配置任何菜');
  });

  it('warns and skips when no eligible recipe for a rule', () => {
    const recipes = [makeRecipe({ id: 'meat', dishType: 'MEAT' })];
    const rules: GeneratorRule[] = [
      { type: 'MEAT' },
      { type: 'SOUP' }, // 没有汤菜
    ];
    const result = callGenerate(rules, recipes);
    expect(result.days[0].items).toHaveLength(1);
    expect(result.warnings.some(w => w.includes('汤'))).toBe(true);
  });

  it('no duplicate recipes in same day', () => {
    const recipes = [
      makeRecipe({ id: 'a', dishType: 'MEAT', name: 'A' }),
      makeRecipe({ id: 'b', dishType: 'MEAT', name: 'B' }),
    ];
    const rules: GeneratorRule[] = [{ type: 'MEAT' }, { type: 'MEAT' }];
    const result = callGenerate(rules, recipes, '2026-06-02', );
    // 强制随机使两次都选第一个
    const result2 = generateMenu({
      rules, recipes, startDate: '2026-06-02', random: () => 0,
    });
    expect(result.days[0].items).toHaveLength(2);
    expect(new Set(result2.days[0].items.map(i => i.recipeId)).size).toBe(2);
  });

  it('respects difficultyMax filter', () => {
    const recipes = [
      makeRecipe({ id: 'hard', name: 'Hard', dishType: 'MEAT', difficulty: 'HARD' }),
      makeRecipe({ id: 'easy', name: 'Easy', dishType: 'MEAT', difficulty: 'EASY' }),
    ];
    const result = callGenerate(
      [{ type: 'MEAT', difficultyMax: 'EASY' }],
      recipes,
    );
    expect(result.days[0].items[0].recipeId).toBe('easy');
  });

  it('respects durationMax filter', () => {
    const recipes = [
      makeRecipe({ id: 'long', name: 'Long', dishType: 'MEAT', durationMin: 90 }),
      makeRecipe({ id: 'short', name: 'Short', dishType: 'MEAT', durationMin: 20 }),
    ];
    const result = callGenerate(
      [{ type: 'MEAT', durationMax: 30 }],
      recipes,
    );
    expect(result.days[0].items[0].recipeId).toBe('short');
  });
});
```

注意 `callGenerate` 函数定义里的 `startDate = '2026-06-02'` 默认值——这是因为我们改了函数签名。

- [ ] **Step 2: 运行单测**

```bash
cd "D:\项目管理\vibecoding\MyMenu"
docker compose -f docker-compose.dev.yml exec api sh -c "cd /app/apps/api && pnpm test -- --testPathPattern=menu-generator"
```

预期：全部通过。如果失败，查看错误信息修正。

- [ ] **Step 3: 提交**

```bash
cd "D:\项目管理\vibecoding\MyMenu"
git add apps/api/src/menus/menu-generator.spec.ts
git commit -m "test(menu-generator): 重写单测匹配新模型"
```

---

## Task 3: 改服务层 - `menus.service.ts`

**Files:**
- Modify: `apps/api/src/menus/menus.service.ts`（找 generateMenu 调用处）

- [ ] **Step 1: 找到 generateMenu 调用**

读 `apps/api/src/menus/menus.service.ts` 找到 `generateMenu(` 调用。预期在 `generate(userId, dto)` 方法内。

- [ ] **Step 2: 传入 startDate**

把类似这样的代码：

```typescript
const result = generateMenu({ recipes, rules: config.rules });
```

改为：

```typescript
const startDateStr = dto.startDate.toISOString().slice(0, 10);
const result = generateMenu({
  recipes,
  rules: config.rules,
  startDate: startDateStr,
});
```

- [ ] **Step 3: 提交**

```bash
cd "D:\项目管理\vibecoding\MyMenu"
git add apps/api/src/menus/menus.service.ts
git commit -m "refactor(menus): 传入 startDate 给 generateMenu"
```

---

## Task 4: 改 e2e 测试 - `menus.e2e-spec.ts`

**Files:**
- Modify: `apps/api/test/menus.e2e-spec.ts`

- [ ] **Step 1: 找到菜单生成的 e2e 用例**

读 `apps/api/test/menus.e2e-spec.ts`，找 `POST /api/menus/generate` 相关测试。

- [ ] **Step 2: 更新断言**

把 `endDate > startDate` 的断言改为 `endDate === startDate`。把 `items.length === 1` 改为 `items.length === config.rules.length`（如果是测 4 个 rule 的场景）。

具体断言需要根据现有测试调整。

- [ ] **Step 3: 跑 e2e**

```bash
cd "D:\项目管理\vibecoding\MyMenu"
docker compose -f docker-compose.dev.yml run --rm api pnpm test:e2e
```

预期：e2e 全部通过。

- [ ] **Step 4: 提交**

```bash
cd "D:\项目管理\vibecoding\MyMenu"
git add apps/api/test/menus.e2e-spec.ts
git commit -m "test(menus.e2e): 验证 startDate === endDate"
```

---

## Task 5: 清空旧数据

**Files:**
- Database: `MenuConfig`, `Menu`, `MenuItem` 表

- [ ] **Step 1: 写清空 SQL 到文件**

创建 `D:\项目管理\vibecoding\MyMenu\scripts\clear-menu-data.sql`：

```sql
TRUNCATE TABLE "MenuItem" CASCADE;
TRUNCATE TABLE "Menu" CASCADE;
TRUNCATE TABLE "MenuConfig" CASCADE;
```

- [ ] **Step 2: 在容器内执行**

```bash
cd "D:\项目管理\vibecoding\MyMenu"
docker cp scripts/clear-menu-data.sql mymenu-postgres:/tmp/clear.sql
docker compose -f docker-compose.dev.yml exec -e PGPASSWORD=postgres_dev_pwd postgres psql -U postgres -d mymenu -f /tmp/clear.sql
```

预期输出：`TRUNCATE TABLE`（重复 3 次）

- [ ] **Step 3: 验证已清空**

```bash
cd "D:\项目管理\vibecoding\MyMenu"
docker compose -f docker-compose.dev.yml exec -e PGPASSWORD=postgres_dev_pwd postgres psql -U postgres -d mymenu -c 'SELECT (SELECT COUNT(*) FROM "MenuConfig") AS cfgs, (SELECT COUNT(*) FROM "Menu") AS menus, (SELECT COUNT(*) FROM "MenuItem") AS items;'
```

预期：所有数字都是 0。

---

## Task 6: 改 seed 数据 - `prisma/seed.ts`

**Files:**
- Modify: `apps/api/prisma/seed.ts`（找菜单配置 seed 部分）

- [ ] **Step 1: 找到现有 menuConfig seed 代码**

读 `apps/api/prisma/seed.ts` 找 "default menu config" 相关代码。

- [ ] **Step 2: 替换配置**

把现有 `seed-config-3` 那段（3 菜一荤一小荤一素）替换为：

```typescript
  // 默认菜单配置：一日四菜（1 荤 + 1 小荤 + 1 素 + 1 汤）
  const defaultConfig = await prisma.menuConfig.create({
    data: {
      id: 'seed-config-1day',
      userId: demoUser.id,
      name: '一日四菜',
      isDefault: true,
      rules: [
        { type: 'MEAT' },
        { type: 'SMALL_MEAT' },
        { type: 'VEG' },
        { type: 'SOUP' },
      ],
    },
  });
  console.log('Seeded 1 default menu config: 一日四菜');
```

把原 "Seeded 1 default menu config" 的 log 替换。

- [ ] **Step 3: 重跑 seed**

```bash
cd "D:\项目管理\vibecoding\MyMenu"
docker compose -f docker-compose.dev.yml exec api sh -c "cd /app/apps/api && npx ts-node --transpile-only prisma/seed.ts"
```

预期输出：
```
Seeded 38 ingredients
Seeded demo user: demo (password: changeme123)
Seeded 9 recipes
Seeded 1 default menu config: 一日四菜
Seeded 5 pantry items for demo user
Seeding complete.
```

- [ ] **Step 4: 验证**

```bash
cd "D:\项目管理\vibecoding\MyMenu"
docker compose -f docker-compose.dev.yml exec -e PGPASSWORD=postgres_dev_pwd postgres psql -U postgres -d mymenu -c 'SELECT name, rules FROM "MenuConfig";'
```

预期：1 行，name="一日四菜"，rules 是 4 个元素。

- [ ] **Step 5: 提交**

```bash
cd "D:\项目管理\vibecoding\MyMenu"
git add apps/api/prisma/seed.ts scripts/clear-menu-data.sql
git commit -m "feat(seed): 新增一日四菜默认配置（旧配置已清空）"
```

---

## Task 7: 改前端文案 - `MenuConfigsPage.tsx`

**Files:**
- Modify: `apps/web/src/pages/MenuConfigsPage.tsx`

- [ ] **Step 1: 找文案**

读 `apps/web/src/pages/MenuConfigsPage.tsx`，找 "天" 相关的字串。

- [ ] **Step 2: 改文案**

把所有 "天" 相关的菜谱相关文案改为 "道菜"：

- "X 道菜" 而不是 "X 天"
- "添加一道菜" 而不是 "添加第 N 天"
- "删除第 N 道菜" 而不是 "删除第 N 天"

具体改法根据实际文件内容调整，但原则是：rule 数量 = 道菜数量，不 = 天数。

- [ ] **Step 3: 提交**

```bash
cd "D:\项目管理\vibecoding\MyMenu"
git add apps/web/src/pages/MenuConfigsPage.tsx
git commit -m "refactor(web): MenuConfigsPage 文案 day→dish"
```

---

## Task 8: 改前端文案 - `GenerateMenuPage.tsx`

**Files:**
- Modify: `apps/web/src/pages/GenerateMenuPage.tsx`

- [ ] **Step 1: 找文案**

读 `apps/web/src/pages/GenerateMenuPage.tsx`，找 "天"、"几道" 相关的字串。

- [ ] **Step 2: 改文案**

提示文案从"菜单将持续所选配置的规则天数"改为"今天吃什么"或"将生成今日菜单"。

- [ ] **Step 3: 提交**

```bash
cd "D:\项目管理\vibecoding\MyMenu"
git add apps/web/src/pages/GenerateMenuPage.tsx
git commit -m "refactor(web): GenerateMenuPage 文案更新"
```

---

## Task 9: 改前端详情页 - `MenuDetailPage.tsx`

**Files:**
- Modify: `apps/web/src/pages/MenuDetailPage.tsx`

- [ ] **Step 1: 找菜品展示逻辑**

读 `apps/web/src/pages/MenuDetailPage.tsx`，找 `Object.entries(itemsByDate)` 那段。

- [ ] **Step 2: 去掉按日期分组**

把 "按日期分组展示菜品" 改为 "按 DishType 排序展示菜品"。

新代码示例（替换 L80-99）：

```tsx
<div className="bg-white rounded-lg shadow-sm p-6 mb-4">
  <h2 className="text-lg font-semibold text-primary-800 mb-3">今日菜单</h2>
  <ul className="space-y-2">
    {menu.items
      .slice()
      .sort((a, b) => DISH_TYPE_ORDER[a.dishType] - DISH_TYPE_ORDER[b.dishType])
      .map(item => (
        <li key={item.id} className="flex items-center justify-between py-1">
          <Link to={`/recipes/${item.recipe.id}`} className="text-primary-700 hover:underline font-medium">
            {item.recipe.name}
          </Link>
          <span className="text-xs text-gray-500">
            {DISH_TYPE_LABELS[item.dishType]} · {DIFFICULTY_LABELS[item.recipe.difficulty]} · {item.recipe.durationMin} 分钟
          </span>
        </li>
      ))}
  </ul>
</div>
```

- [ ] **Step 3: 加 DISH_TYPE_ORDER 常量**

在文件顶部（import 后）加：

```typescript
const DISH_TYPE_ORDER: Record<string, number> = {
  MEAT: 1, SMALL_MEAT: 2, VEG: 3, SOUP: 4, COLD: 5,
};
```

- [ ] **Step 4: 改标题和日期显示**

把：
```tsx
{fmtDate(menu.startDate)} ~ {fmtDate(menu.endDate)} · {menu.items.length} 道菜
```

改为：
```tsx
{fmtDate(menu.startDate)} · {menu.items.length} 道菜
```

- [ ] **Step 5: 提交**

```bash
cd "D:\项目管理\vibecoding\MyMenu"
git add apps/web/src/pages/MenuDetailPage.tsx
git commit -m "refactor(web): MenuDetailPage 菜品按 DishType 排序"
```

---

## Task 10: 端到端手动验证

**Files:** 无

- [ ] **Step 1: 重启 web 容器（让 Vite 重新发现）**

```bash
cd "D:\项目管理\vibecoding\MyMenu"
docker compose -f docker-compose.dev.yml restart web
```

- [ ] **Step 2: 浏览器硬刷新**

在浏览器打开 http://localhost:5173，按 Ctrl+Shift+R 硬刷新。

- [ ] **Step 3: 走完整流程**

1. 用 demo / changeme123 登录
2. 进入"菜单配置" → 看到"一日四菜"配置（含 4 条 rule：1 荤、1 小荤、1 素、1 汤）
3. 点"+"添加新配置 → 默认 4 条 rule
4. 进入"菜单" → 点"+ 生成新菜单" → 选"一日四菜" + 今天 → 生成
5. 进入菜单详情 → 看到 4 道菜按 DishType 排序：荤 → 小荤 → 素 → 汤
6. 看采购清单 → 不含 5 项基础调料

- [ ] **Step 4: 确认无 Console 错误**

浏览器 F12 → Console 标签 → 应该是干净的（除了 React Router 警告和浏览器扩展错误）

- [ ] **Step 5: 提交（如有微调）**

如有微调代码，单独 commit。无则跳过。

---

## 验收标准（来自 spec）

✅ Task 2 单测通过（核心算法）
✅ Task 4 e2e 通过
✅ Task 5 数据库清空
✅ Task 6 seed 成功，新默认配置存在
✅ Task 7-9 前端文案全部改完，无"第 N 天"残留
✅ Task 10 完整流程手动验证通过
