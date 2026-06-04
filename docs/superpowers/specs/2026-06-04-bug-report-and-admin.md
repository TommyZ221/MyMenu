# Bug 反馈 + 管理员系统

## 概述

在 MyMenu 中增加"Bug 反馈"页签，所有登录用户可提交反馈（标题 + 描述 + 截图）；增加管理员账号，管理员可查看全部反馈并标记处理状态。

## 数据库变化

### User 表

新增字段 `role`，默认普通用户：

```prisma
enum Role { USER ADMIN }

model User {
  // ... 现有字段保持不变
  role         Role        @default(USER)
  bugReports   BugReport[]
}
```

### BugReport 表

```prisma
enum BugReportStatus { OPEN IN_PROGRESS RESOLVED WONT_FIX }

model BugReport {
  id          String          @id @default(cuid())
  userId      String
  title       String
  description String
  screenshot  String?         // 服务端文件路径
  status      BugReportStatus @default(OPEN)
  createdAt   DateTime        @default(now())
  updatedAt   DateTime        @updatedAt
  user        User            @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([status])
  @@index([userId])
}
```

## 后端

### 新增 BugReportsModule

遵循现有模块结构（参照 PantryModule），包含：

- `bug-reports.controller.ts`
- `bug-reports.service.ts`
- `bug-reports.module.ts`
- `dto/create-bug-report.dto.ts`
- `dto/update-status.dto.ts`

### API 接口

| 方法 | 路径 | 权限 | 请求体 | 用途 |
|------|------|------|--------|------|
| POST | `/api/bug-reports` | 登录用户 | `multipart/form-data`: title, description, screenshot(可选) | 提交反馈 |
| GET | `/api/bug-reports/admin` | 管理员 | — | 获取所有反馈列表（含提交者用户名） |
| PATCH | `/api/bug-reports/:id/status` | 管理员 | `{ status: BugReportStatus }` | 更新反馈状态 |

### 权限控制

- 在 `User` 模型加 `role` 字段（`USER` / `ADMIN`）
- 新建 `RolesGuard`，从数据库或 JWT payload 读取 role（选择从数据库读取，更安全）
- 新建 `Admin` 装饰器，用于标记需要管理员权限的路由
- seed 时创建管理员账号：`admin / changeme`（role = ADMIN）

### 文件上传

- 使用 `multer` 处理截图上传
- 保存到 `uploads/bug-reports/` 目录
- 文件命名：`${cuid}.${ext}`
- 大小限制：5MB
- 通过 NestJS `ServeStaticModule` 对外提供 `/uploads` 静态资源服务
- `.gitignore` 排除 `uploads/`，但 `uploads/.gitkeep` 保留目录结构

### 注册 AppModule 变更

```typescript
@Module({
  imports: [
    // ... 现有模块
    BugReportsModule,
  ],
})
```

## 前端

### 路由

| 路径 | 组件 | 说明 |
|------|------|------|
| `/bug-reports` | BugReportsPage | 统一的 Bug 反馈页面 |

### BugReportsPage 组件

页面根据当前用户 `role` 显示不同内容：

**普通用户：**
- 反馈标题输入框
- 反馈描述文本域
- 截图上传按钮（文件选择，预览缩略图）
- 提交按钮

**管理员（额外显示）：**
- "所有反馈"列表区域
- 每条反馈显示：标题、描述、截图（点击放大）、提交者用户名、状态、提交时间
- 状态操作按钮：标记为已处理/已修复/忽略
- 按状态筛选（全部/待处理/处理中/已修复/忽略）

### 导航变化

SideMenu 增加一个页签：

```typescript
const menuItems = [
  // ... 现有
  { label: 'Bug 反馈', path: '/bug-reports' },
];
```

### API 调用

```typescript
// 提交反馈（multipart/form-data）
POST /api/bug-reports

// 管理员：获取全部（url 参数可筛选状态）
GET /api/bug-reports/admin
GET /api/bug-reports/admin?status=OPEN

// 管理员：更新状态
PATCH /api/bug-reports/:id/status  { status: "RESOLVED" }
```

## 影响范围

- **Prisma schema** — 新增 `Role` enum、`BugReportStatus` enum、`BugReport` model；User 加 `role` 字段
- **API** — 新增 `bug-reports/` 模块；auth 模块加 `RolesGuard`；seed 加 admin 用户
- **前端** — 新增 `BugReportsPage`；SideMenu 加一个页签；api client 不变（已有全部 HTTP 方法）
- **Docker** — 需在 `docker-compose.dev.yml` 加 `uploads/` 卷映射
- **无影响** — 不修改任何现有页面、不修改路由结构、不修改业务逻辑

## 不做的范围

- 不增加管理员面板/控制台
- 不增加邮件通知
- 不增加评论/回复功能
- 不增加截图云存储（只存本地文件系统）
