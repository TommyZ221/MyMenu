# MyMenu

> 解决"今天/这周吃什么"和"去超市买什么"的 Web 应用

## 它解决什么

1. **每天纠结吃什么** — 一键生成周菜单（按你的配置自动组合）
2. **去超市手忙脚乱** — 菜单自动汇总成采购清单（同名同单位合并）
3. **调料总买多** — 标记"家里有的"基础调料，采购清单自动过滤

## 特性

### v1.0 MVP（当前版本）

- **用户系统**：注册/登录/JWT 认证
- **菜谱库**：CRUD 菜谱（名称、类型、菜系、难度、时长、食材、步骤）
- **食材库**：内置 37 种常见食材，支持搜索和新增
- **菜单配置**：多套预设（如 "3 菜一荤一小荤一素"）
- **智能菜单生成**：根据配置 + 短期去重（7 天降权）+ 加权随机
- **采购清单**：同名同单位合并 + 基础调料过滤 + 按超市分区排序
- **基础调料管理**：标记家里常备的调料

### v1.2 路线图

- 社区共享菜谱
- 食材用量智能调整（按人数）
- 营养信息展示
- 收藏夹

## 技术栈

- **前端**：React 18 + Vite 5 + TypeScript + TailwindCSS + React Router 6 + Zustand
- **后端**：NestJS 10 + TypeScript + Prisma 5
- **数据库**：PostgreSQL 16
- **认证**：JWT + bcryptjs
- **部署**：Docker + Docker Compose + nginx

## 快速开始

### 前置要求

- Docker + Docker Compose
- Node.js 20+（本地开发用）
- pnpm 9+（本地开发用）

### 5 分钟启动

```bash
# 1. 克隆并进入项目
git clone <repo-url> mymenu
cd mymenu

# 2. 复制环境变量模板
cp .env.example .env

# 3. 一键启动所有服务（推荐）
docker compose up -d

# 或手动构建：
pnpm dev:build
# 或直接：docker compose -f docker-compose.dev.yml up --build
```

服务启动后：

- 前端：http://localhost:5173
- 后端 API：http://localhost:3000/api
- 数据库：localhost:5432

首次启动会自动运行 Prisma 迁移和 seed。等待 1-2 分钟。

### 默认账号

```
用户名: demo
密码:   changeme123
```

该账号已预置：

- 37 种食材
- 9 个示例菜谱（覆盖所有菜品类型）
- 1 个默认菜单配置（3 菜一荤一小荤一素）
- 5 个基础调料（盐、糖、料酒、生抽、老抽）

## 项目结构

```
MyMenu/
├── apps/
│   ├── api/                # NestJS 后端
│   │   ├── src/
│   │   │   ├── auth/       # 认证模块（JWT）
│   │   │   ├── ingredients/ # 食材 API
│   │   │   ├── recipes/    # 菜谱 API
│   │   │   ├── menu-configs/ # 菜单配置 API
│   │   │   ├── menus/      # 菜单 API + 核心算法
│   │   │   │   ├── menu-generator.ts        # 加权随机菜单生成
│   │   │   │   ├── menu-generator.spec.ts
│   │   │   │   ├── shopping-list-builder.ts # 采购清单合并
│   │   │   │   └── shopping-list-builder.spec.ts
│   │   │   ├── pantry/     # 基础调料 API
│   │   │   ├── prisma/     # Prisma 客户端 + 种子
│   │   │   └── common/     # 通用（filters、decorators）
│   │   └── test/           # E2E 测试
│   └── web/                # React 前端
│       └── src/
│           ├── pages/      # 路由级页面
│           ├── components/ # 可复用组件
│           ├── lib/        # API 客户端
│           └── stores/     # Zustand 状态
├── packages/
│   └── shared-types/       # 前后端共享 TypeScript 类型
├── docs/
│   └── superpowers/        # 设计 + 计划文档
├── docker/
│   └── nginx.prod.conf     # 生产 nginx 配置
├── docker-compose.yml      # 一键启动（快捷方式 → docker-compose.dev.yml）
├── docker-compose.dev.yml  # 开发环境
├── docker-compose.prod.yml # 生产环境
├── Dockerfile.dev          # 开发镜像
├── Dockerfile.prod         # 生产多阶段构建
└── README.md
```

## 开发工作流

### 本地开发（推荐）

```bash
# 启动所有服务（含热重载）
pnpm dev

# 单独运行某个服务
docker compose -f docker-compose.dev.yml up api  # 仅 API
docker compose -f docker-compose.dev.yml up web  # 仅前端

# 查看日志
pnpm dev:logs

# 进入 API 容器
docker compose -f docker-compose.dev.yml exec api sh

# 跑后端单元测试
pnpm test:api

# 跑后端 e2e 测试
pnpm test:e2e
```

### 数据库操作

```bash
# 创建新迁移
docker compose -f docker-compose.dev.yml exec api pnpm prisma migrate dev --name <name>

# 应用迁移（生产）
pnpm migrate:deploy

# 重置数据库（危险！）
docker compose -f docker-compose.dev.yml exec api pnpm prisma migrate reset

# 查看数据库（Prisma Studio）
pnpm studio
# → http://localhost:5555

# 重新跑 seed
pnpm seed
```

### 前端独立开发

```bash
cd apps/web
pnpm install
pnpm dev  # http://localhost:5173
```

API 请求通过 Vite proxy 转发到 http://localhost:3000。

## 生产部署

### 在 Linux VM 上部署

```bash
# 1. 复制环境变量
cp .env.example .env
cp docker-compose.override.yml.example docker-compose.override.yml
# 编辑 .env 和 docker-compose.override.yml，填入真实密钥

# 2. 构建并启动
docker compose -f docker-compose.prod.yml --env-file .env up -d --build

# 3. 跑迁移和 seed
docker compose -f docker-compose.prod.yml exec api npx prisma migrate deploy
docker compose -f docker-compose.prod.yml exec api npx prisma db seed

# 4. 验证
curl http://localhost:8080           # → index.html
curl http://localhost:8080/api/auth/me  # → 401 (expected without token)
```

### 关键环境变量

```env
POSTGRES_USER=           # DB 用户名
POSTGRES_PASSWORD=       # DB 密码
POSTGRES_DB=mymenu       # DB 名
DATABASE_URL=postgresql://USER:PASS@postgres:5432/mymenu?schema=public
JWT_SECRET=              # 必须 ≥ 32 字符的随机串
JWT_EXPIRES_IN=7d        # token 有效期
```

### 反向代理（可选）

如果想用 80/443 端口 + HTTPS，在前面套 nginx / caddy / traefik：

```nginx
server {
  listen 443 ssl http2;
  server_name mymenu.example.com;
  ssl_certificate     /path/to/cert.pem;
  ssl_certificate_key /path/to/key.pem;

  location / {
    proxy_pass http://localhost:8080;
  }
}
```

## 常见问题

**Q: 启动时 `prisma generate` 失败？**
A: 等待 Postgres 容器健康检查通过。健康检查需要 5-10 秒。

**Q: 改了 schema.prisma 后没生效？**
A: 重新生成 client：`docker compose -f docker-compose.dev.yml exec api npx prisma generate`，NestJS 会自动重启（dev 模式）。

**Q: 忘记 demo 密码？**
A: 重置：`docker compose -f docker-compose.dev.yml exec api npx prisma db seed`

**Q: 前端能访问但 API 一直 401？**
A: 检查浏览器 devtools 的 localStorage，应该有 `mymenu.token`。如果没有，重新登录。

**Q: 菜单生成时某天是空的？**
A: 那一天配置的菜品类型在菜谱库里没有匹配项。增加菜谱或修改配置。

**Q: 想看测试覆盖率？**
A: `pnpm test:cov` 然后打开 `apps/api/coverage/lcov-report/index.html`。

## 开发规范

- **TypeScript**：所有新代码必须用 TypeScript（不允许 `any`，必要时用 `unknown`）
- **测试**：核心算法（菜单生成、采购清单合并）必须有 ≥ 90% 覆盖率；业务模块至少要有 happy path E2E
- **提交**：使用 conventional commits（`feat:` / `fix:` / `chore:` / `test:` / `docs:`）
- **不要提交**：`node_modules/` / `dist/` / `.env` / `*.log`（已在 .gitignore 中）

## 许可证

MIT
