# 修改密码 + OAuth 实施计划

> **For agentic workers:** Inline execution, tasks in order.

**目标：** 用户可修改密码，支持 Google/GitHub OAuth 登录

**架构：** Backend: 3 个新 Passport Strategy + 修改密码端点; Frontend: 下拉菜单 + 修改密码页 + OAuth 按钮/回调

**技术栈：** passport-google-oauth20, passport-github2, React, Zustand, @nestjs/passport

---

### Task 1: 后端 — 修改密码

**Files:**
- Create: `apps/api/src/auth/dto/change-password.dto.ts`
- Modify: `apps/api/src/auth/auth.service.ts`
- Modify: `apps/api/src/auth/auth.controller.ts`

- [ ] **DTO**: `apps/api/src/auth/dto/change-password.dto.ts`

```typescript
import { IsString, MinLength, MaxLength } from 'class-validator';

export class ChangePasswordDto {
  @IsString()
  oldPassword: string;

  @IsString()
  @MinLength(6)
  @MaxLength(64)
  newPassword: string;
}
```

- [ ] **auth.service.ts**: 添加 `changePassword` 方法：

```typescript
async changePassword(userId: string, dto: ChangePasswordDto) {
  const user = await this.prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new NotFoundException('User not found');
  const valid = await bcrypt.compare(dto.oldPassword, user.passwordHash);
  if (!valid) throw new UnauthorizedException('旧密码错误');
  const passwordHash = await bcrypt.hash(dto.newPassword, 10);
  await this.prisma.user.update({ where: { id: userId }, data: { passwordHash } });
}
```

需要 import `NotFoundException`。

- [ ] **auth.controller.ts**: 添加端点：

```typescript
import { Patch } from '@nestjs/common';

@UseGuards(JwtAuthGuard)
@Patch('password')
changePassword(@CurrentUser() user: CurrentUserPayload, @Body() dto: ChangePasswordDto) {
  return this.authService.changePassword(user.id, dto);
}
```

### Task 2: 后端 — Google OAuth Strategy

**Files:**
- Create: `apps/api/src/auth/strategies/google.strategy.ts`
- Modify: `apps/api/src/auth/auth.module.ts`
- Modify: `apps/api/src/auth/auth.controller.ts`
- Modify: `apps/api/.env` / `.env.example` (提示)

需要先在 API 容器安装：
```bash
pnpm add passport-google-oauth20 @types/passport-google-oauth20
```

- [ ] **google.strategy.ts**:

```typescript
import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy, VerifyCallback } from 'passport-google-oauth20';
import { ConfigService } from '@nestjs/config';
import { AuthService } from '../auth.service';

@Injectable()
export class GoogleStrategy extends PassportStrategy(Strategy, 'google') {
  constructor(
    config: ConfigService,
    private authService: AuthService,
  ) {
    super({
      clientID: config.get<string>('GOOGLE_CLIENT_ID') || '',
      clientSecret: config.get<string>('GOOGLE_CLIENT_SECRET') || '',
      callbackURL: config.get<string>('GOOGLE_CALLBACK_URL') || 'http://localhost:3000/api/auth/google/callback',
      scope: ['email', 'profile'],
    });
  }

  async validate(accessToken: string, refreshToken: string, profile: any, done: VerifyCallback) {
    const email = profile.emails?.[0]?.value || `${profile.id}@google.com`;
    const username = email.split('@')[0];
    const user = await this.authService.findOrCreateOAuthUser(username, profile.id);
    done(null, user);
  }
}
```

- [ ] **auth.service.ts**: 添加 `findOrCreateOAuthUser`：

```typescript
async findOrCreateOAuthUser(username: string, providerId: string) {
  const baseUsername = username.replace(/[^a-zA-Z0-9_]/g, '_').substring(0, 20);
  let user = await this.prisma.user.findUnique({ where: { username: baseUsername } });
  if (!user) {
    const passwordHash = await bcrypt.hash(Math.random().toString(36), 10);
    user = await this.prisma.user.create({
      data: { username: baseUsername, passwordHash },
    });
  }
  return { id: user.id, username: user.username, role: user.role };
}
```

- [ ] **auth.controller.ts**: 添加 OAuth 路由：

```typescript
import { Get, Req, Res, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Request, Response } from 'express';

@Get('google')
@UseGuards(AuthGuard('google'))
googleLogin() {}

@Get('google/callback')
@UseGuards(AuthGuard('google'))
googleCallback(@Req() req: Request, @Res() res: Response) {
  const user = req.user as any;
  this.authService.signToken(user.id, user.username, user.role).then(token => {
    res.redirect(`${process.env.FRONTEND_URL || 'http://localhost:5173'}/oauth-callback?token=${token}`);
  });
}

@Get('github')
@UseGuards(AuthGuard('github'))
githubLogin() {}

@Get('github/callback')
@UseGuards(AuthGuard('github'))
githubCallback(@Req() req: Request, @Res() res: Response) {
  const user = req.user as any;
  this.authService.signToken(user.id, user.username, user.role).then(token => {
    res.redirect(`${process.env.FRONTEND_URL || 'http://localhost:5173'}/oauth-callback?token=${token}`);
  });
}
```

需要 import `AuthGuard` from `@nestjs/passport` 和 `Request`, `Response` from `express`。

- [ ] **auth.module.ts**: 添加 GoogleStrategy、GitHubStrategy 到 providers：

```typescript
import { GoogleStrategy } from './strategies/google.strategy';
// 在 providers 中添加 GoogleStrategy
```

`signToken` 改为 public（移除 private 关键字）。

### Task 3: 后端 — GitHub OAuth Strategy

**Files:**
- Create: `apps/api/src/auth/strategies/github.strategy.ts`
- Modify: `apps/api/src/auth/auth.module.ts`

需要安装：
```bash
pnpm add passport-github2 @types/passport-github2
```

- [ ] **github.strategy.ts**:

```typescript
import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy } from 'passport-github2';
import { ConfigService } from '@nestjs/config';
import { AuthService } from '../auth.service';

@Injectable()
export class GitHubStrategy extends PassportStrategy(Strategy, 'github') {
  constructor(
    config: ConfigService,
    private authService: AuthService,
  ) {
    super({
      clientID: config.get<string>('GITHUB_CLIENT_ID') || '',
      clientSecret: config.get<string>('GITHUB_CLIENT_SECRET') || '',
      callbackURL: config.get<string>('GITHUB_CALLBACK_URL') || 'http://localhost:3000/api/auth/github/callback',
      scope: ['user:email'],
    });
  }

  async validate(accessToken: string, refreshToken: string, profile: any, done: any) {
    const username = profile.username || profile.id;
    const user = await this.authService.findOrCreateOAuthUser(username, profile.id);
    done(null, user);
  }
}
```

- [ ] **auth.module.ts**: 在 providers 添加 GitHubStrategy。

### Task 4: 前端 — Layout 顶栏用户名下拉菜单

**Files:**
- Modify: `apps/web/src/components/Layout.tsx`

- [ ] 将用户名改为可点击并显示下拉菜单（修改密码 + 退出）：

```tsx
// 替换 Layout 中的 user 显示区域
{user && (
  <div className="relative">
    <button
      onClick={() => setDropdownOpen(!dropdownOpen)}
      className="text-primary-400 hover:text-primary-600 transition-colors px-2 py-1 text-sm"
    >
      {user.username} ▼
    </button>
    {dropdownOpen && (
      <>
        <div className="fixed inset-0 z-10" onClick={() => setDropdownOpen(false)} />
        <div className="absolute right-0 top-full mt-1 z-20 w-36 bg-white rounded-xl shadow-lg border border-primary-100 py-1">
          <Link
            to="/change-password"
            onClick={() => setDropdownOpen(false)}
            className="block px-4 py-2 text-sm text-primary-700 hover:bg-primary-50"
          >
            修改密码
          </Link>
          <button
            onClick={() => { logout(); setDropdownOpen(false); }}
            className="block w-full text-left px-4 py-2 text-sm text-red-500 hover:bg-red-50"
          >
            退出登录
          </button>
        </div>
      </>
    )}
  </div>
)}
```

需要添加 `useState` 和 `Link` 的 import。

### Task 5: 前端 — ChangePasswordPage

**Files:**
- Create: `apps/web/src/pages/ChangePasswordPage.tsx`
- Modify: `apps/web/src/App.tsx`

- [ ] **ChangePasswordPage.tsx**:

```tsx
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api';

export default function ChangePasswordPage() {
  const navigate = useNavigate();
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (newPassword !== confirmPassword) { setError('两次密码不一致'); return; }
    setLoading(true);
    try {
      await api.patch('/auth/password', { oldPassword, newPassword });
      setDone(true);
    } catch (e: any) {
      setError(e.message || '修改失败');
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <div className="max-w-md mx-auto px-4 pt-12 text-center">
        <div className="bg-green-50 border border-green-200 rounded-xl p-6">
          <p className="text-green-800 font-medium mb-4">密码修改成功</p>
          <button onClick={() => navigate('/')} className="text-[#0071e3] hover:underline text-sm">返回首页</button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto px-4 pt-12">
      <h1 className="text-xl font-semibold text-primary-800 mb-6">修改密码</h1>
      <form onSubmit={handleSubmit} className="space-y-4">
        <input type="password" value={oldPassword} onChange={e => setOldPassword(e.target.value)} placeholder="当前密码"
          className="w-full rounded-xl border border-primary-200 px-4 py-2.5 text-sm outline-none focus:border-[#0071e3]" required />
        <input type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} placeholder="新密码（6位以上）"
          className="w-full rounded-xl border border-primary-200 px-4 py-2.5 text-sm outline-none focus:border-[#0071e3]" required minLength={6} />
        <input type="password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} placeholder="确认新密码"
          className="w-full rounded-xl border border-primary-200 px-4 py-2.5 text-sm outline-none focus:border-[#0071e3]" required minLength={6} />
        {error && <p className="text-sm text-red-500">{error}</p>}
        <button type="submit" disabled={loading}
          className="w-full py-2.5 rounded-xl bg-[#0071e3] text-white text-sm font-medium hover:bg-[#0077ed] disabled:opacity-50">
          {loading ? '修改中...' : '确认修改'}
        </button>
      </form>
    </div>
  );
}
```

- [ ] **App.tsx**: 添加路由：

```tsx
import ChangePasswordPage from './pages/ChangePasswordPage';
// 在 Routes 内：
<Route path="/change-password" element={<ProtectedRoute><ChangePasswordPage /></ProtectedRoute>} />
```

### Task 6: 前端 — OAuth 按钮 + 回调页

**Files:**
- Create: `apps/web/src/pages/OAuthCallbackPage.tsx`
- Modify: `apps/web/src/pages/LoginPage.tsx`
- Modify: `apps/web/src/App.tsx`

- [ ] **OAuthCallbackPage.tsx**:

```tsx
import { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { setAuthToken } from '../lib/api';
import { storage } from '../lib/storage';
import { useAuthStore } from '../stores/auth.store';

export default function OAuthCallbackPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const init = useAuthStore(s => s.init);

  useEffect(() => {
    const token = params.get('token');
    if (!token) { navigate('/login', { replace: true }); return; }
    storage.setToken(token);
    setAuthToken(token);
    init().then(() => navigate('/', { replace: true }));
  }, []);

  return (
    <div className="min-h-screen flex items-center justify-center">
      <p className="text-primary-400">登录中...</p>
    </div>
  );
}
```

- [ ] **LoginPage.tsx**: 在表单下方添加 OAuth 按钮：

```tsx
// 在 </form> 之后，</p> 之前：
<div className="mt-6 space-y-3">
  <div className="relative">
    <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-primary-100" /></div>
    <div className="relative flex justify-center text-xs"><span className="bg-white px-2 text-primary-400">或</span></div>
  </div>
  <a
    href={`${import.meta.env.VITE_API_BASE_URL || '/api'}/auth/google`}
    className="w-full flex items-center justify-center gap-2 py-3 rounded-xl border border-primary-200 text-sm text-primary-700 hover:bg-primary-50 transition-colors"
  >
    <svg width="18" height="18" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>
    使用 Google 登录
  </a>
  <a
    href={`${import.meta.env.VITE_API_BASE_URL || '/api'}/auth/github`}
    className="w-full flex items-center justify-center gap-2 py-3 rounded-xl border border-primary-200 text-sm text-primary-700 hover:bg-primary-50 transition-colors"
  >
    <svg width="18" height="18" viewBox="0 0 24 24" fill="#24292f"><path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z"/></svg>
    使用 GitHub 登录
  </a>
</div>
```

- [ ] **App.tsx**: 添加回调路由（不需要 ProtectedRoute）：

```tsx
import OAuthCallbackPage from './pages/OAuthCallbackPage';
// 在 Routes 内，在 Layout 路由组外层或 Layout 内：
<Route path="/oauth-callback" element={<OAuthCallbackPage />} />
```

### Task 7: 配置和验证

- [ ] **运行 `docker compose up -d`** 重新创建容器
- [ ] **验证**：登录后点击用户名 → 下拉菜单 → 修改密码 → 成功
