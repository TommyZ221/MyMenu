# MyMenu v2 — 用户体验改进设计

## 概述

修复 4 个用户体验问题：缺少食材管理入口、缺少首页导航、首页按钮生成菜单后不展示、基础调料页缺少食材新增引导。

## 改动清单

### 1. 侧栏导航 (SideMenu.tsx)

在现有菜单项最前面插入两项：

```
首页       → /
食材库      → /ingredients
---
菜谱库     → /recipes
菜单历史   → /menus
菜单配置   → /menu-configs
基础调料   → /pantry
---
关于
```

### 2. 新增食材库页面 (IngredientsPage.tsx)

**路由**：`/ingredients`

**布局**：
- 顶部：标题「食材库」+「+ 新建食材」按钮
- 搜索框：按名称实时搜索
- 列表：每行显示 名称 / 分类 / 单位 / 操作（编辑、删除）
- 空状态：引导用户创建

**新建/编辑弹窗**：
- 名称：1-20 字，仅允许中文/英文/数字
- 分类：下拉预置（肉禽、水产、蔬菜、豆制品、调料、其他）
- 单位：1-10 字，必填

**删除**：检查是否有菜谱引用，有则阻止并提示

### 3. 菜谱编辑时新增食材 (IngredientAutocomplete.tsx)

- 当用户输入的名称不在已有列表中时，显示 `+ 新增「xxx」` 选项
- 点击后调用 API 创建（分类默认"其他"，单位默认"g"），然后选中
- 如果名称已存在，直接选中已有项

### 4. 注册时自动创建默认数据 (auth.service.ts + default-data.ts)

新建 `apps/api/src/seed/default-data.ts`，包含：

**默认食材**（10+ 种，已存在则跳过）：
鸡蛋、番茄、排骨、青菜、葱、姜、蒜、酱油、醋、食用油、盐、糖

**默认菜谱**（4 道）：
- 番茄炒蛋：素菜 / 简单 / 10min / 食材：番茄×2、鸡蛋×3、葱×1、盐×1、食用油×1
- 鱼香肉丝：小荤 / 中等 / 20min / 食材：猪肉×200、胡萝卜×1、木耳×50、酱油×1、醋×1、糖×1、食用油×1
- 糖醋排骨：大荤 / 中等 / 30min / 食材：排骨×500、酱油×2、醋×1、糖×1、姜×1、食用油×1
- 水煮青菜：素菜 / 简单 / 10min / 食材：青菜×300、蒜×1、盐×1、食用油×1

**默认配置**（1 套）：
- 名称：`一餐三道菜`
- 规则：大荤×1 + 小荤×1 + 素菜×1
- 设为默认（isDefault: true）

**触发时机**：`auth.service.ts` 的 `register()` 方法中，注册成功后自动调用

### 5. 首页按钮修复 (HomePage.tsx)

**问题**：`POST /menus/generate` 返回的菜单项只有 `recipeId`，没有 `recipe` 对象。`TodayMenu` 访问 `item.recipe.name` 时崩溃，导致页面空白。

**修复**：生成菜单后立即调用 `GET /menus/:id`（该端点会填充完整的 `recipe` 对象），然后用完整数据渲染。

**新逻辑**：
1. 点击「帮我决定」
2. 检查用户是否有菜单配置
3. 无配置 → 调用默认数据 seed → 提示用户
4. 调用 `POST /menus/generate` 生成菜单
5. 调用 `GET /menus/:id` 获取完整数据（含 recipe）
6. 展示 `TodayMenu` 组件

### 6. 基础调料页 (PantryPage.tsx)

在"添加新调料"区域底部加一行链接：
```
没有想要的食材？去食材库新增 →
```

## 涉及文件

| 文件 | 操作 |
|------|------|
| `apps/api/src/seed/default-data.ts` | 新建 |
| `apps/api/src/auth/auth.service.ts` | 修改 |
| `apps/web/src/components/SideMenu.tsx` | 修改 |
| `apps/web/src/pages/IngredientsPage.tsx` | 新建 |
| `apps/web/src/App.tsx` | 修改 |
| `apps/web/src/components/IngredientAutocomplete.tsx` | 修改 |
| `apps/web/src/pages/PantryPage.tsx` | 修改 |
| `apps/web/src/pages/HomePage.tsx` | 修改 |

## 不变的部分

- 食材保持全局共享（所有用户共用同一食材库）
- 已有的 API 端点不变
- 认证/路由保护机制不变
- 数据库模型不变
- Docker 配置不变
