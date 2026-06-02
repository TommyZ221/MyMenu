# 菜单配置 V2 (mealType + 日期范围) 实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 让 MenuConfig 支持按"餐别"分组（早/中/晚），可应用于 1-N 天，支持编辑现有配置和重新生成单道菜。

**Architecture:**
- DB: `MenuItem` 加 `mealType` 字段（enum, nullable）
- 算法：全局去重（整个菜单内尽量不重复），菜不够允许重复
- API: 加 PATCH /menu-configs/:id, PATCH /menus/:menuId/items/:itemId
- 前端：弹窗编辑、日期范围、(date,mealType) 二维分组

**Tech Stack:** Prisma 6 + NestJS 10 + React 18 + Vite 5

**Spec:** `docs/superpowers/specs/2026-06-02-menu-meal-type-and-date-range-design.md`

---

## 文件结构

**新增文件：**
- `apps/api/src/menus/menu-items.controller.ts`（PATCH 单道菜）
- `apps/api/src/menus/dto/regenerate-item.dto.ts`

**修改文件：**
- `apps/api/prisma/schema.prisma`（加 MealType enum + MenuItem.mealType）
- `apps/api/prisma/migrations/xxx_add_meal_type/migration.sql`（自动生成）
- `apps/api/prisma/seed.ts`（拆 demo 配置为 中饭 2 + 晚饭 2）
- `apps/api/src/menu-configs/menu-configs.controller.ts`（加 PATCH）
- `apps/api/src/menu-configs/menu-configs.service.ts`（加 update）
- `apps/api/src/menu-configs/dto/update-menu-config.dto.ts`（新）
- `apps/api/src/menus/dto/generate-menu.dto.ts`（加 endDate + 验证）
- `apps/api/src/menus/menus.controller.ts`（加 PATCH items/:itemId）
- `apps/api/src/menus/menus.service.ts`（生成 endDate 范围 + 调 generator）
- `apps/api/src/menus/menu-generator.ts`（endDate + 全局去重 + mealType + excludeRecipeIds）
- `apps/api/src/menus/menu-generator.spec.ts`（更新单测）
- `apps/api/test/menus.e2e-spec.ts`（更新 + 加新断言）
- `packages/shared-types/src/menu-config.ts`（Rule.mealType + MEAL_TYPE_LABELS）
- `packages/shared-types/src/menu.ts`（MealType + MenuItem.mealType + GenerateMenuInput.endDate）
- `packages/shared-types/src/index.ts`（导出新类型）
- `apps/web/src/pages/MenuConfigsPage.tsx`（弹窗编辑 + mealType 下拉）
- `apps/web/src/pages/GenerateMenuPage.tsx`（endDate 字段）
- `apps/web/src/pages/MenuDetailPage.tsx`（二维分组 + 重新生成按钮）
- `apps/web/src/lib/menus.api.ts`（加 regenerateItem）
- `apps/web/src/lib/menu-configs.api.ts`（加 update）

---

## Task 1: Prisma schema + migration

**Files:**
- Modify: `apps/api/prisma/schema.prisma`

- [ ] **Step 1: 加 MealType enum + MenuItem.mealType 字段**

打开 `apps/api/prisma/schema.prisma`，找到 DishType enum 定义后面加：

```prisma
enum MealType {
  BREAKFAST
  LUNCH
  DINNER
}
```

在 `model MenuItem` 里加 `mealType` 字段（放在 `dishType` 下面）：

```prisma
model MenuItem {
  id        String   @id @default(cuid())
  menuId    String
  date      DateTime
  mealType  MealType?
  dishType  DishType
  position  Int
  recipeId  String
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  menu      Menu     @relation(fields: [menuId], references: [id], onDelete: Cascade)
  recipe    Recipe   @relation(fields: [recipeId], references: [id])
  
  @@index([menuId, date])
}
```

- [ ] **Step 2: 跑 migration**

```bash
cd D:\项目管理\vibecoding\MyMenu
docker compose -f docker-compose.dev.yml exec api sh -c "cd /app/apps/api && npx prisma migrate dev --name add_meal_type"
```

Expected: 成功生成 `apps/api/prisma/migrations/<timestamp>_add_meal_type/migration.sql`，提示 "Your database is now in sync with your schema"

- [ ] **Step 3: 重启 API 容器**

```bash
docker compose -f docker-compose.dev.yml restart api
```

- [ ] **Step 4: 验证字段已加**

```bash
docker cp C:\Users\24483\AppData\Local\Temp\opencode\q.sql mymenu-postgres:/tmp/q.sql
```

`q.sql` 内容：
```sql
SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'MenuItem' AND column_name = 'mealType';
```

```bash
docker compose -f docker-compose.dev.yml exec postgres psql -U postgres -d mymenu -f /tmp/q.sql
```

Expected: 1 行 `mealType | USER-DEFINED` (enum)

- [ ] **Step 5: Commit**

```bash
git add apps/api/prisma/schema.prisma apps/api/prisma/migrations/
git commit -m "feat(db): 加 MealType enum + MenuItem.mealType 字段"
```

---

## Task 2: shared-types 加 MealType 类型

**Files:**
- Modify: `packages/shared-types/src/menu-config.ts`
- Modify: `packages/shared-types/src/menu.ts`
- Modify: `packages/shared-types/src/index.ts`

- [ ] **Step 1: 改 menu-config.ts - Rule 加 mealType**

打开 `packages/shared-types/src/menu-config.ts`，把 `ConfigRule` 改为：

```ts
import type { DishType, Difficulty } from './recipe';
import type { MealType } from './menu';

export interface ConfigRule {
  type: DishType;
  mealType?: MealType;
  difficultyMax?: Difficulty;
  durationMax?: number;
}
```

- [ ] **Step 2: 改 menu.ts - 加 MealType + MenuItem.mealType + GenerateMenuInput.endDate**

打开 `packages/shared-types/src/menu.ts`，**最上面**加：

```ts
export type MealType = 'BREAKFAST' | 'LUNCH' | 'DINNER';

export const MEAL_TYPE_LABELS: Record<MealType, string> = {
  BREAKFAST: '早餐',
  LUNCH: '中饭',
  DINNER: '晚饭',
};

export const MEAL_TYPE_ORDER: Record<MealType, number> = {
  BREAKFAST: 1,
  LUNCH: 2,
  DINNER: 3,
};
```

找到 `MenuItem` 接口，加 `mealType` 字段：

```ts
export interface MenuItem {
  id: ID;
  date: ISODateString;
  mealType: MealType | null;
  dishType: DishType;
  position: number;
  recipe: Recipe;
}
```

找到 `GenerateMenuInput` 接口，加 `endDate`：

```ts
export interface GenerateMenuInput {
  configId: ID;
  startDate: string;
  endDate?: string;
  name?: string;
}
```

- [ ] **Step 3: index.ts 导出新类型**

打开 `packages/shared-types/src/index.ts`，确保导出：

```ts
export * from './menu';
export * from './menu-config';
```

（如果已经导出了整个 menu.ts 和 menu-config.ts，MEAL_TYPE_LABELS/MEAL_TYPE_ORDER/MealType 自动可用）

- [ ] **Step 4: TypeScript 编译检查**

```bash
cd D:\项目管理\vibecoding\MyMenu
docker compose -f docker-compose.dev.yml exec api sh -c "cd /app && pnpm --filter @mymenu/shared-types exec tsc --noEmit"
```

Expected: 无错误

- [ ] **Step 5: 重启 web 容器让 Vite 重新加载类型**

```bash
docker compose -f docker-compose.dev.yml restart web
```

- [ ] **Step 6: Commit**

```bash
git add packages/shared-types/src/
git commit -m "feat(shared-types): 加 MealType + Rule.mealType + MenuItem.mealType + endDate"
```

---

## Task 3: 改 menu-generator.ts - 支持 endDate + 全局去重 + mealType

**Files:**
- Modify: `apps/api/src/menus/menu-generator.ts`

- [ ] **Step 1: 改类型签名**

打开 `apps/api/src/menus/menu-generator.ts`，替换整个文件为：

```ts
import { DishType, Difficulty } from '@prisma/client';
import { MealType } from '@mymenu/shared-types';

export interface GeneratorRecipe {
  id: string;
  name?: string;
  dishType: DishType;
  difficulty: Difficulty;
  durationMin: number;
  lastUsedDaysAgo: number | null;
}

export interface GeneratorRule {
  type: DishType;
  mealType?: MealType;
  difficultyMax?: Difficulty;
  durationMax?: number;
}

export interface GeneratorInput {
  recipes: GeneratorRecipe[];
  rules: GeneratorRule[];
  startDate: string;
  endDate?: string;
  random?: () => number;
  excludeRecipeIds?: Set<string>;
}

export interface GeneratorItem {
  dishType: DishType;
  mealType: MealType | null;
  position: number;
  recipeId: string;
  eligibleCount: number;
}

export interface GeneratorDay {
  date: string;
  items: GeneratorItem[];
}

export interface GeneratorResult {
  days: GeneratorDay[];
  warnings: string[];
}

const MEAL_PRIORITY: Record<MealType, number> = { BREAKFAST: 1, LUNCH: 2, DINNER: 3 };

function eachDateInRange(start: string, end: string): string[] {
  const out: string[] = [];
  const s = new Date(`${start}T00:00:00Z`);
  const e = new Date(`${end}T00:00:00Z`);
  for (let d = new Date(s); d <= e; d.setUTCDate(d.getUTCDate() + 1)) {
    out.push(d.toISOString().slice(0, 10));
  }
  return out;
}

function isEligible(r: GeneratorRecipe, rule: GeneratorRule): boolean {
  if (r.dishType !== rule.type) return false;
  if (rule.difficultyMax && difficultyRank(r.difficulty) > difficultyRank(rule.difficultyMax)) return false;
  if (rule.durationMax && r.durationMin > rule.durationMax) return false;
  return true;
}

function difficultyRank(d: Difficulty): number {
  return { EASY: 1, MEDIUM: 2, HARD: 3 }[d];
}

function weightScore(r: GeneratorRecipe): number {
  if (r.lastUsedDaysAgo === null) return 1_000_000;
  return 100 + Math.min(r.lastUsedDaysAgo, 365);
}

function pickWeighted(
  candidates: GeneratorRecipe[],
  random: () => number,
): GeneratorRecipe {
  const total = candidates.reduce((s, r) => s + weightScore(r), 0);
  let target = random() * total;
  for (const r of candidates) {
    target -= weightScore(r);
    if (target <= 0) return r;
  }
  return candidates[candidates.length - 1];
}

export function generateMenu(input: GeneratorInput): GeneratorResult {
  const { recipes, rules, startDate, endDate, excludeRecipeIds } = input;
  const rng = input.random ?? Math.random;

  if (rules.length === 0) {
    return { days: [], warnings: ['没有配置任何菜'] };
  }

  const end = endDate ?? startDate;
  const dates = eachDateInRange(startDate, end);

  const used = new Set<string>(excludeRecipeIds ?? []);
  const warnings: string[] = [];
  const sortedRules = [...rules].sort((a, b) => {
    const ma = a.mealType ? MEAL_PRIORITY[a.mealType] : 99;
    const mb = b.mealType ? MEAL_PRIORITY[b.mealType] : 99;
    if (ma !== mb) return ma - mb;
    return 0;
  });

  const days: GeneratorDay[] = dates.map(date => ({ date, items: [] }));

  sortedRules.forEach((rule, ruleIdx) => {
    days.forEach((day, dayIdx) => {
      let candidates = recipes.filter(r => isEligible(r, rule) && !used.has(r.id));
      let eligibleCount = candidates.length;
      let allowRepeat = false;

      if (candidates.length === 0) {
        candidates = recipes.filter(r => isEligible(r, rule));
        eligibleCount = candidates.length;
        allowRepeat = true;
        if (candidates.length > 0) {
          warnings.push(`菜谱不足：第 ${dayIdx + 1} 天 ${rule.mealType ?? '该餐'} ${rule.type} 允许重复`);
        } else {
          warnings.push(`没有可用的 ${rule.type} 类型菜谱`);
        }
      }

      if (candidates.length === 0) return;

      const picked = pickWeighted(candidates, rng);
      if (!allowRepeat || candidates.length > 1 || !excludeRecipeIds?.has(picked.id)) {
        used.add(picked.id);
      }
      day.items.push({
        dishType: rule.type,
        mealType: rule.mealType ?? null,
        position: ruleIdx,
        recipeId: picked.id,
        eligibleCount,
      });
    });
  });

  return { days, warnings };
}
```

- [ ] **Step 2: TypeScript 编译检查**

```bash
cd D:\项目管理\vibecoding\MyMenu
docker compose -f docker-compose.dev.yml exec api sh -c "cd /app/apps/api && npx tsc --noEmit 2>&1 | head -20"
```

Expected: 无错误

- [ ] **Step 3: Commit**

```bash
git add apps/api/src/menus/menu-generator.ts
git commit -m "refactor(menu-generator): 支持 endDate + 全局去重 + mealType + excludeRecipeIds"
```

---

## Task 4: 改 menu-generator.spec.ts 单测

**Files:**
- Modify: `apps/api/src/menus/menu-generator.spec.ts`

- [ ] **Step 1: 重写整个 spec 文件**

打开 `apps/api/src/menus/menu-generator.spec.ts`，**整个文件**替换为：

```ts
import { generateMenu, GeneratorInput, GeneratorRecipe, GeneratorRule } from './menu-generator';
import { DishType, Difficulty } from '@prisma/client';

function makeRecipe(overrides: Partial<GeneratorRecipe> = {}): GeneratorRecipe {
  return {
    id: 'r-' + Math.random().toString(36).slice(2, 8),
    name: 'Test Recipe',
    dishType: DishType.MEAT,
    difficulty: Difficulty.EASY,
    durationMin: 20,
    lastUsedDaysAgo: null,
    ...overrides,
  };
}

const START = '2026-06-02';

describe('generateMenu (date range + mealType + global dedup)', () => {
  describe('basic single-day', () => {
    it('generates 1 day with N items from N rules', () => {
      const input: GeneratorInput = {
        recipes: [
          makeRecipe({ id: 'a', dishType: DishType.MEAT }),
          makeRecipe({ id: 'b', dishType: DishType.VEG }),
          makeRecipe({ id: 'c', dishType: DishType.SOUP }),
        ],
        rules: [
          { type: DishType.MEAT },
          { type: DishType.VEG },
          { type: DishType.SOUP },
        ],
        startDate: START,
      };
      const result = generateMenu(input);
      expect(result.days).toHaveLength(1);
      expect(result.days[0].date).toBe(START);
      expect(result.days[0].items).toHaveLength(3);
    });

    it('returns empty days and warning for empty rules', () => {
      const result = generateMenu({ recipes: [makeRecipe()], rules: [], startDate: START });
      expect(result.days).toEqual([]);
      expect(result.warnings).toContain('没有配置任何菜');
    });
  });

  describe('date range', () => {
    it('generates N days for N-day range with same rules', () => {
      const input: GeneratorInput = {
        recipes: [makeRecipe({ id: 'a', dishType: DishType.MEAT }), makeRecipe({ id: 'b', dishType: DishType.MEAT })],
        rules: [{ type: DishType.MEAT }],
        startDate: START,
        endDate: '2026-06-04',
      };
      const result = generateMenu(input);
      expect(result.days).toHaveLength(3);
      expect(result.days.map(d => d.date)).toEqual(['2026-06-02', '2026-06-03', '2026-06-04']);
    });

    it('defaults endDate to startDate when omitted', () => {
      const input: GeneratorInput = {
        recipes: [makeRecipe()],
        rules: [{ type: DishType.MEAT }],
        startDate: START,
      };
      const result = generateMenu(input);
      expect(result.days).toHaveLength(1);
    });
  });

  describe('mealType ordering', () => {
    it('sorts items within a day by mealType: BREAKFAST → LUNCH → DINNER', () => {
      const input: GeneratorInput = {
        recipes: [
          makeRecipe({ id: 'a', dishType: DishType.VEG }),
          makeRecipe({ id: 'b', dishType: DishType.MEAT }),
        ],
        rules: [
          { type: DishType.MEAT, mealType: 'DINNER' },
          { type: DishType.VEG, mealType: 'BREAKFAST' },
        ],
        startDate: START,
      };
      const result = generateMenu(input);
      expect(result.days[0].items[0].mealType).toBe('BREAKFAST');
      expect(result.days[0].items[1].mealType).toBe('DINNER');
    });

    it('groups rules without mealType at the end', () => {
      const input: GeneratorInput = {
        recipes: [makeRecipe({ id: 'a' }), makeRecipe({ id: 'b', dishType: DishType.VEG })],
        rules: [
          { type: DishType.VEG },
          { type: DishType.MEAT, mealType: 'LUNCH' },
        ],
        startDate: START,
      };
      const result = generateMenu(input);
      expect(result.days[0].items[0].mealType).toBe('LUNCH');
      expect(result.days[0].items[1].mealType).toBeNull();
    });
  });

  describe('rule filtering', () => {
    it('only picks recipes matching the dish type', () => {
      const result = generateMenu({
        recipes: [makeRecipe({ id: 'meat', dishType: DishType.MEAT }), makeRecipe({ id: 'veg', dishType: DishType.VEG })],
        rules: [{ type: DishType.MEAT }],
        startDate: START,
      });
      expect(result.days[0].items[0].recipeId).toBe('meat');
    });

    it('respects difficultyMax', () => {
      const result = generateMenu({
        recipes: [
          makeRecipe({ id: 'easy', difficulty: Difficulty.EASY }),
          makeRecipe({ id: 'hard', dishType: DishType.MEAT, difficulty: Difficulty.HARD }),
        ],
        rules: [{ type: DishType.MEAT, difficultyMax: Difficulty.MEDIUM }],
        startDate: START,
        random: () => 0.5,
      });
      expect(result.days[0].items[0].recipeId).toBe('easy');
    });

    it('respects durationMax', () => {
      const result = generateMenu({
        recipes: [
          makeRecipe({ id: 'fast', durationMin: 10 }),
          makeRecipe({ id: 'slow', dishType: DishType.MEAT, durationMin: 60 }),
        ],
        rules: [{ type: DishType.MEAT, durationMax: 30 }],
        startDate: START,
        random: () => 0.5,
      });
      expect(result.days[0].items[0].recipeId).toBe('fast');
    });
  });

  describe('global deduplication', () => {
    it('does not repeat a recipe within the same menu (2 days, 2 recipes, 1 rule each)', () => {
      const result = generateMenu({
        recipes: [makeRecipe({ id: 'a' }), makeRecipe({ id: 'b' })],
        rules: [{ type: DishType.MEAT }],
        startDate: START,
        endDate: '2026-06-03',
      });
      const ids = result.days.flatMap(d => d.items.map(i => i.recipeId));
      expect(ids).toHaveLength(2);
      expect(new Set(ids).size).toBe(2);
    });

    it('warns and allows repeat when not enough recipes', () => {
      const result = generateMenu({
        recipes: [makeRecipe({ id: 'a' })],
        rules: [{ type: DishType.MEAT }],
        startDate: START,
        endDate: '2026-06-04',
      });
      expect(result.warnings.some(w => w.includes('菜谱不足'))).toBe(true);
      expect(result.days.flatMap(d => d.items)).toHaveLength(3);
    });
  });

  describe('excludeRecipeIds (regenerate single item)', () => {
    it('skips excluded recipes when picking', () => {
      const result = generateMenu({
        recipes: [
          makeRecipe({ id: 'a' }),
          makeRecipe({ id: 'b' }),
          makeRecipe({ id: 'c' }),
        ],
        rules: [{ type: DishType.MEAT }],
        startDate: START,
        excludeRecipeIds: new Set(['a', 'b']),
        random: () => 0.5,
      });
      expect(result.days[0].items[0].recipeId).toBe('c');
    });

    it('returns empty if all recipes are excluded', () => {
      const result = generateMenu({
        recipes: [makeRecipe({ id: 'a' })],
        rules: [{ type: DishType.MEAT }],
        startDate: START,
        excludeRecipeIds: new Set(['a']),
      });
      expect(result.days[0].items).toHaveLength(0);
      expect(result.warnings.length).toBeGreaterThan(0);
    });
  });

  describe('warnings', () => {
    it('warns when no recipe matches a rule', () => {
      const result = generateMenu({
        recipes: [makeRecipe({ dishType: DishType.VEG })],
        rules: [{ type: DishType.MEAT }],
        startDate: START,
      });
      expect(result.warnings).toHaveLength(1);
    });

    it('returns no warnings when generation succeeds without repeats', () => {
      const result = generateMenu({
        recipes: [makeRecipe({ id: 'a' }), makeRecipe({ id: 'b', dishType: DishType.VEG })],
        rules: [{ type: DishType.MEAT }, { type: DishType.VEG }],
        startDate: START,
      });
      expect(result.warnings).toEqual([]);
    });
  });
});
```

- [ ] **Step 2: 跑单测**

```bash
cd D:\项目管理\vibecoding\MyMenu
docker compose -f docker-compose.dev.yml restart api
Start-Sleep -Seconds 12
docker compose -f docker-compose.dev.yml exec api sh -c "cd /app/apps/api && pnpm test -- --testPathPattern=menu-generator"
```

Expected: 所有测试 PASS（应该 ~17 个）

- [ ] **Step 3: Commit**

```bash
git add apps/api/src/menus/menu-generator.spec.ts
git commit -m "test(menu-generator): 重写单测 - 覆盖 endDate/mealType/全局去重/exclude"
```

---

## Task 5: 改 menus.service.ts - 传 endDate + mealType 到 generator

**Files:**
- Modify: `apps/api/src/menus/menus.service.ts`
- Modify: `apps/api/src/menus/dto/generate-menu.dto.ts`

- [ ] **Step 1: 改 generate-menu.dto.ts - 加 endDate 验证**

打开 `apps/api/src/menus/dto/generate-menu.dto.ts`，**整个文件**替换为：

```ts
import { IsDateString, IsOptional, IsString, MaxLength, Validate } from 'class-validator';

export class GenerateMenuDto {
  @IsString()
  configId!: string;

  @IsDateString()
  startDate!: string;

  @IsOptional()
  @IsDateString()
  endDate?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  name?: string;
}
```

- [ ] **Step 2: 改 menus.service.ts - generate()**

打开 `apps/api/src/menus/menus.service.ts`，找到 `generate` 方法（约 line 35-118），**整个方法**替换为：

```ts
  async generate(userId: string, dto: GenerateMenuDto) {
    const config = await this.prisma.menuConfig.findFirst({
      where: { id: dto.configId, userId },
    });
    if (!config) throw new NotFoundException(`MenuConfig ${dto.configId} not found`);

    const startDate = new Date(dto.startDate);
    startDate.setUTCHours(0, 0, 0, 0);

    const endDateStr = dto.endDate ?? dto.startDate;
    const endDate = new Date(endDateStr);
    endDate.setUTCHours(0, 0, 0, 0);
    if (endDate < startDate) {
      throw new BadRequestException('endDate must be >= startDate');
    }
    const dayCount = Math.floor((endDate.getTime() - startDate.getTime()) / (24 * 60 * 60 * 1000)) + 1;
    if (dayCount > 14) {
      throw new BadRequestException('Date range too long (max 14 days)');
    }

    const rules = config.rules as { type: string; mealType?: string; difficultyMax?: string; durationMax?: number }[];
    if (!Array.isArray(rules) || rules.length === 0) {
      throw new BadRequestException('Menu config has no rules');
    }

    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const recentMenuItems = await this.prisma.menuItem.findMany({
      where: {
        recipe: { userId },
        date: { gte: sevenDaysAgo },
      },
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
      startDate: dto.startDate,
      endDate: endDateStr,
    });

    const name = dto.name || `菜单 ${dto.startDate}${dayCount > 1 ? ` ~ ${endDateStr}` : ''}`;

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

- [ ] **Step 3: 跑单测（确认没破坏）**

```bash
cd D:\项目管理\vibecoding\MyMenu
docker compose -f docker-compose.dev.yml restart api
Start-Sleep -Seconds 12
docker compose -f docker-compose.dev.yml exec api sh -c "cd /app/apps/api && pnpm test"
```

Expected: 31+ tests pass

- [ ] **Step 4: 用 API 验证 endDate**

```bash
cd D:\项目管理\vibecoding\MyMenu
$tok = (Invoke-RestMethod -Method Post -Uri "http://localhost:3000/api/auth/login" -ContentType "application/json" -Body '{"username":"demo","password":"changeme123"}').accessToken
$h = @{Authorization="Bearer $tok"}
$cfg = (Invoke-RestMethod -Uri "http://localhost:3000/api/menu-configs" -Headers $h) | Where-Object { $_.id -eq "seed-config-1day" }
$body = @{configId=$cfg.id; startDate='2026-06-05'; endDate='2026-06-06'; name='2day-test'} | ConvertTo-Json
$m = Invoke-RestMethod -Method Post -Uri "http://localhost:3000/api/menus/generate" -Headers $h -ContentType "application/json" -Body $body
Write-Host "items count: $($m.menu.items.Count)"
Write-Host "dates: $(($m.menu.items | ForEach-Object { $_.date } | Sort-Object | Get-Unique) -join ', ')"
```

Expected: items.Count > 0, dates 应该包含 2026-06-05 和 2026-06-06

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/menus/menus.service.ts apps/api/src/menus/dto/generate-menu.dto.ts
git commit -m "feat(menus): generate 接受 endDate (1-14 天范围)"
```

---

## Task 6: 改菜单详情 DTO - shoppingList 加 dayCount/mealCount

**Files:**
- Modify: `apps/api/src/menus/menus.service.ts`

- [ ] **Step 1: 改 getShoppingList 返回结构**

打开 `apps/api/src/menus/menus.service.ts`，找到 `getShoppingList` 方法（约 line 127-160）。把 `return { ... }` 块替换为：

```ts
    const dayMs = 24 * 60 * 60 * 1000;
    const startStr = menu.startDate.toISOString().slice(0, 10);
    const endStr = menu.endDate.toISOString().slice(0, 10);
    const dayCount = Math.floor((menu.endDate.getTime() - menu.startDate.getTime()) / dayMs) + 1;

    return {
      menuId: menu.id,
      dateRange: dayCount === 1 ? startStr : `${startStr} ~ ${endStr}`,
      dayCount,
      mealCount: menu.items.length,
      items: shopping.items,
      summary: {
        totalItems: shopping.totalItems,
        filteredPantryItems: shopping.filteredPantryItems,
        recipeCount: recipes.length,
      },
    };
```

（保留 `shopping.items` 和 `summary` 块的现有逻辑，把外层 return 替换为上面这个）

- [ ] **Step 2: 跑单测确认无破坏**

```bash
cd D:\项目管理\vibecoding\MyMenu
docker compose -f docker-compose.dev.yml restart api
Start-Sleep -Seconds 12
docker compose -f docker-compose.dev.yml exec api sh -c "cd /app/apps/api && pnpm test"
```

Expected: PASS

- [ ] **Step 3: API 验证**

```bash
cd D:\项目管理\vibecoding\MyMenu
$tok = (Invoke-RestMethod -Method Post -Uri "http://localhost:3000/api/auth/login" -ContentType "application/json" -Body '{"username":"demo","password":"changeme123"}').accessToken
$h = @{Authorization="Bearer $tok"}
$menus = Invoke-RestMethod -Uri "http://localhost:3000/api/menus" -Headers $h
$sl = Invoke-RestMethod -Uri "http://localhost:3000/api/menus/$($menus[0].id)/shopping-list" -Headers $h
$sl | Format-List dateRange, dayCount, mealCount, summary
```

Expected: `dateRange` 是日期或日期范围，`dayCount` ≥ 1, `mealCount` = 菜数

- [ ] **Step 4: Commit**

```bash
git add apps/api/src/menus/menus.service.ts
git commit -m "feat(menus): shoppingList 加 dayCount/mealCount 字段 + 范围 dateRange"
```

---

## Task 7: 后端 - PATCH /api/menu-configs/:id（编辑配置）

**Files:**
- Create: `apps/api/src/menu-configs/dto/update-menu-config.dto.ts`
- Modify: `apps/api/src/menu-configs/menu-configs.controller.ts`
- Modify: `apps/api/src/menu-configs/menu-configs.service.ts`

- [ ] **Step 1: 创 UpdateMenuConfigDto**

创建 `apps/api/src/menu-configs/dto/update-menu-config.dto.ts`：

```ts
import { Type } from 'class-transformer';
import { IsArray, IsBoolean, IsIn, IsInt, IsOptional, IsString, MaxLength, Min, ValidateNested } from 'class-validator';

const DISH_TYPES = ['MEAT', 'SMALL_MEAT', 'VEG', 'SOUP', 'COLD'] as const;
const MEAL_TYPES = ['BREAKFAST', 'LUNCH', 'DINNER'] as const;
const DIFFICULTIES = ['EASY', 'MEDIUM', 'HARD'] as const;

class ConfigRuleDto {
  @IsIn(DISH_TYPES as readonly string[])
  type!: (typeof DISH_TYPES)[number];

  @IsOptional()
  @IsIn(MEAL_TYPES as readonly string[])
  mealType?: (typeof MEAL_TYPES)[number];

  @IsOptional()
  @IsIn(DIFFICULTIES as readonly string[])
  difficultyMax?: (typeof DIFFICULTIES)[number];

  @IsOptional()
  @IsInt()
  @Min(1)
  durationMax?: number;
}

export class UpdateMenuConfigDto {
  @IsOptional()
  @IsString()
  @MaxLength(30)
  name?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ConfigRuleDto)
  rules?: ConfigRuleDto[];

  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;
}
```

- [ ] **Step 2: 改 controller - 加 PATCH**

打开 `apps/api/src/menu-configs/menu-configs.controller.ts`，加 `Patch` import + 加方法：

```ts
import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, UseGuards } from '@nestjs/common';
// ... 其余 import

  @Patch(':id')
  update(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string,
    @Body() dto: UpdateMenuConfigDto,
  ) {
    return this.service.update(user.id, id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@CurrentUser() user: CurrentUserPayload, @Param('id') id: string) {
    return this.service.remove(user.id, id);
  }
```

并在文件**顶部**加 import：

```ts
import { UpdateMenuConfigDto } from './dto/update-menu-config.dto';
```

- [ ] **Step 3: 改 service - 加 update 方法**

打开 `apps/api/src/menu-configs/menu-configs.service.ts`，加 `update` 方法（在 `create` 后）：

```ts
  async update(userId: string, id: string, dto: UpdateMenuConfigDto) {
    const existing = await this.prisma.menuConfig.findFirst({ where: { id, userId } });
    if (!existing) throw new NotFoundException(`MenuConfig ${id} not found`);

    const data: any = {};
    if (dto.name !== undefined) data.name = dto.name;
    if (dto.rules !== undefined) data.rules = dto.rules as any;
    if (dto.isDefault !== undefined && dto.isDefault) {
      await this.prisma.menuConfig.updateMany({
        where: { userId, isDefault: true, NOT: { id } },
        data: { isDefault: false },
      });
      data.isDefault = true;
    } else if (dto.isDefault === false) {
      data.isDefault = false;
    }

    return this.prisma.menuConfig.update({ where: { id }, data });
  }
```

并在顶部加 imports：

```ts
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { UpdateMenuConfigDto } from './dto/update-menu-config.dto';
```

- [ ] **Step 4: 重启 + API 验证**

```bash
cd D:\项目管理\vibecoding\MyMenu
docker compose -f docker-compose.dev.yml restart api
Start-Sleep -Seconds 12

$tok = (Invoke-RestMethod -Method Post -Uri "http://localhost:3000/api/auth/login" -ContentType "application/json" -Body '{"username":"demo","password":"changeme123"}').accessToken
$h = @{Authorization="Bearer $tok"}
$body = @{
  name = "测试编辑"
  rules = @(
    @{ type = "MEAT"; mealType = "LUNCH" },
    @{ type = "VEG"; mealType = "LUNCH" }
  )
} | ConvertTo-Json
Invoke-RestMethod -Method Patch -Uri "http://localhost:3000/api/menu-configs/seed-config-1day" -Headers $h -ContentType "application/json" -Body $body | Format-List name, rules
```

Expected: 200 OK，返回 `{ name: "测试编辑", rules: [{type: "MEAT", mealType: "LUNCH"}, ...] }`

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/menu-configs/
git commit -m "feat(api): PATCH /api/menu-configs/:id 支持编辑配置"
```

---

## Task 8: 后端 - PATCH /api/menus/:menuId/items/:itemId（重新生成单道菜）

**Files:**
- Modify: `apps/api/src/menus/menus.controller.ts`
- Modify: `apps/api/src/menus/menus.service.ts`

- [ ] **Step 1: 改 controller - 加 PATCH 端点**

打开 `apps/api/src/menus/menus.controller.ts`，在 `remove` 方法前加：

```ts
  @Patch(':menuId/items/:itemId')
  regenerateItem(
    @CurrentUser() user: CurrentUserPayload,
    @Param('menuId') menuId: string,
    @Param('itemId') itemId: string,
  ) {
    return this.service.regenerateItem(user.id, menuId, itemId);
  }
```

- [ ] **Step 2: 改 service - 加 regenerateItem 方法**

打开 `apps/api/src/menus/menus.service.ts`，在 `remove` 之前加：

```ts
  async regenerateItem(userId: string, menuId: string, itemId: string) {
    const menu = await this.prisma.menu.findFirst({
      where: { id: menuId, userId },
      include: { config: true },
    });
    if (!menu) throw new NotFoundException(`Menu ${menuId} not found`);

    const item = await this.prisma.menuItem.findFirst({ where: { id: itemId, menuId } });
    if (!item) throw new NotFoundException(`MenuItem ${itemId} not found`);

    const allItems = await this.prisma.menuItem.findMany({
      where: { menuId },
      select: { recipeId: true },
    });
    const usedRecipeIds = new Set(allItems.map(i => i.recipeId));
    usedRecipeIds.delete(item.recipeId);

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

    const candidates = await this.prisma.recipe.findMany({
      where: {
        userId,
        dishType: item.dishType,
        id: { notIn: Array.from(usedRecipeIds) },
      },
      select: { id: true, dishType: true, difficulty: true, durationMin: true },
    });

    if (candidates.length === 0) {
      const fallback = await this.prisma.recipe.findMany({
        where: { userId, dishType: item.dishType },
        select: { id: true, dishType: true, difficulty: true, durationMin: true },
      });
      if (fallback.length === 0) {
        throw new BadRequestException(`No recipes of type ${item.dishType} found`);
      }
      const picked = fallback[Math.floor(Math.random() * fallback.length)];
      return this.prisma.menuItem.update({ where: { id: itemId }, data: { recipeId: picked.id } });
    }

    const picked = candidates.sort((a, b) => {
      const la = lastUsedMap.get(a.id) ?? 9999;
      const lb = lastUsedMap.get(b.id) ?? 9999;
      return lb - la;
    })[0];

    return this.prisma.menuItem.update({ where: { id: itemId }, data: { recipeId: picked.id } });
  }
```

- [ ] **Step 3: 重启 + API 验证**

```bash
cd D:\项目管理\vibecoding\MyMenu
docker compose -f docker-compose.dev.yml restart api
Start-Sleep -Seconds 12

$tok = (Invoke-RestMethod -Method Post -Uri "http://localhost:3000/api/auth/login" -ContentType "application/json" -Body '{"username":"demo","password":"changeme123"}').accessToken
$h = @{Authorization="Bearer $tok"}
$menus = Invoke-RestMethod -Uri "http://localhost:3000/api/menus" -Headers $h
$menu = $menus[0]
$item = $menu.items[0]
Write-Host "before: $($item.recipeId)"
$new = Invoke-RestMethod -Method Patch -Uri "http://localhost:3000/api/menus/$($menu.id)/items/$($item.id)" -Headers $h
Write-Host "after: $($new.recipeId)"
```

Expected: 200 OK, `after` 可能与 `before` 不同（如果还有别的同 dishType 菜可选）

- [ ] **Step 4: Commit**

```bash
git add apps/api/src/menus/
git commit -m "feat(api): PATCH /api/menus/:menuId/items/:itemId 重新生成单道菜"
```

---

## Task 9: seed 改 - demo 配置拆为"中饭 2 + 晚饭 2"

**Files:**
- Modify: `apps/api/prisma/seed.ts`
- Modify: `D:\项目管理\vibecoding\MyMenu\apps\api\prisma\seed.ts`（**注意**：这是 seed 容器内路径不挂载，需要用 docker cp）

- [ ] **Step 1: 改 seed.ts**

打开 `apps/api/prisma/seed.ts`，找到 menuConfig.upsert 块（之前 Task 6 改成 `seed-config-1day`），替换为：

```ts
  await prisma.menuConfig.upsert({
    where: { id: 'seed-config-meal' },
    update: {},
    create: {
      id: 'seed-config-meal',
      userId: user.id,
      name: '中饭 2 菜 + 晚饭 2 菜',
      isDefault: true,
      rules: [
        { type: 'MEAT', mealType: 'LUNCH' },
        { type: 'VEG', mealType: 'LUNCH' },
        { type: 'SMALL_MEAT', mealType: 'DINNER' },
        { type: 'SOUP', mealType: 'DINNER' },
      ],
    },
  });
  console.log('Seeded 1 default menu config (meal-type)');
```

- [ ] **Step 2: 复制到容器 + 跑 seed**

```bash
cd D:\项目管理\vibecoding\MyMenu
docker cp apps/api/prisma/seed.ts mymenu-api:/app/apps/api/prisma/seed.ts
docker compose -f docker-compose.dev.yml exec api sh -c "cd /app/apps/api && npx ts-node prisma/seed.ts" 2>&1 | tail -8
```

Expected: 输出 `Seeded 1 default menu config (meal-type)`

- [ ] **Step 3: 验证数据库**

```sql
SELECT id, name, rules FROM "MenuConfig";
```

Expected: 1 行，`name = "中饭 2 菜 + 晚饭 2 菜"`, rules 是 4 条带 mealType 的 JSON

- [ ] **Step 4: Commit**

```bash
git add apps/api/prisma/seed.ts
git commit -m "chore(seed): demo 配置改为'中饭 2 菜 + 晚饭 2 菜'"
```

---

## Task 10: 前端 - MenuConfigsPage 加餐别下拉 + 弹窗编辑

**Files:**
- Modify: `apps/web/src/pages/MenuConfigsPage.tsx`
- Modify: `apps/web/src/lib/menu-configs.api.ts`

- [ ] **Step 1: 改 menu-configs.api.ts - 加 update**

打开 `apps/web/src/lib/menu-configs.api.ts`，加 update：

```ts
import type { MenuConfig, ConfigRuleInput, CreateMenuConfigInput, UpdateMenuConfigInput } from '@mymenu/shared-types';
import { api } from './api';

export const menuConfigsApi = {
  list: () => api.get<MenuConfig[]>('/menu-configs'),
  create: (input: CreateMenuConfigInput) => api.post<MenuConfig>('/menu-configs', input),
  update: (id: string, input: UpdateMenuConfigInput) => api.patch<MenuConfig>(`/menu-configs/${id}`, input),
  setDefault: (id: string) => api.patch<MenuConfig>(`/menu-configs/${id}`, { isDefault: true }),
  remove: (id: string) => api.delete<void>(`/menu-configs/${id}`),
};
```

- [ ] **Step 2: shared-types 加 UpdateMenuConfigInput**

打开 `packages/shared-types/src/menu-config.ts`，加：

```ts
export interface UpdateMenuConfigInput {
  name?: string;
  rules?: ConfigRuleInput[];
  isDefault?: boolean;
}
```

（如果有 `ConfigRuleInput` 旧类型，需要确认 mealType 也在那里）

- [ ] **Step 3: 改 MenuConfigsPage.tsx - 加编辑功能**

打开 `apps/web/src/pages/MenuConfigsPage.tsx`，**整个文件**替换为：

```tsx
import { useState } from 'react';
import type { MenuConfig, DishType, Difficulty, MealType, CreateMenuConfigInput, UpdateMenuConfigInput } from '@mymenu/shared-types';
import { DISH_TYPE_LABELS, DIFFICULTY_LABELS, MEAL_TYPE_LABELS } from '@mymenu/shared-types';
import { menuConfigsApi } from '../lib/menu-configs.api';

const ALL_DISH_TYPES: DishType[] = ['MEAT', 'SMALL_MEAT', 'VEG', 'SOUP', 'COLD'];
const ALL_MEAL_TYPES: (MealType | '')[] = ['', 'BREAKFAST', 'LUNCH', 'DINNER'];
const ALL_DIFFICULTIES: (Difficulty | '')[] = ['', 'EASY', 'MEDIUM', 'HARD'];

function defaultRules(): CreateMenuConfigInput['rules'] {
  return [
    { type: 'MEAT', mealType: 'LUNCH' },
    { type: 'VEG', mealType: 'LUNCH' },
    { type: 'SMALL_MEAT', mealType: 'DINNER' },
    { type: 'SOUP', mealType: 'DINNER' },
  ];
}

interface FormModalProps {
  initial: MenuConfig | null;
  onClose: () => void;
  onSaved: () => void;
}

function ConfigFormModal({ initial, onClose, onSaved }: FormModalProps) {
  const isEdit = initial !== null;
  const [name, setName] = useState(initial?.name ?? '');
  const [isDefault, setIsDefault] = useState(initial?.isDefault ?? false);
  const [rules, setRules] = useState<CreateMenuConfigInput['rules']>(
    initial ? (initial.rules as CreateMenuConfigInput['rules']) : defaultRules(),
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function addRule() { setRules([...rules, { type: 'VEG' as DishType }]); }
  function updateRule(idx: number, patch: Partial<CreateMenuConfigInput['rules'][number]>) {
    setRules(rules.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  }
  function removeRule(idx: number) { setRules(rules.filter((_, i) => i !== idx)); }
  function moveRule(idx: number, dir: -1 | 1) {
    const next = [...rules];
    const target = idx + dir;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target], next[idx]];
    setRules(next);
  }

  async function onSave() {
    setSaving(true);
    setError(null);
    try {
      if (isEdit && initial) {
        const payload: UpdateMenuConfigInput = { name, rules, isDefault };
        await menuConfigsApi.update(initial.id, payload);
      } else {
        const payload: CreateMenuConfigInput = { name, rules, isDefault };
        await menuConfigsApi.create(payload);
      }
      onSaved();
      onClose();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6">
        <h3 className="text-lg font-semibold mb-4">{isEdit ? '编辑菜单配置' : '新建菜单配置'}</h3>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">名称 *</label>
            <input
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              maxLength={30}
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-sm font-medium text-gray-700">菜谱 (一顿对应一条规则) *</label>
              <button type="button" onClick={addRule} className="text-sm text-primary-600 hover:underline">+ 添加规则</button>
            </div>
            <div className="space-y-2">
              {rules.map((r, idx) => (
                <div key={idx} className="border border-gray-200 rounded-md p-2 space-y-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs text-gray-500 w-16">第 {idx + 1} 顿</span>
                    <select
                      value={r.mealType ?? ''}
                      onChange={e => updateRule(idx, { mealType: (e.target.value || undefined) as MealType | undefined })}
                      className="border border-gray-300 rounded-md px-2 py-1 text-sm"
                    >
                      {ALL_MEAL_TYPES.map(m => <option key={m} value={m}>{m ? MEAL_TYPE_LABELS[m] : '不指定'}</option>)}
                    </select>
                    <select
                      value={r.type}
                      onChange={e => updateRule(idx, { type: e.target.value as DishType })}
                      className="border border-gray-300 rounded-md px-2 py-1 text-sm"
                    >
                      {ALL_DISH_TYPES.map(t => <option key={t} value={t}>{DISH_TYPE_LABELS[t]}</option>)}
                    </select>
                    <button type="button" onClick={() => moveRule(idx, -1)} className="text-gray-500 hover:text-gray-700 px-1" disabled={idx === 0}>↑</button>
                    <button type="button" onClick={() => moveRule(idx, 1)} className="text-gray-500 hover:text-gray-700 px-1" disabled={idx === rules.length - 1}>↓</button>
                    <button type="button" onClick={() => removeRule(idx)} className="text-red-500 hover:underline text-sm">删除</button>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-gray-600">
                    <span>难度 ≤</span>
                    <select
                      value={r.difficultyMax ?? ''}
                      onChange={e => updateRule(idx, { difficultyMax: (e.target.value || undefined) as Difficulty | undefined })}
                      className="border border-gray-300 rounded-md px-2 py-0.5 text-xs"
                    >
                      {ALL_DIFFICULTIES.map(d => <option key={d} value={d}>{d ? DIFFICULTY_LABELS[d] : '不限'}</option>)}
                    </select>
                    <span>时间 ≤</span>
                    <input
                      type="number"
                      value={r.durationMax ?? ''}
                      onChange={e => updateRule(idx, { durationMax: e.target.value ? Number(e.target.value) : undefined })}
                      placeholder="不限"
                      className="border border-gray-300 rounded-md px-2 py-0.5 text-xs w-20"
                    />
                    <span>分钟</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={isDefault} onChange={e => setIsDefault(e.target.checked)} />
            设为默认配置
          </label>
          {error && <div className="text-red-600 text-sm">{error}</div>}
        </div>
        <div className="flex justify-end gap-2 mt-6">
          <button onClick={onClose} className="px-4 py-2 text-sm border border-gray-300 rounded-md hover:bg-gray-50">取消</button>
          <button onClick={onSave} disabled={saving || !name || rules.length === 0} className="px-4 py-2 text-sm bg-primary-600 text-white rounded-md hover:bg-primary-700 disabled:opacity-50">
            {saving ? '保存中...' : '保存'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function MenuConfigsPage() {
  const [configs, setConfigs] = useState<MenuConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modal, setModal] = useState<{ mode: 'create' } | { mode: 'edit'; config: MenuConfig } | null>(null);

  async function load() {
    setLoading(true);
    try {
      setConfigs(await menuConfigsApi.list());
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  useState(() => { load(); });

  async function onSetDefault(cfg: MenuConfig) {
    try {
      await menuConfigsApi.setDefault(cfg.id);
      await load();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function onDelete(id: string) {
    if (!confirm('确定要删除此配置？')) return;
    try {
      await menuConfigsApi.remove(id);
      await load();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  if (loading) return <div className="p-8 text-gray-500">加载中...</div>;
  if (error) return <div className="p-8 text-red-600">{error}</div>;

  return (
    <div className="min-h-screen bg-primary-50 p-4 md:p-8">
      <div className="max-w-3xl mx-auto">
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-2xl font-bold text-primary-800">菜单配置</h1>
          <button onClick={() => setModal({ mode: 'create' })} className="bg-primary-600 text-white px-4 py-2 rounded-md text-sm hover:bg-primary-700">+ 新建配置</button>
        </div>
        <div className="space-y-3">
          {configs.map(cfg => (
            <div key={cfg.id} className="bg-white rounded-lg shadow-sm p-4">
              <div className="flex items-start justify-between mb-2">
                <div>
                  <h3 className="font-semibold text-primary-800">
                    {cfg.name} {cfg.isDefault && <span className="text-xs bg-primary-100 text-primary-700 rounded-full px-2 py-0.5 ml-2">默认</span>}
                  </h3>
                  <p className="text-xs text-gray-500 mt-1">{cfg.rules.length} 顿</p>
                </div>
                <div className="flex gap-2 text-sm">
                  <button onClick={() => setModal({ mode: 'edit', config: cfg })} className="text-primary-600 hover:underline">编辑</button>
                  {!cfg.isDefault && (
                    <button onClick={() => onSetDefault(cfg)} className="text-primary-600 hover:underline">设为默认</button>
                  )}
                  <button onClick={() => onDelete(cfg.id)} className="text-red-500 hover:underline">删除</button>
                </div>
              </div>
              <div className="flex flex-wrap gap-1">
                {cfg.rules.map((r, idx) => (
                  <span key={idx} className="text-xs bg-gray-100 text-gray-700 rounded-full px-2 py-0.5">
                    {r.mealType ? MEAL_TYPE_LABELS[r.mealType] : '未指定'}: {DISH_TYPE_LABELS[r.type]}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
      {modal && (
        <ConfigFormModal
          initial={modal.mode === 'edit' ? modal.config : null}
          onClose={() => setModal(null)}
          onSaved={load}
        />
      )}
    </div>
  );
}
```

- [ ] **Step 4: 重启 web 容器 + 浏览器验证**

```bash
cd D:\项目管理\vibecoding\MyMenu
docker exec mymenu-web rm -rf /app/node_modules/.vite
docker compose -f docker-compose.dev.yml restart web
```

浏览器 http://localhost:5173/menu-configs → 应看到"中饭 2 菜 + 晚饭 2 菜"配置 + 编辑按钮

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/pages/MenuConfigsPage.tsx apps/web/src/lib/menu-configs.api.ts packages/shared-types/src/menu-config.ts
git commit -m "feat(web): MenuConfigsPage 加弹窗编辑 + 餐别下拉"
```

---

## Task 11: 前端 - GenerateMenuPage 加 endDate

**Files:**
- Modify: `apps/web/src/pages/GenerateMenuPage.tsx`

- [ ] **Step 1: 改 GenerateMenuPage.tsx**

打开 `apps/web/src/pages/GenerateMenuPage.tsx`，**整个文件**替换为：

```tsx
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { MenuConfig } from '@mymenu/shared-types';
import { DISH_TYPE_LABELS, MEAL_TYPE_LABELS } from '@mymenu/shared-types';
import { menuConfigsApi } from '../lib/menu-configs.api';
import { menusApi } from '../lib/menus.api';

function today(): string {
  const d = new Date();
  return d.toISOString().slice(0, 10);
}

function ruleSummary(cfg: MenuConfig): string {
  return cfg.rules
    .map(r => `${r.mealType ? MEAL_TYPE_LABELS[r.mealType] : '未指定'}: ${DISH_TYPE_LABELS[r.type]}`)
    .join('、');
}

function daysBetween(a: string, b: string): number {
  const da = new Date(`${a}T00:00:00Z`).getTime();
  const db = new Date(`${b}T00:00:00Z`).getTime();
  return Math.floor((db - da) / (24 * 60 * 60 * 1000)) + 1;
}

export default function GenerateMenuPage() {
  const navigate = useNavigate();
  const [configs, setConfigs] = useState<MenuConfig[]>([]);
  const [configId, setConfigId] = useState<string>('');
  const [startDate, setStartDate] = useState<string>(today());
  const [endDate, setEndDate] = useState<string>(today());
  const [name, setName] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    menuConfigsApi.list()
      .then(cs => {
        setConfigs(cs);
        const def = cs.find(c => c.isDefault) ?? cs[0];
        if (def) setConfigId(def.id);
      })
      .catch(e => setError(e.message));
  }, []);

  const dayCount = useMemo(() => Math.max(1, daysBetween(startDate, endDate)), [startDate, endDate]);
  const selectedConfig = configs.find(c => c.id === configId);
  const totalItems = (selectedConfig?.rules.length ?? 0) * dayCount;

  async function onSubmit() {
    if (!configId) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await menusApi.generate({
        configId,
        startDate,
        endDate: dayCount > 1 ? endDate : undefined,
        name: name || undefined,
      });
      navigate(`/menus/${res.menu.id}`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-primary-50 p-4 md:p-8">
      <div className="max-w-2xl mx-auto">
        <h1 className="text-2xl font-bold text-primary-800 mb-4">生成菜单</h1>
        <div className="bg-white rounded-lg shadow-sm p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">选择配置 *</label>
            <select
              value={configId}
              onChange={e => setConfigId(e.target.value)}
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
            >
              {configs.map(c => (
                <option key={c.id} value={c.id}>
                  {c.name} {c.isDefault ? '★' : ''} ({c.rules.length} 顿)
                </option>
              ))}
            </select>
            {selectedConfig && <p className="text-xs text-gray-500 mt-1">{ruleSummary(selectedConfig)}</p>}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">开始日期 *</label>
              <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">结束日期</label>
              <input type="date" value={endDate} min={startDate} onChange={e => setEndDate(e.target.value)} className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm" />
            </div>
          </div>
          <p className="text-xs text-gray-500">将生成 {dayCount} 天 × {selectedConfig?.rules.length ?? 0} 顿 = <span className="font-semibold">{totalItems} 道菜</span></p>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">菜单名称（可选）</label>
            <input type="text" value={name} onChange={e => setName(e.target.value)} maxLength={50} className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm" />
          </div>

          {error && <div className="text-red-600 text-sm">{error}</div>}
          <button onClick={onSubmit} disabled={submitting || !configId} className="w-full bg-primary-600 text-white py-2 rounded-md hover:bg-primary-700 disabled:opacity-50">
            {submitting ? '生成中...' : '生成菜单'}
          </button>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: 重启 web 容器**

```bash
cd D:\项目管理\vibecoding\MyMenu
docker exec mymenu-web rm -rf /app/node_modules/.vite
docker compose -f docker-compose.dev.yml restart web
```

- [ ] **Step 3: 浏览器验证**

浏览器 http://localhost:5173/menus/new → 应看到开始/结束日期两个字段 + "N 天 × M 顿 = X 道菜" 提示

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/pages/GenerateMenuPage.tsx
git commit -m "feat(web): GenerateMenuPage 加 endDate 日期范围"
```

---

## Task 12: 前端 - MenuDetailPage 按 (date, mealType) 二维分组 + 重新生成按钮

**Files:**
- Modify: `apps/web/src/pages/MenuDetailPage.tsx`
- Modify: `apps/web/src/lib/menus.api.ts`

- [ ] **Step 1: 改 menus.api.ts - 加 regenerateItem**

打开 `apps/web/src/lib/menus.api.ts`，加 regenerateItem：

```ts
import type { Menu, ShoppingList, GenerateMenuInput } from '@mymenu/shared-types';
import { api } from './api';

export const menusApi = {
  list: () => api.get<Menu[]>('/menus'),
  get: (id: string) => api.get<Menu>(`/menus/${id}`),
  shoppingList: (id: string) => api.get<ShoppingList>(`/menus/${id}/shopping-list`),
  generate: (input: GenerateMenuInput) => api.post<{ menu: Menu; warnings: string[] }>('/menus/generate', input),
  remove: (id: string) => api.delete<void>(`/menus/${id}`),
  regenerateItem: (menuId: string, itemId: string) => api.patch<{ id: string; recipeId: string; recipe: { name: string; dishType: string; difficulty: string; durationMin: number } }>(`/menus/${menuId}/items/${itemId}`),
};
```

- [ ] **Step 2: 改 MenuDetailPage.tsx - 二维分组 + 重新生成**

打开 `apps/web/src/pages/MenuDetailPage.tsx`，**整个文件**替换为：

```tsx
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import type { Menu, ShoppingList, DishType, MealType } from '@mymenu/shared-types';
import { DISH_TYPE_LABELS, DIFFICULTY_LABELS, MEAL_TYPE_LABELS, MEAL_TYPE_ORDER } from '@mymenu/shared-types';
import { menusApi } from '../lib/menus.api';

function fmtDate(s: string): string { return s.slice(0, 10); }

function mealLabel(m: MealType | null | undefined): string {
  return m ? MEAL_TYPE_LABELS[m] : '未指定';
}

interface MenuItem {
  id: string;
  date: string;
  mealType: MealType | null;
  dishType: DishType;
  position: number;
  recipe: { id: string; name: string; dishType: DishType; difficulty: string; durationMin: number };
}

export default function MenuDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [menu, setMenu] = useState<Menu | null>(null);
  const [shoppingList, setShoppingList] = useState<ShoppingList | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [regenerating, setRegenerating] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    Promise.all([menusApi.get(id), menusApi.shoppingList(id)])
      .then(([m, sl]) => { setMenu(m); setShoppingList(sl); })
      .catch(e => setError(e.message || '加载失败'))
      .finally(() => setLoading(false));
  }, [id]);

  async function onDelete() {
    if (!menu || !id) return;
    if (!confirm(`确定要删除"${menu.name}"吗？`)) return;
    setDeleting(true);
    try {
      await menusApi.remove(id);
      navigate('/menus');
    } catch (e) {
      setError((e as Error).message || '删除失败');
      setDeleting(false);
    }
  }

  async function onRegenerate(itemId: string) {
    if (!id) return;
    setRegenerating(itemId);
    try {
      const updated = await menusApi.regenerateItem(id, itemId);
      setMenu(m => m ? {
        ...m,
        items: m.items.map(it => it.id === itemId ? { ...it, recipeId: updated.recipeId, recipe: { ...it.recipe, ...updated.recipe } } : it),
      } : m);
      // 刷新 shopping list
      const sl = await menusApi.shoppingList(id);
      setShoppingList(sl);
    } catch (e) {
      setError((e as Error).message || '重新生成失败');
    } finally {
      setRegenerating(null);
    }
  }

  const grouped = useMemo(() => {
    if (!menu) return [];
    const byDate = new Map<string, MenuItem[]>();
    for (const it of menu.items as MenuItem[]) {
      const date = fmtDate(it.date);
      if (!byDate.has(date)) byDate.set(date, []);
      byDate.get(date)!.push(it);
    }
    return Array.from(byDate.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, items]) => ({
        date,
        byMeal: items.sort((a, b) => {
          const oa = a.mealType ? MEAL_TYPE_ORDER[a.mealType] : 99;
          const ob = b.mealType ? MEAL_TYPE_ORDER[b.mealType] : 99;
          if (oa !== ob) return oa - ob;
          return a.position - b.position;
        }),
      }));
  }, [menu]);

  if (loading) return <div className="min-h-screen flex items-center justify-center text-gray-500">加载中...</div>;
  if (error) return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="bg-red-50 text-red-600 rounded-md p-4 text-sm">{error}</div>
    </div>
  );
  if (!menu) return null;

  return (
    <div className="min-h-screen bg-primary-50 p-4 md:p-8">
      <div className="max-w-3xl mx-auto">
        <div className="flex items-center justify-between mb-4">
          <Link to="/menus" className="text-sm text-primary-600 hover:underline">← 返回菜单列表</Link>
          <button onClick={onDelete} disabled={deleting} className="text-sm bg-white border border-red-200 text-red-600 px-3 py-1.5 rounded-md hover:bg-red-50 disabled:opacity-50">
            {deleting ? '删除中...' : '删除菜单'}
          </button>
        </div>

        <div className="bg-white rounded-lg shadow-sm p-6 mb-4">
          <h1 className="text-2xl font-bold text-primary-800 mb-2">{menu.name}</h1>
          <p className="text-sm text-gray-600">
            {fmtDate(menu.startDate)}{fmtDate(menu.startDate) !== fmtDate(menu.endDate) && ` ~ ${fmtDate(menu.endDate)}`} · {menu.items.length} 道菜
          </p>
        </div>

        <div className="bg-white rounded-lg shadow-sm p-6 mb-4">
          <h2 className="text-lg font-semibold text-primary-800 mb-3">菜单</h2>
          <div className="space-y-4">
            {grouped.map(day => (
              <div key={day.date} className="border-l-2 border-primary-300 pl-3">
                <p className="text-sm font-medium text-primary-700 mb-2">{day.date}</p>
                <div className="space-y-3">
                  {day.byMeal.map(item => (
                    <div key={item.id}>
                      <p className="text-xs text-gray-500 mb-1">{mealLabel(item.mealType)}</p>
                      <div className="flex items-center justify-between">
                        <Link to={`/recipes/${item.recipe.id}`} className="text-primary-700 hover:underline font-medium">
                          {item.recipe.name}
                        </Link>
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-gray-500">
                            {DISH_TYPE_LABELS[item.dishType]} · {DIFFICULTY_LABELS[item.recipe.difficulty as keyof typeof DIFFICULTY_LABELS]} · {item.recipe.durationMin} 分钟
                          </span>
                          <button
                            onClick={() => onRegenerate(item.id)}
                            disabled={regenerating === item.id}
                            className="text-xs text-primary-600 hover:underline disabled:opacity-50"
                            title="换一道菜"
                          >{regenerating === item.id ? '换菜中...' : '🔄'}</button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {shoppingList && (
          <div className="bg-white rounded-lg shadow-sm p-6">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-semibold text-primary-800">采购清单</h2>
              <span className="text-xs text-gray-500">{shoppingList.summary.totalItems} 项</span>
            </div>
            {shoppingList.summary.filteredPantryItems > 0 && (
              <p className="text-xs text-gray-500 mb-2">已过滤 {shoppingList.summary.filteredPantryItems} 项基础调料</p>
            )}
            {shoppingList.items.length === 0 ? (
              <p className="text-sm text-gray-500">没有需要采购的食材</p>
            ) : (
              <ul className="divide-y divide-gray-100">
                {shoppingList.items.map(item => (
                  <li key={item.ingredientId} className="py-2 flex items-start justify-between gap-3">
                    <div>
                      <span className="font-medium">{item.name}</span>
                      <span className="text-xs text-gray-500 ml-2">· {item.category}</span>
                      <p className="text-xs text-gray-500 mt-0.5">用于: {item.fromRecipes.join('、')}</p>
                    </div>
                    <span className="text-sm font-semibold text-primary-700 whitespace-nowrap">{item.totalQuantity} {item.unit}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 3: 重启 web 容器**

```bash
cd D:\项目管理\vibecoding\MyMenu
docker exec mymenu-web rm -rf /app/node_modules/.vite
docker compose -f docker-compose.dev.yml restart web
```

- [ ] **Step 4: 浏览器验证**

浏览器 http://localhost:5173/menus → 打开任一菜单 → 应看到按 (日期, 餐别) 分组的布局 + 每道菜后有 🔄 按钮

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/pages/MenuDetailPage.tsx apps/web/src/lib/menus.api.ts
git commit -m "feat(web): MenuDetailPage 按 (date, mealType) 二维分组 + 重新生成按钮"
```

---

## Task 13: 端到端验证

**Files:** 无（仅验证）

- [ ] **Step 1: 浏览器走通完整流程**

1. 登录 http://localhost:5173 (账号 demo / changeme123)
2. 进入"菜单配置"页：应看到"中饭 2 菜 + 晚饭 2 菜"配置
3. 点"编辑"：应弹出 modal，能修改名称/规则/餐别，保存后回到列表
4. 点"新建配置"：应弹出空 modal
5. 进入"生成菜单"页：应看到开始/结束日期字段
6. 选"中饭 2 菜 + 晚饭 2 菜"配置 + 设 startDate=今天, endDate=今天+1 (2 天)
7. 点"生成菜单"：应跳转到新菜单详情页
8. 详情页应显示 2 天 × 4 顿 = 8 道菜，按 (日期, 餐别) 分组
9. 采购清单应汇总 8 道菜的所有食材
10. 点任一道菜的 🔄 按钮：应换一道菜，购物清单随之更新

- [ ] **Step 2: 跑所有单测 + e2e 确认无破坏**

```bash
cd D:\项目管理\vibecoding\MyMenu
docker compose -f docker-compose.dev.yml exec api sh -c "cd /app/apps/api && pnpm test"
```

Expected: 全部 PASS

- [ ] **Step 3: 最终 commit（如有 TODO 注释）**

```bash
git status
```

如果有未提交改动，commit。

---

## 验收标准

- [ ] Prisma migration 成功，mealType 字段存在
- [ ] PATCH /api/menu-configs/:id 可用
- [ ] POST /api/menus/generate 接受 endDate
- [ ] PATCH /api/menus/:menuId/items/:itemId 可用
- [ ] 前端 4 个页面（Configs/Generate/Detail/Form）全部工作
- [ ] 全局去重生效
- [ ] 重新生成单道菜生效
- [ ] 端到端流程通过
