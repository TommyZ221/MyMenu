# 采购清单品类排序 实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 让首页和菜单详情页的采购清单按"肉禽→水产→蔬菜→豆制品→调料→其他"固定顺序展示

**Architecture:** 在 shared-types 中定义品类排序映射，ShoppingList 组件和 MenuDetailPage 统一引用

**Tech Stack:** TypeScript, React

---

### Task 1: 新增 CATEGORY_ORDER 常量

**Files:**
- Modify: `packages/shared-types/src/ingredient.ts`

- [ ] **Step 1: 添加 CATEGORY_ORDER**

在 `ingredient.ts` 中新增导出常量：

```typescript
export const CATEGORY_ORDER: Record<IngredientCategory, number> = {
  '肉禽': 1,
  '水产': 2,
  '蔬菜': 3,
  '豆制品': 4,
  '调料': 5,
  '其他': 6,
};
```

- [ ] **Step 2: 验证编译通过**

Run: `cd packages/shared-types && npx tsc --noEmit`
Expected: 无错误

- [ ] **Step 3: Commit**

```bash
git add packages/shared-types/src/ingredient.ts
git commit -m "feat: add CATEGORY_ORDER constant for ingredient category sorting"
```

### Task 2: 修改 ShoppingList 组件排序

**Files:**
- Modify: `apps/web/src/components/ShoppingList.tsx`

- [ ] **Step 1: 替换排序逻辑**

导入 `CATEGORY_ORDER`，将 `localeCompare` 替换为基于排序值的比较：

```typescript
import { CATEGORY_ORDER } from '@mymenu/shared-types';
```

将第 18 行：
```typescript
const sorted = [...items].sort((a, b) => a.category.localeCompare(b.category));
```

替换为：
```typescript
const sorted = [...items].sort((a, b) => {
  const oa = CATEGORY_ORDER[a.category as keyof typeof CATEGORY_ORDER] ?? 99;
  const ob = CATEGORY_ORDER[b.category as keyof typeof CATEGORY_ORDER] ?? 99;
  return oa - ob;
});
```

- [ ] **Step 2: 验证编译**

Run: `cd apps/web && npx tsc --noEmit`
Expected: 无错误

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/components/ShoppingList.tsx
git commit -m "feat: use CATEGORY_ORDER for shopping list sorting"
```

### Task 3: 修改 MenuDetailPage 品类分组排序

**Files:**
- Modify: `apps/web/src/pages/MenuDetailPage.tsx`

- [ ] **Step 1: 按 CATEGORY_ORDER 排序分类组**

导入 `CATEGORY_ORDER`：

```typescript
import { CATEGORY_ORDER, DISH_TYPE_LABELS, MEAL_TYPE_ORDER } from '@mymenu/shared-types';
```

找到第 166-188 行的采购清单渲染区，将 `Object.entries(byCategory)` 的结果按 `CATEGORY_ORDER` 排序：

```typescript
{Object.entries(byCategory)
  .sort(([a], [b]) => {
    const oa = CATEGORY_ORDER[a as keyof typeof CATEGORY_ORDER] ?? 99;
    const ob = CATEGORY_ORDER[b as keyof typeof CATEGORY_ORDER] ?? 99;
    return oa - ob;
  })
  .map(([cat, catItems]) => ( ... ))}
```

- [ ] **Step 2: 验证编译**

Run: `cd apps/web && npx tsc --noEmit`
Expected: 无错误

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/pages/MenuDetailPage.tsx
git commit -m "feat: sort shopping list categories by CATEGORY_ORDER on detail page"
```
