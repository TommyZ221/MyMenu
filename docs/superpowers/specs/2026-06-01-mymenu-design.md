# MyMenu 设计文档

**日期**：2026-06-01
**作者**：MyMenu 设计团队
**状态**：已批准，待实施
**范围**：MyMenu v1.0（MVP）

---

## 1. 概述

### 1.1 背景与问题

用户每天/每周面临三大痛点：

1. **吃什么** —— 站在冰箱前毫无头绪
2. **做什么菜** —— 即便想到菜名，也不一定掌握做法
3. **买什么菜** —— 即使定好菜单，列食材清单又费时

### 1.2 目标

构建一个 **Web 应用**，让用户：

1. 维护自己的菜谱库（详细食材 + 制作步骤 + 分类属性）
2. 一键生成菜单（可配置菜品数和类型约束）
3. 自动汇总采购清单（合并同种食材、过滤基础调料）

### 1.3 范围（v1.0 MVP）

**包含**：

- 单用户使用（注册/登录）
- 个人菜谱 CRUD（创建、查看、编辑、删除、搜索、过滤）
- 食材管理（全局食材库 + 自动补全）
- 菜单配置预设（多套可保存的"菜品组合模板"）
- 菜单生成（带类型约束 + 短期去重）
- 菜单历史查看
- 采购清单自动合并（同名同单位合并 + 基础调料过滤）
- 基础调料管理

**不包含**（放到后续版本）：

- 社区菜谱库（公共菜谱贡献/搜索/复制）
- 菜谱评分、评论、收藏
- 菜谱 JSON 导入导出（v1.1）
- 移动端 PWA / 小程序
- AI 菜谱推荐
- 食材库存管理
- 多人协作
- 营养分析

### 1.4 成功标准

v1.0 视为成功当且仅当：

- 用户能完成"注册 → 创建菜谱 → 创建配置 → 生成菜单 → 查看采购清单"完整流程
- 采购清单合并逻辑正确（同名同单位合并、不同单位分行、基础调料过滤）
- 菜单生成遵守配置约束和短期去重规则
- 后端单实例能稳定服务至少 10 个并发用户（性能基准）
- 通过完整 E2E 测试套件
- 部署文档清晰，能在 Windows 本地和 Linux 虚拟机上 `docker compose up` 启动

---

## 2. 技术栈

| 类型 | 选型 | 版本 |
|------|------|------|
| 运行时 | Node.js | 20 LTS |
| 包管理 | pnpm | 9.x |
| 前端框架 | React | 18.x |
| 构建工具 | Vite | 5.x |
| 样式 | TailwindCSS | 3.x |
| 组件库 | shadcn/ui | latest |
| 路由 | React Router | 6.x |
| 状态管理 | Zustand | 4.x |
| HTTP | Axios | 1.x |
| 后端框架 | NestJS | 10.x |
| ORM | Prisma | 5.x |
| 数据库 | PostgreSQL | 15 |
| 认证 | JWT (Passport) | - |
| 校验 | class-validator + class-transformer | - |
| API 文档 | Swagger (NestJS) | - |
| 容器 | Docker + Docker Compose | - |

**选型理由**：

- **TypeScript 全栈**：前后端共享类型，减少接口对接错误
- **React + Vite + shadcn/ui**：现代、生态大、开发快
- **NestJS**：结构清晰、模块化、依赖注入、Swagger 自动生成
- **Prisma**：类型安全的 ORM，schema 即文档，迁移管理强大
- **PostgreSQL**：开源、稳定、JSON 字段支持（用于菜单配置规则）
- **Docker Compose**：跨平台，Windows 开发和 Linux 部署用同一份配置

---

## 3. 总体架构

### 3.1 部署拓扑

#### 本地开发（Windows PC）

```
┌─────────────────────── 本地开发（Windows PC）────────────────────────┐
│  ┌────────────────┐    ┌────────────────┐    ┌────────────────┐    │
│  │ 前端容器       │    │ 后端容器       │    │ 数据库容器     │    │
│  │ nginx:alpine   │◄──►│ node:20-alpine │◄──►│ postgres:15    │    │
│  │ 端口 5173      │    │ 端口 3000      │    │ 端口 5432      │    │
│  └────────────────┘    └────────────────┘    └────────────────┘    │
│         ▲                     ▲                     ▲              │
│         │   Docker 卷挂载（热更新 / 数据持久化）         │              │
│  ┌──────┴──────────────────────┴─────────────────────┴──────┐       │
│  │  ./apps/web/src  →  前端代码   (热更新)                  │       │
│  │  ./apps/api/src  →  后端代码   (nodemon 热重启)          │       │
│  │  postgres-data   →  数据库数据   (持久化卷)               │       │
│  └─────────────────────────────────────────────────────────┘        │
│  启动: docker compose -f docker-compose.dev.yml up                  │
└──────────────────────────────────────────────────────────────────────┘
```

#### 生产部署（Linux VM）

```
┌─────────────────────── 生产部署（Linux VM）──────────────────────────┐
│  ┌────────────────┐    ┌────────────────┐    ┌────────────────┐    │
│  │ 前端容器       │    │ 后端容器       │    │ 数据库容器     │    │
│  │ nginx:alpine   │◄──►│ node:20-alpine │◄──►│ postgres:15    │    │
│  │ 监听 80/443    │    │ 内部 3000      │    │ 内部 5432      │    │
│  └────────────────┘    └────────────────┘    └────────────────┘    │
│         ▲                     ▲                     ▲              │
│         └────────── Docker 网络（隔离） ──────────────┘              │
│  HTTPS: 前端 nginx 配 Certbot / Let's Encrypt                      │
│  备份: pg_dump 每日 cron → 同步到 OSS                                │
│  启动: docker compose -f docker-compose.prod.yml up -d             │
└──────────────────────────────────────────────────────────────────────┘
```

### 3.2 跨平台兼容要点

- **路径**：用 Docker volume 挂载，不写死 Windows 风格路径
- **换行符**：`.gitattributes` + `.editorconfig` 统一 LF
- **端口**：本地用 `localhost:5432`，生产用 Docker 网络内部通信
- **环境变量**：`.env` 文件管理，两套环境各一个

---

## 4. 数据模型（Prisma Schema）

```prisma
// ===== 用户 =====
model User {
  id           String   @id @default(uuid())
  email        String   @unique
  passwordHash String
  name         String
  createdAt    DateTime @default(now())

  recipes      Recipe[]
  menus        Menu[]
  menuConfigs  MenuConfig[]
  pantryItems  PantryItem[]
}

// ===== 食材库（全局共享） =====
model Ingredient {
  id          String   @id @default(uuid())
  name        String   @unique
  category    String
  defaultUnit String   @default("g")

  recipeLinks RecipeIngredient[]
  pantryItems PantryItem[]
}

// ===== 菜谱 =====
model Recipe {
  id          String     @id @default(uuid())
  userId      String
  user        User       @relation(fields: [userId], references: [id], onDelete: Cascade)

  name        String
  dishType    DishType
  cuisine     String?
  difficulty  Difficulty
  durationMin Int
  description String?
  coverImage  String?

  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  ingredients RecipeIngredient[]
  steps       Step[]
  menuItems   MenuItem[]

  @@index([userId, dishType])
  @@index([userId, name])
}

enum DishType {
  MEAT
  SMALL_MEAT
  VEG
  SOUP
  COLD
}

enum Difficulty {
  EASY
  MEDIUM
  HARD
}

// ===== 菜谱-食材关联 =====
model RecipeIngredient {
  id           String     @id @default(uuid())
  recipeId     String
  recipe       Recipe     @relation(fields: [recipeId], references: [id], onDelete: Cascade)
  ingredientId String
  ingredient   Ingredient @relation(fields: [ingredientId], references: [id])

  quantity     Float
  unit         String
  note         String?

  @@unique([recipeId, ingredientId])
}

// ===== 制作步骤 =====
model Step {
  id          String  @id @default(uuid())
  recipeId    String
  recipe      Recipe  @relation(fields: [recipeId], references: [id], onDelete: Cascade)
  order       Int
  description String  @db.Text
  imageUrl    String?

  @@unique([recipeId, order])
}

// ===== 菜单配置预设 =====
model MenuConfig {
  id        String   @id @default(uuid())
  userId    String
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)

  name      String
  rules     Json
  isDefault Boolean  @default(false)

  createdAt DateTime @default(now())
}

// ===== 菜单 =====
model Menu {
  id        String     @id @default(uuid())
  userId    String
  user      User       @relation(fields: [userId], references: [id], onDelete: Cascade)

  name      String
  startDate DateTime
  endDate   DateTime
  configId  String?
  status    MenuStatus @default(ACTIVE)

  createdAt DateTime   @default(now())
  items     MenuItem[]
}

enum MenuStatus {
  ACTIVE
  ARCHIVED
}

// ===== 菜单-菜谱关联 =====
model MenuItem {
  id        String   @id @default(uuid())
  menuId    String
  menu      Menu     @relation(fields: [menuId], references: [id], onDelete: Cascade)
  recipeId  String
  recipe    Recipe   @relation(fields: [recipeId], references: [id])

  date      DateTime
  dishType  DishType
  position  Int

  @@index([menuId, date])
  @@index([userId, date])
}

// ===== 基础调料 =====
model PantryItem {
  id           String     @id @default(uuid())
  userId       String
  user         User       @relation(fields: [userId], references: [id], onDelete: Cascade)
  ingredientId String
  ingredient   Ingredient @relation(fields: [ingredientId], references: [id])

  @@unique([userId, ingredientId])
}
```

### 4.1 关键设计决策

- **食材全局共享**：通过 `Ingredient.name` 唯一索引去重，避免每个用户重复创建
- **菜单配置用 JSON**：避免复杂的子表，规则结构灵活
- **基础调料即"用户标记的免采购食材"**：本质是 `PantryItem` 表
- **最近去重不单独建表**：查询时通过 `MenuItem` 表 `WHERE date >= NOW() - 7 days`

---

## 5. 模块划分与 API

### 5.1 后端模块（NestJS）

```
apps/api/src/
├── main.ts
├── app.module.ts
├── prisma/                    # PrismaService（全局）
├── common/                    # 装饰器、Guard、异常
├── auth/                      # 注册/登录/JWT
├── users/
├── ingredients/               # 食材库
├── recipes/                   # 菜谱 CRUD
├── menu-configs/             # 菜单配置预设
├── menus/
│   ├── menus.controller.ts
│   ├── menus.service.ts
│   ├── menu-generator.service.ts   ← 核心算法
│   └── shopping-list.service.ts    ← 核心算法
└── pantry/                    # 基础调料
```

### 5.2 API 端点

| 模块 | 方法 | 路径 | 说明 |
|------|------|------|------|
| 认证 | POST | `/api/auth/register` | 注册 |
| 认证 | POST | `/api/auth/login` | 登录 |
| 认证 | GET | `/api/auth/me` | 当前用户 |
| 菜谱 | GET | `/api/recipes` | 列表（分页/过滤/搜索） |
| 菜谱 | GET | `/api/recipes/:id` | 详情 |
| 菜谱 | POST | `/api/recipes` | 创建 |
| 菜谱 | PUT | `/api/recipes/:id` | 更新 |
| 菜谱 | DELETE | `/api/recipes/:id` | 删除 |
| 食材 | GET | `/api/ingredients?search=` | 自动补全 |
| 食材 | POST | `/api/ingredients` | 新增 |
| 配置 | GET | `/api/menu-configs` | 列表 |
| 配置 | POST | `/api/menu-configs` | 创建 |
| 配置 | PUT | `/api/menu-configs/:id` | 更新 |
| 配置 | DELETE | `/api/menu-configs/:id` | 删除 |
| 配置 | POST | `/api/menu-configs/:id/default` | 设为默认 |
| 菜单 | POST | `/api/menus/generate` | **生成菜单** |
| 菜单 | GET | `/api/menus` | 历史列表 |
| 菜单 | GET | `/api/menus/:id` | 详情 |
| 菜单 | GET | `/api/menus/:id/shopping-list` | **采购清单** |
| 菜单 | DELETE | `/api/menus/:id` | 删除 |
| 调料 | GET | `/api/pantry` | 列表 |
| 调料 | POST | `/api/pantry` | 添加 |
| 调料 | DELETE | `/api/pantry/:ingredientId` | 删除 |

### 5.3 鉴权

- JWT 认证，token 有效期 7 天
- 除 `/auth/register` `/auth/login` 外所有端点需 `Authorization: Bearer <token>`
- 前端 Axios 拦截器自动加 token，401 跳转登录页

---

## 6. 核心算法

### 6.1 菜单生成器

**输入**：`configId, startDate, days`
**输出**：`Menu` + `MenuItem[]`

**算法流程**：

1. 加载配置规则 `rules: ConfigRule[]`
2. 加载"最近 7 天已用菜"列表
3. 预加载用户所有菜谱，按 `dishType` 分组
4. 对每个 day、每个 rule：
   - 候选菜谱：按类型 + 过滤难度/耗时
   - 排除当天已用菜
   - 加权随机抽样：最近 7 天用过的菜权重 0.1，其他 1.0
   - 加入该 day
5. 一次性写入数据库

```typescript
async function generateMenu(userId, configId, startDate, days) {
  const config = await loadConfig(configId, userId);
  const rules = config.rules;
  const recentIds = await loadRecentRecipeIds(userId, 7);
  const recipesByType = await loadRecipesGroupedByType(userId);

  const items = [];
  for (let d = 0; d < days; d++) {
    const date = addDays(startDate, d);
    const usedToday = new Set();

    for (let pos = 0; pos < rules.length; pos++) {
      const rule = rules[pos];
      const candidates = (recipesByType[rule.type] ?? [])
        .filter(r => matchesRule(r, rule))
        .filter(r => !usedToday.has(r.id));

      if (candidates.length === 0) {
        throw new BusinessException(
          `第 ${d+1} 天缺少「${rule.type}」类菜谱，请先添加菜谱`
        );
      }

      const weights = candidates.map(r => recentIds.has(r.id) ? 0.1 : 1.0);
      const chosen = weightedRandomPick(candidates, weights);
      usedToday.add(chosen.id);
      items.push({ date, dishType: rule.type, recipeId: chosen.id, position: pos });
    }
  }

  return prisma.menu.create({
    data: {
      userId,
      name: formatMenuName(startDate, days),
      startDate,
      endDate: addDays(startDate, days - 1),
      configId,
      items: { create: items }
    },
    include: { items: { include: { recipe: true } } }
  });
}
```

**关键设计**：

- 加权降权（不是硬排除）—— 避免"完全没有可用菜"死局
- 同一天不重复靠 `usedToday` 集合
- 跨天靠"最近 7 天已用"降权（不硬排除）
- 配置规则数据驱动，新增约束只改 `ConfigRule` 接口

### 6.2 采购清单合并

**输入**：`menuId`
**输出**：`ShoppingListItem[]`

```typescript
async function buildShoppingList(menuId, userId) {
  const menu = await loadMenuWithItems(menuId, userId);
  const pantry = await loadPantryIngredientIds(userId);

  // 合并 key = ingredientId + unit
  const merged = new Map();
  for (const item of menu.items) {
    for (const ri of item.recipe.ingredients) {
      if (pantry.has(ri.ingredientId)) continue;  // 过滤基础调料

      const key = `${ri.ingredientId}__${ri.unit}`;
      const existing = merged.get(key);
      if (existing) {
        existing.totalQuantity += ri.quantity;
        existing.fromRecipes.push(item.recipe.name);
      } else {
        merged.set(key, {
          ingredientId: ri.ingredientId,
          name: ri.ingredient.name,
          category: ri.ingredient.category,
          totalQuantity: ri.quantity,
          unit: ri.unit,
          fromRecipes: [item.recipe.name]
        });
      }
    }
  }

  // 按超市分区排序
  const order = ['肉禽', '水产', '蔬菜', '豆制品', '调料', '其他'];
  return Array.from(merged.values()).sort(
    (a, b) => order.indexOf(a.category) - order.indexOf(b.category)
  );
}
```

**关键设计**：

- 合并键 `ingredientId + unit` —— 同食材不同单位分行
- 基础调料在生成时直接过滤
- 按超市分区排序（动线友好）
- `fromRecipes` 保留溯源

### 6.3 边界与异常

| 场景 | 处理 |
|------|------|
| 某天某类型菜谱数量 = 0 | 抛 `BusinessException("缺少XX菜谱")` |
| 同一天候选菜谱全已用 | 同上（按规则类型无法满足时） |
| 食材单位缺失 | 前端表单必填校验 + 后端 schema 校验 |
| 食材数量 ≤ 0 | 前端禁止保存（min=0.01） |
| 用户删除被历史菜单引用的菜谱 | `onDelete: Restrict`，提示先删除菜单 |

---

## 7. UI/UX 设计

### 7.1 页面清单

| 路径 | 页面 | 说明 |
|------|------|------|
| `/login` | 登录 | 邮箱+密码 |
| `/register` | 注册 | 邮箱+密码+昵称 |
| `/` | 首页 | 快捷入口（最近菜单、最近菜谱） |
| `/recipes` | 菜谱库 | 卡片网格 + 搜索 + 过滤 |
| `/recipes/new` | 新建菜谱 | 表单（食材 + 步骤） |
| `/recipes/:id` | 菜谱详情 | 查看/编辑/删除 |
| `/menus` | 菜单历史 | 列表 |
| `/menus/new` | 菜单生成器 | 选配置 + 起始日期 + 天数 |
| `/menus/:id` | 菜单详情 | 每天的菜品卡片 |
| `/menus/:id/shopping-list` | 采购清单 | 按超市分区排序 |
| `/settings/menu-configs` | 菜单配置管理 | 多套预设 |
| `/settings/pantry` | 基础调料管理 | 增删 |

### 7.2 关键页面线框

详见设计讨论阶段展示的 8 个 ASCII 线框图（菜谱库、菜谱详情、菜单生成器、菜单详情、采购清单、配置管理、调料管理、登录页）。

### 7.3 交互亮点

- 菜单生成器支持「**重新生成**」一键重抽
- 采购清单按**超市分区**自动排序
- 采购清单显示**食材溯源**（"5 个番茄来自：番茄炒蛋、番茄牛腩"）
- 食材输入**自动补全**（输入"鸡"提示"鸡蛋、鸡腿"）

### 7.4 响应式

- 桌面优先（菜谱编辑、菜单管理）
- 移动端可用（菜谱查看、采购清单查看）—— 厨房场景

---

## 8. 项目结构

```
MyMenu/
├── apps/
│   ├── web/                  # React 前端
│   └── api/                  # NestJS 后端
├── packages/
│   └── shared-types/         # 前后端共享 TS 类型
├── docker/
│   ├── api.Dockerfile
│   ├── web.Dockerfile
│   └── nginx.conf
├── docker-compose.dev.yml
├── docker-compose.prod.yml
├── .env.example
├── .editorconfig
├── .gitattributes
├── .nvmrc
├── pnpm-workspace.yaml
└── docs/
    └── superpowers/
        └── specs/
            └── 2026-06-01-mymenu-design.md  # 本文档
```

---

## 9. 开发计划

### 9.1 阶段划分

| 阶段 | 内容 | 估时 | 验证标准 |
|------|------|------|---------|
| **P0：脚手架** | 仓库初始化、Docker Compose、Prisma schema、用户注册登录 | 3-4 天 | 注册 → 登录 → 看到空主页 |
| **P1：菜谱 CRUD** | 菜谱增删改查、食材管理、列表/详情/搜索 | 5-7 天 | 完整可用的菜谱库 |
| **P2：菜单生成** | 菜单配置、生成器、菜单历史、采购清单合并 | 5-7 天 | **核心功能端到端走通** |
| **P3：打磨** | 基础调料管理、响应式、E2E 测试、种子数据、部署文档 | 3-5 天 | 可上线版本 |

### 9.2 测试策略

- **单元测试**（Vitest）：`menu-generator.service.ts` + `shopping-list.service.ts` 100% 覆盖
- **集成测试**（NestJS Testing）：各 Service 业务逻辑
- **E2E 测试**（Supertest）：API 完整流程
- **前端测试**（Vitest + React Testing Library）：核心组件
- **手动验收**：本地启动 → 走通 8 个核心页面

### 9.3 风险与对策

| 风险 | 影响 | 对策 |
|------|------|------|
| 菜单配置规则太灵活导致 UI 复杂 | 中 | v1 只支持"按类型"+ 难度/耗时上限 |
| 食材同义不同字（"番茄"="西红柿"） | 低 | v1 不处理，文档提示 |
| 采购清单单位混乱（"1 勺" vs "30 ml"） | 中 | v1 不做单位换算，UI 提示"请用 g/ml" |

---

## 10. 部署与运维

### 10.1 本地开发启动

```bash
git clone <repo> MyMenu && cd MyMenu
pnpm install
docker compose -f docker-compose.dev.yml up -d
docker compose exec api pnpm prisma migrate dev
docker compose exec api pnpm prisma db seed
# 访问 http://localhost:5173
```

### 10.2 部署到 Linux VM

```bash
# 安装 Docker
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER

# 部署代码
git clone <repo> /opt/mymenu && cd /opt/mymenu
cp .env.example .env && vim .env

# 启动
docker compose -f docker-compose.prod.yml up -d --build
docker compose exec api pnpm prisma migrate deploy
docker compose exec api pnpm prisma db seed
```

### 10.3 数据备份

```bash
# 每日 cron：pg_dump 压缩 + 上传 OSS
0 3 * * * /opt/mymenu/scripts/backup.sh
```

### 10.4 升级流程

```bash
cd /opt/mymenu
git pull
docker compose -f docker-compose.prod.yml build
docker compose -f docker-compose.prod.yml up -d
docker compose exec api pnpm prisma migrate deploy
```

### 10.5 环境变量

```env
NODE_ENV=production
JWT_SECRET=<随机32位字符串>
JWT_EXPIRES_IN=7d
POSTGRES_USER=postgres
POSTGRES_PASSWORD=<强密码>
POSTGRES_DB=mymenu
VITE_API_BASE_URL=https://yourdomain.com/api
```

### 10.6 监控

- Docker logs：`docker compose logs -f`
- 健康检查：`/api/health` 端点
- 错误监控：Sentry（可选）
- 存活监控：UptimeRobot（推荐）

---

## 11. 路线图

| 版本 | 范围 |
|------|------|
| **v1.0（MVP）** | 本设计文档全部内容 |
| **v1.1** | 菜谱 JSON 导入导出、图片上传 |
| **v1.2** | 社区菜谱库（公共菜谱 + 搜索 + 复制） |
| **v1.3** | 菜谱评分/评论、收藏夹 |
| **v2.0** | 移动端 PWA / 小程序、AI 菜谱推荐、食材库存管理、多人协作 |

---

## 12. 附录

### 12.1 关键术语

- **菜谱（Recipe）**：一道菜的完整做法
- **菜单（Menu）**：一段时间内每天要做的菜的集合
- **菜单配置（MenuConfig）**：菜单的"模板"，定义菜品数和类型约束
- **采购清单（Shopping List）**：菜单汇总后需要买的食材
- **基础调料（Pantry Item）**：用户标记默认家里有的食材
- **去重窗口**：当前默认为 7 天

### 12.2 数据流示意

```
用户 ──> 菜谱库 ──> 配置库
                       │
                       ▼
用户 ──> 菜单生成器 ──> 菜单（历史）
                       │
                       ▼
                  采购清单 ──> 超市
                  （合并+过滤）
```

### 12.3 默认种子数据

- 8 种常用基础调料：盐、生抽、老抽、糖、料酒、醋、食用油、鸡精
- 3 套菜单配置：工作日快手菜、周末大餐、宴客 6 菜
- 6 道示例菜谱：番茄炒蛋、清炒白菜、麻婆豆腐、紫菜蛋花汤、红烧肉、凉拌黄瓜
