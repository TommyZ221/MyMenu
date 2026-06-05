# 采购清单品类排序

## 概述

首页和菜单详情页的采购清单按品类分组展示，当前按字母排序。改为按"主要食材优先——肉禽 → 水产 → 蔬菜 → 豆制品 → 最终展示调料"的固定顺序排列。

## 当前行为

- `ShoppingList.tsx:18` 使用 `a.category.localeCompare(b.category)` 排序
- `MenuDetailPage.tsx` 使用 `Object.entries(byCategory)`，顺序取决于 API 返回顺序
- 两处展示顺序不一致

## 设计决定

### 共享排序定义

在 `packages/shared-types/src/ingredient.ts` 新增 `CATEGORY_ORDER` 常量：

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

与现有 `INGREDIENT_CATEGORIES` 数组同源，任何品类新增/删除时两处同步更新。

### 修改点

| 文件 | 修改内容 |
|------|----------|
| `shared-types/src/ingredient.ts` | 新增 `CATEGORY_ORDER` 导出 |
| `components/ShoppingList.tsx` | 替换 `localeCompare` 为 `CATEGORY_ORDER` 排序, `grouped` 模式分类也按此顺序 |
| `pages/MenuDetailPage.tsx` | `Object.entries(byCategory)` 的数组按 `CATEGORY_ORDER` 排序 |

### 未涉及

- API 层不变
- 数据流不变
- UI 样式不变
- 新建/编辑食材的品类选择顺序不变（保持原样）

## 用户体验边界

- 未登录用户不受影响
- 无品类的食材（空字符串）排在最后
- 新增品类时需要在 `CATEGORY_ORDER` 中添加对应项，否则默认排最后
