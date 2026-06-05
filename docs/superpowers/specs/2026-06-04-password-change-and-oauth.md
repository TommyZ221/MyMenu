# 修改密码 + Google/GitHub OAuth 登录

## 概述

增加三个功能：用户可自行修改密码、支持 Google 账号登录、支持 GitHub 账号登录。

## 功能一：修改密码

### 交互
- 顶栏用户名可点击，展开下拉菜单（"修改密码"、"退出"）
- 点击"修改密码" → 跳转到 `/change-password` 页面
- 表单：旧密码、新密码（6-64位）、确认新密码

### 后端
- `PATCH /api/auth/password`（需 JWT 验证）
- 请求体：`{ oldPassword: string, newPassword: string }`
- 校验旧密码是否正确，新密码用 bcryptjs 加密后更新
- 错误：旧密码错误 → 401，新密码不符合规则 → 400

### 前端
- `ChangePasswordPage` 组件
- 路由 `/change-password`
- 成功提示后跳转回首页

## 功能二：Google OAuth

### 依赖
- `passport-google-oauth20`
- `@types/passport-google-oauth20`

### 配置（.env）
```
GOOGLE_CLIENT_ID=xxx
GOOGLE_CLIENT_SECRET=xxx
GOOGLE_CALLBACK_URL=http://localhost:3000/api/auth/google/callback
```

### 后端
- 新增 `GoogleStrategy`（extends PassportStrategy）
- 路由：
  - `GET /api/auth/google` — 跳转 Google 授权页
  - `GET /api/auth/google/callback` — 回调处理
- 首次登录自动注册：username = email（不含 @ 部分），passwordHash 随机
- 成功返回 JWT token，重定向到前端（带 token 参数）

### 前端
- 登录页增加"使用 Google 登录"按钮
- 点击跳转 `http://localhost:3000/api/auth/google`
- 回调处理：`/oauth-callback?token=xxx` 页面读取 token 存 localStorage 然后跳转首页

## 功能三：GitHub OAuth

### 依赖
- `passport-github2`
- `@types/passport-github2`

### 配置（.env）
```
GITHUB_CLIENT_ID=xxx
GITHUB_CLIENT_SECRET=xxx
GITHUB_CALLBACK_URL=http://localhost:3000/api/auth/github/callback
```

### 后端
- 新增 `GitHubStrategy`（extends PassportStrategy）
- 路由：
  - `GET /api/auth/github` — 跳转 GitHub 授权页
  - `GET /api/auth/github/callback` — 回调处理
- 首次登录自动注册：username = profile.username
- 成功返回 JWT token，重定向到前端回调页面

### 前端
- 登录页增加"使用 GitHub 登录"按钮
- 回调流程同 Google

## 用户模型变化

User 表不需要新增字段 — OAuth 用户使用 username 登录（passwordHash 为随机值），统一用 JWT。

## 前端路由变化

| 路径 | 组件 | 说明 |
|------|------|------|
| `/change-password` | ChangePasswordPage | 修改密码 |
| `/oauth-callback` | OAuthCallbackPage | OAuth 回调处理 |

## 不做的范围
- 不绑定 OAuth 账号到已有本地账号（每次 OAuth 登录都是独立用户）
- 不提供 OAuth 解绑
- 不需要邮箱验证
