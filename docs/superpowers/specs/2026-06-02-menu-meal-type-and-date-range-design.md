# 菜单配置重构 V2：餐别 (mealType) + 日期范围 (endDate)

**日期**：2026-06-02
**作者**：AI (brainstorming 后)
**状态**：已批准，待实施

## 背景

V1 重构将模型从「1 rule = 1 天 1 道菜」改为「1 menuConfig = 1 天多道菜」。但用户的真实场景是：

1. **一顿 = 一餐**：一顿饭有多道菜（不是一天多道菜）
2. **一天有多顿**：早、中、晚三餐，每顿菜数不同
3. **配置可以跨天**：一份"中饭 3 菜 + 晚饭 2 菜"的配置可以应用于 1 天或 N 天
4. **可以编辑配置**：不需要"删了重建"

V1 模型的限制：
- 配置里没法区分"中饭 3 道菜"和"晚饭 2 道菜"
- 没法生成多天的菜单
- 没法编辑现有配置
- 同一天内可能 1 道菜只出现 1 次（如果算法认为它是"另一道菜"），缺乏多样性

## 目标

让 menuConfig 支持：
- 每个 rule 可选标记 mealType (BREAKFAST/LUNCH/DINNER)
- 一天复制配置 N 次 = N 天
- 编辑现有 menuConfig
- 单独重新生成某道菜

## 非目标 (YAGNI)

- ❌ 自动学习用户喜好 / 智能推荐
- ❌ 一周循环（v1 不重复，v2 跨天不重复已经够用）
- ❌ 多人共享菜单
- ❌ 移动端专属 UI（用响应式布局）

## 数据模型

### Prisma schema 改动

```prisma
enum MealType {
  BREAKFAST
  LUNCH
  DINNER
}

model MenuItem {
  id        String   @id @default(cuid())
  menuId    String
  date      DateTime
  mealType  MealType?  // 新增，可空（兼容历史数据）
  dishType  DishType
  position  Int
  recipeId  String
  // ... 现有字段
  
  @@index([menuId, date])
}
```

**迁移策略**：
- `prisma migrate dev --name add_meal_type`
- 现有 MenuItem.mealType = NULL（历史数据无餐别信息）
- MenuConfig.rules JSON 字段不变（旧 rule 无 mealType 字段，反序列化为 undefined）

### TypeScript 类型

**`packages/shared-types/src/menu.ts`**：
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

export interface MenuItem {
  id: ID;
  date: ISODateString;
  mealType: MealType | null;
  dishType: DishType;
  position: number;
  recipe: Recipe;
  // ... 其余字段
}
```

**`packages/shared-types/src/menu-config.ts`**：
```ts
export interface ConfigRule {
  type: DishType;
  mealType?: MealType;        // 新增
  difficultyMax?: Difficulty;
  durationMax?: number;
}
```

**`packages/shared-types/src/menu.ts` (GenerateMenuDto)**：
```ts
export interface GenerateMenuInput {
  configId: ID;
  startDate: string;          // YYYY-MM-DD
  endDate?: string;           // YYYY-MM-DD, 默认 = startDate
  name?: string;
}
```

## API 改动

### 1. PATCH /api/menu-configs/:id（编辑配置）

请求：
```json
{
  "name"?: "中饭3菜晚饭2菜",
  "rules"?: [{ "type": "MEAT", "mealType": "LUNCH" }, ...],
  "isDefault"?: true
}
```

响应：`200 OK` + 更新后的 MenuConfig

### 2. POST /api/menus/generate（生成菜单，DTO 改）

请求：
```json
{
  "configId": "...",
  "startDate": "2026-06-02",
  "endDate": "2026-06-03",   // 新增，可选
  "name": "..."               // 可选
}
```

- `endDate` 默认等于 `startDate`
- `endDate >= startDate`，否则 400
- 最大跨度 14 天（防止误用 100 天菜单）

响应：`201 Created` + `{ menu, warnings }`（与 v1 一致）

### 3. PATCH /api/menus/:menuId/items/:itemId（重新生成单道菜）

请求：空 body（或可选 `{ dishType?: DishType }` 限定新菜的 dishType）

响应：`200 OK` + 新 MenuItem
- 不参考去重策略，直接选 1 个匹配 dishType 的菜
- 优先选 lastUsedDaysAgo 最久远的菜

### 4. GET /api/menus/:id（菜单详情）

- items 列表加 `mealType` 字段
- 排序：date ASC, mealType (BREAKFAST→LUNCH→DINNER) ASC, position ASC

### 5. GET /api/menus/:id/shopping-list

- 不变（已实现汇总所有 items）
- 响应里加 `mealCount` 字段（"4 顿饭"）和 `dayCount` 字段（"2 天"）

## 算法改动

### menu-generator.ts 签名

```ts
export interface GeneratorInput {
  recipes: GeneratorRecipe[];
  rules: GeneratorRule[];          // 含 mealType
  startDate: string;               // YYYY-MM-DD
  endDate?: string;                // YYYY-MM-DD, 默认 = startDate
  random?: () => number;
  excludeRecipeIds?: Set<string>;  // 重新生成某道菜时使用
}

export interface GeneratorRule {
  type: DishType;
  mealType?: MealType;
  difficultyMax?: Difficulty;
  durationMax?: number;
}

export interface GeneratorDay {
  date: string;                    // YYYY-MM-DD
  items: GeneratorItem[];
}

export interface GeneratorItem {
  dishType: DishType;
  mealType: MealType | null;
  position: number;
  recipeId: string;
}
```

### 算法逻辑

1. 计算日期范围：`days = (endDate - startDate + 1)` 天
2. 总顿数 = `days × rules.length`
3. **全局去重集合**：`usedRecipeIds = new Set<string>()`
4. 循环每天 × 每 rule：
   - 计算当天日期 = `startDate + dayIdx`
   - 候选菜 = 匹配 rule 的菜，过滤掉 `usedRecipeIds`
   - 如果候选菜为空 → 警告 + 允许重复（候选 = 全部匹配菜）
   - 用 weight 算法选 1 道菜（保持 v1 的 lastUsedDaysAgo 加权）
   - 把选中的 recipeId 加入 `usedRecipeIds`
   - 生成 `{ date, mealType, dishType, position, recipeId }`
5. 返回 `days[]`（按天分组）

### 重新生成单道菜

- 入参：`excludeRecipeIds = new Set()`（空）
- 跳过全局去重，只对**这道菜**选 1 个匹配 dishType 的菜
- 不修改其他 items

## 前端改动

### MenuConfigsPage

- 每个 rule 行加**餐别下拉**（BREAKFAST/LUNCH/DINNER/不填）
- 加"编辑"按钮 → 弹窗（复用现有表单）
- 弹窗用 React state 控制（不用 portal 库，原生 modal 即可）

### GenerateMenuPage

- 加 `endDate` 字段（type="date"，默认 = startDate）
- 选配置后显示"将生成 N 天 × M 顿 = X 道菜"
- 文案：`"X 道菜分 N 天"` 代替 `"X 道菜"`

### MenuDetailPage

- 按 (date, mealType) 二维分组
- 排序：date ASC, mealType (BREAKFAST→LUNCH→DINNER) ASC
- 每个 item 加 "🔄 重新生成" 按钮
- 重新生成后刷新该 item

### RecipeCard

- 不变（它只显示菜名+分类，不显示 mealType）

## 数据迁移

- `npx prisma migrate dev --name add_meal_type` 自动生成迁移
- 现有 MenuItem 全部 mealType = NULL（保持 v1 数据不变）
- seed 改：把 demo 配置的 4 个 rule 拆成 "中饭 2 菜 + 晚饭 2 菜"，测试新模型
  - 中饭：1 荤 + 1 素
  - 晚饭：1 小荤 + 1 汤

## 任务清单（13 任务）

1. **Prisma schema** 加 MealType enum + MenuItem.mealType 字段 + migration
2. **shared-types** 加 MealType 类型 + Rule.mealType + MenuItem.mealType + GenerateMenuInput.endDate
3. **后端 menu-configs** controller/service 加 PATCH（编辑）+ DTO
4. **后端 menus** DTO 加 endDate + 验证（endDate >= startDate, 最大 14 天）
5. **menu-generator.ts** 重构：支持 endDate + 全局去重 + mealType + excludeRecipeIds
6. **菜单生成 e2e** 改：startDate→endDate, 全局去重断言
7. **menu-generator 单测** 改：endDate, 全局去重, mealType, excludeRecipeIds
8. **后端 menus** 加 PATCH /api/menus/:menuId/items/:itemId（重新生成单道菜）
9. **seed** 改：把 demo 配置的 4 个 rule 拆成"中饭 2 + 晚饭 2"
10. **前端 MenuConfigsPage**：弹窗编辑 + mealType 下拉
11. **前端 GenerateMenuPage**：加 endDate
12. **前端 MenuDetailPage**：按 (date, mealType) 二维分组 + 重新生成按钮
13. **端到端验证**：手动走通完整流程

## 风险与权衡

- **数据迁移**：现有 4 个 MenuItem 的 mealType 都是 NULL，UI 上显示为"未分类"或归到"中饭"。**决定**：UI 上不显示 "NULL" 标签，按 (date, mealType) 分组时 mealType=null 的 items 归到"中饭"分组（兼容）
- **去重策略的边界**：如果用户配置 rules = 6 道菜（早+中+晚），生成 5 天菜单 = 30 顿。如果菜谱库只有 20 道菜，会重复 10 道。
- **重新生成按钮**不更新 lastUsedMap，所以下次"批量生成"会看到刚换的菜当作"刚用过"。

## 验收标准

- [ ] Prisma migration 成功，现有数据不丢失
- [ ] PATCH /api/menu-configs/:id 可用，UI 上编辑后保存
- [ ] POST /api/menus/generate 接受 endDate，1 天/2 天都能生成
- [ ] 同一天/跨天/全局尽量不重复（除非菜不够）
- [ ] PATCH /api/menus/:menuId/items/:itemId 重新生成单道菜
- [ ] 前端 4 个页面（Configs/Generate/Detail/Recipe）全部工作
- [ ] 端到端：登录 → 编辑配置（加中饭/晚饭）→ 生成 2 天菜单 → 查看详情（按 2 天 4 顿分组）→ 重新生成某道菜 → 看采购清单汇总

## 后续

- V3 可以做：自动学习 lastUsed 反馈、用户评分、一周循环
- 暂不实现
