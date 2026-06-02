# 菜单配置模型重构：一顿 = 一道菜（不是一天 = 一道菜）

**日期**：2026-06-02
**状态**：已批准
**影响范围**：菜单生成算法、前端菜单配置 UI、前端菜单详情、种子数据

---

## 1. 背景与问题

### 1.1 用户反馈

> "我一天就吃一道菜，第一天吃荤菜，第二天吃小荤，第三天吃素材，完全混淆了。配置应该以一顿为基础，一顿里面可以有多道菜。"

### 1.2 当前实现

`menu-generator.ts` 把每个 `ConfigRule` 解释为"某天的一道菜"：

```typescript
input.rules.forEach((rule, dayIdx) => {
  const date = dateToString(new Date(Date.UTC(2000, 0, dayIdx + 1))); // ← 每天 1 道
  ...
});
```

所以：
- 配置 "1 荤 + 1 小荤 + 1 素" = 3 个 rule = **3 天每天 1 道菜**
- 用户期望：3 个 rule = **1 顿 3 道菜**（或 1 天 3 餐各 1 道）

### 1.3 核心问题

当前数据模型把"餐/天"和"菜"两个维度混在 `ConfigRule` 一个概念里，导致：
- 配置"4 道菜" = 跨 4 天
- 4 道菜其实是一桌的菜，应该 1 天吃完

---

## 2. 新设计

### 2.1 新模型

```
MenuConfig = 1 天的菜谱定义
  rules = [
    { type: 荤 },
    { type: 小荤 },
    { type: 素 },
    { type: 汤 },
  ]
  → 生成 1 天的菜单（含 4 道菜）
```

**语义**：
- `MenuConfig.rules[i]` = **这一天要吃的一道菜**（按 DishType 约束）
- 1 个 menuConfig = 1 天的多道菜
- 1 个 menuConfig 不再有"几天"概念
- 1 个 Menu = 1 天的菜单（startDate === endDate）

### 2.2 数据保留

**Schema 不变**：
- `MenuConfig.rules` 仍是 `ConfigRule[]` JSON 字段
- `ConfigRule = { type: DishType, difficultyMax?, durationMax? }`
- `Menu.startDate` / `Menu.endDate` 仍是 `DateTime`，但**改为同一天**
- `MenuItem` 的 `date` 字段保留，**但所有 items 用同一日期**

### 2.3 算法改动

`menu-generator.ts` 的核心改动只有一处：

```typescript
// 旧：按 rule 索引生成不同日期
input.rules.forEach((rule, dayIdx) => {
  const date = dateToString(new Date(Date.UTC(2000, 0, dayIdx + 1)));
  ...
});

// 新：所有 rule 共享同一日期（由调用方传入）
export function generateMenu(input: {
  rules: GeneratorRule[];
  recipes: GeneratorRecipe[];
  startDate: string;  // ← 新增：菜单起始日期
  random?: () => number;
}): GeneratorOutput {
  // ... 所有 rule 共享 input.startDate
}
```

`menus.service.ts` 调用时：

```typescript
const startDateStr = menu.startDate.toISOString().slice(0, 10);
const result = generateMenu({
  rules: config.rules,
  recipes: ...,
  startDate: startDateStr,
});
// result.days 始终只有 1 项
```

### 2.4 菜单项改动

**MenuItem 模型**：保持不变，但 `date` 字段统一为 `menu.startDate`。

**菜单日期范围显示**：
- 旧：`2026-06-02 ~ 2026-06-04`
- 新：`2026-06-02`（一天，不显示范围）

---

## 3. UI 改动

### 3.1 MenuConfigsPage（菜单配置管理）

**配置列表卡片**：显示 "4 道菜" 而不是 "4 天"（按 `rules.length` 算）

**创建/编辑配置表单**：
- 标题从 "添加第 N 天" 改为 "添加一道菜"
- 默认 4 条 rule：1 荤 + 1 小荤 + 1 素 + 1 汤（可删可加）
- 删除按钮文案从"删除第 N 天"改为"删除第 N 道菜"

### 3.2 GenerateMenuPage（生成菜单）

**表单字段**：
- 保留：选择配置、开始日期、菜单名称（可选）
- 移除：菜单"几天"概念（不需要输入）
- 提示文案更新：现在生成 1 天的菜单

### 3.3 MenuDetailPage（菜单详情）

**展示结构**：
```
┌─────────────────────────────┐
│ 2026-06-02  ·  4 道菜       │
│                             │
│ 每日菜单                    │
│ ┌─ 荤    - 红烧肉           │
│ ├─ 小荤  - 西红柿炒鸡蛋      │
│ ├─ 素    - 清炒白菜          │
│ └─ 汤    - 紫菜蛋花汤         │
│                             │
│ 采购清单 (10 项)            │
│ ...                         │
└─────────────────────────────┘
```

- 去掉"按日期分组"逻辑（只有 1 天）
- 菜品按 DishType 排序：荤 → 小荤 → 素 → 汤 → 凉菜

### 3.4 采购清单

**不变**：算法逻辑保持（合并食材 + pantry 过滤 + 分类排序）

**只改展示**：`dateRange` 字段从 `"2026-06-02 ~ 2026-06-04"` 改为 `"2026-06-02"`

---

## 4. 数据迁移

### 4.1 策略：清空 MenuConfig + Menu 表

```sql
TRUNCATE TABLE "MenuItem" CASCADE;
TRUNCATE TABLE "Menu" CASCADE;
TRUNCATE TABLE "MenuConfig" CASCADE;
```

### 4.2 新的 seed 数据

`prisma/seed.ts` 修改：
- 旧的 `seed-config-3`（3 菜一荤一小荤一素，3 天）→ 删除
- 新增 `seed-config-1day`（4 道菜 1 天）：1 荤 + 1 小荤 + 1 素 + 1 汤

```typescript
{
  id: 'seed-config-default',
  userId: demoUser.id,
  name: '一日四菜',
  isDefault: true,
  rules: [
    { type: 'MEAT' },
    { type: 'SMALL_MEAT' },
    { type: 'VEG' },
    { type: 'SOUP' },
  ],
}
```

### 4.3 用户视角

- 旧菜单数据全部清空（用户已同意）
- seed 后默认有 1 个 4 道菜配置 + 38 食材 + 9 菜 + 1 调料
- 用户首次进应用：先看到"一日四菜"配置 → 点生成 → 得到 1 天 4 道菜的菜单

---

## 5. 测试

### 5.1 单元测试（`menu-generator.spec.ts`）

更新现有测试：
- 把"3 天"场景改为"1 顿 3 道菜"场景
- 验证所有 `GeneratedDay.date` 相同
- 验证 `result.days.length === 1`（而不是 N）
- 验证所有 `items` 的 `date` 与 `startDate` 一致

新增测试：
- `startDate` 为不同日期时，生成菜单的 `date` 字段正确
- 空 rules：返回空 + warning
- 1 个 rule：1 道菜
- 4 个 rule：4 道菜（用户场景）

### 5.2 E2E 测试（`menus.e2e-spec.ts`）

更新：
- `POST /api/menus/generate` 验证返回 `endDate === startDate`
- 验证 `items.length === rules.length`
- 验证 `shopping-list` 端点的 `dateRange` 是单日期

### 5.3 前端无 E2E（v1）

不补前端 E2E（v1.1 再加），但手动测试：
- 创建新配置（默认 4 条）
- 编辑配置（添加/删除 rule）
- 生成菜单
- 查看详情

---

## 6. 风险与缓解

| 风险 | 缓解 |
|---|---|
| 旧菜单数据丢失 | 用户已确认清空 |
| 算法改动影响其他调用方 | 只有 `menus.service.ts` 调 `generateMenu`，改动可控 |
| 前端文案改不彻底 | 全局搜索"天"字串，确认都改 |
| 菜单详情 UI 改了破坏现有 | v1 没前端 E2E，靠手动验证 |

---

## 7. 不在范围内（v1.1+）

- 早/中/晚分组（`mealType` 字段）
- 多天菜单（未来如果用户要做周菜单）
- 一餐里同一 DishType 多道菜（比如 1 顿 2 道荤菜）
- 菜品按早/中/晚排时间顺序
- 配置复制（"复制现有配置改一改"）
- 配置模板库

---

## 8. 实施步骤（概要）

1. **后端算法**：`menu-generator.ts` 加 `startDate` 参数
2. **后端服务**：`menus.service.ts` 传入 `startDate`
3. **单元测试**：更新 `menu-generator.spec.ts`
4. **后端 E2E**：更新 `menus.e2e-spec.ts`
5. **数据清理**：写 SQL 清空 MenuConfig + Menu（也包括旧的）
6. **Seed 更新**：改 `prisma/seed.ts` 加新默认配置
7. **前端文案**：`MenuConfigsPage`、`GenerateMenuPage`、`MenuDetailPage` 改文案
8. **前端排序**：`MenuDetailPage` 菜品按 DishType 排序
9. **验证**：手动走完整流程（创建配置 → 生成菜单 → 查看详情 → 查看采购清单）

---

## 9. 验收标准

✅ 1. `pnpm test`（api 单测）通过
✅ 2. `pnpm test:e2e`（api e2e）通过
✅ 3. 数据库清空后 seed 跑通
✅ 4. 创建新 menuConfig，默认 4 条 rule（1 荤 1 小荤 1 素 1 汤）
✅ 5. 点生成菜单，得到 1 天 4 道菜的菜单
✅ 6. 菜单详情页按 DishType 排序展示
✅ 7. 采购清单不包含 5 项基础调料
✅ 8. 所有前端文案不再出现"第 N 天"
