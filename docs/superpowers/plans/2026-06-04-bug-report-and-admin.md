# Bug 反馈 + 管理员系统 实施计划

> **For agentic workers:** 步骤使用 checkbox (`- [ ]`) 语法追踪。

**目标：** 新增 Bug 反馈页签 + 管理员账号，管理员可查看和标记所有反馈

**架构：** Prisma 新增 BugReport 模型 + User.role 字段；NestJS 新增 BugReportsModule + RolesGuard；前端新增 BugReportsPage

**技术栈：** Prisma, NestJS, multer, React, Zustand

---

### Task 1: Prisma Schema — 新增 Role、BugReport 模型

**Files:**
- Modify: `apps/api/prisma/schema.prisma`

- [ ] 在 schema.prisma 添加 Role 和 BugReportStatus 枚举：

```prisma
enum Role { USER ADMIN }
enum BugReportStatus { OPEN IN_PROGRESS RESOLVED WONT_FIX }
```

- [ ] User 模型添加 role 字段和 bugReports 关联：

```prisma
model User {
  // ... 现有字段保留
  role         Role        @default(USER)
  bugReports   BugReport[]
}
```

- [ ] 新增 BugReport 模型：

```prisma
model BugReport {
  id          String          @id @default(cuid())
  userId      String
  title       String
  description String
  screenshot  String?
  status      BugReportStatus @default(OPEN)
  createdAt   DateTime        @default(now())
  updatedAt   DateTime        @updatedAt
  user        User            @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([status])
  @@index([userId])
}
```

- [ ] 生成 Prisma 迁移 + 客户端：

```bash
cd apps/api
npx prisma migrate dev --name add-bug-report-and-role
```

### Task 2: Seed — 添加管理员种子

**Files:**
- Modify: `apps/api/src/seed/default-data.ts`

- [ ] 在 `seedDefaults` 函数中，创建管理员账号（如果不存在）：

```typescript
// 在函数末尾
const adminUser = await prisma.user.findUnique({ where: { username: 'admin' } });
if (!adminUser) {
  const hash = await bcrypt.hash('changeme', 10);
  await prisma.user.create({
    data: { username: 'admin', passwordHash: hash, role: 'ADMIN' },
  });
}
```

需要导入 `* as bcrypt from 'bcryptjs'`。

### Task 3: Auth — 添加 role 到 JWT payload 和 /auth/me 返回

**Files:**
- Modify: `apps/api/src/auth/auth.service.ts`
- Modify: `apps/api/src/auth/strategies/jwt.strategy.ts`
- Modify: `apps/api/src/auth/decorators/current-user.decorator.ts`
- Modify: `apps/api/src/auth/auth.controller.ts`

- [ ] **auth.service.ts**: 修改 `AuthResult` 接口，`signToken` 参数，`login` 和 `register` 查询返回 role：

```typescript
export interface AuthResult {
  accessToken: string;
  user: { id: string; username: string; role: string };
}

// register 方法：
const user = await this.prisma.user.create({
  data: { username: dto.username, passwordHash },
  select: { id: true, username: true, role: true },
});
const accessToken = await this.signToken(user.id, user.username, user.role);

// login 方法：
// user 来自 findUnique，已有 role 字段
const accessToken = await this.signToken(user.id, user.username, user.role);
return {
  accessToken,
  user: { id: user.id, username: user.username, role: user.role },
};

private signToken(userId: string, username: string, role: string): Promise<string> {
  return this.jwt.signAsync({ sub: userId, username, role });
}
```

- [ ] **jwt.strategy.ts**: 添加 role 到 payload：

```typescript
export interface JwtPayload {
  sub: string;
  username: string;
  role: string;
}

// validate 方法：
validate(payload: JwtPayload) {
  return { id: payload.sub, username: payload.username, role: payload.role };
}
```

- [ ] **current-user.decorator.ts**: 添加 role 字段：

```typescript
export interface CurrentUserPayload {
  id: string;
  username: string;
  role: string;
}
```

- [ ] **auth.controller.ts**: `/auth/me` 返回 role：

```typescript
@Get('me')
me(@CurrentUser() user: CurrentUserPayload) {
  return { user };  // user 已经包含 role
}
```

### Task 4: RolesGuard — 管理员权限守卫

**Files:**
- Create: `apps/api/src/auth/guards/roles.guard.ts`
- Modify: `apps/api/src/auth/auth.module.ts`

- [ ] **roles.guard.ts**:

```typescript
import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

export const ADMIN_ROLE_KEY = 'admin_required';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<boolean>(ADMIN_ROLE_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required) return true;
    const request = context.switchToHttp().getRequest();
    return request.user?.role === 'ADMIN';
  }
}
```

- [ ] **auth.module.ts**: 在 providers 中添加 RolesGuard：

```typescript
providers: [AuthService, JwtStrategy, JwtAuthGuard, RolesGuard],
exports: [AuthService, JwtAuthGuard, RolesGuard, JwtModule],
```

### Task 5: BugReports 后端模块

**Files:**
- Create: `apps/api/src/bug-reports/bug-reports.module.ts`
- Create: `apps/api/src/bug-reports/bug-reports.controller.ts`
- Create: `apps/api/src/bug-reports/bug-reports.service.ts`
- Create: `apps/api/src/bug-reports/dto/create-bug-report.dto.ts`
- Create: `apps/api/src/bug-reports/dto/update-status.dto.ts`
- Modify: `apps/api/src/app.module.ts`
- Create: `apps/api/uploads/bug-reports/.gitkeep`

- [ ] **dto/create-bug-report.dto.ts**:

```typescript
import { IsString, MaxLength, IsOptional } from 'class-validator';

export class CreateBugReportDto {
  @IsString()
  @MaxLength(200)
  title: string;

  @IsString()
  @MaxLength(2000)
  description: string;

  @IsOptional()
  @IsString()
  screenshot?: string;
}
```

- [ ] **dto/update-status.dto.ts**:

```typescript
import { IsEnum } from 'class-validator';
import { BugReportStatus } from '@prisma/client';

export class UpdateStatusDto {
  @IsEnum(BugReportStatus)
  status: BugReportStatus;
}
```

- [ ] **bug-reports.service.ts**:

```typescript
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateBugReportDto } from './dto/create-bug-report.dto';
import { UpdateStatusDto } from './dto/update-status.dto';

@Injectable()
export class BugReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: string, dto: CreateBugReportDto, screenshot?: string) {
    return this.prisma.bugReport.create({
      data: { userId, title: dto.title, description: dto.description, screenshot },
    });
  }

  async findAllForAdmin(status?: string) {
    const where = status ? { status: status as any } : {};
    return this.prisma.bugReport.findMany({
      where,
      include: { user: { select: { id: true, username: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async updateStatus(id: string, dto: UpdateStatusDto) {
    const existing = await this.prisma.bugReport.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Bug report not found');
    return this.prisma.bugReport.update({
      where: { id },
      data: { status: dto.status },
    });
  }
}
```

- [ ] **bug-reports.controller.ts**:

```typescript
import { Body, Controller, Get, Param, Patch, Post, UploadedFile, UseGuards, UseInterceptors, Query } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname, join } from 'path';
import { BugReportsService } from './bug-reports.service';
import { CreateBugReportDto } from './dto/create-bug-report.dto';
import { UpdateStatusDto } from './dto/update-status.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Admin } from '../auth/decorators/roles.decorator';
import { CurrentUser, CurrentUserPayload } from '../auth/decorators/current-user.decorator';

@UseGuards(JwtAuthGuard)
@Controller('bug-reports')
export class BugReportsController {
  constructor(private readonly service: BugReportsService) {}

  @Post()
  @UseInterceptors(FileInterceptor('screenshot', {
    storage: diskStorage({
      destination: join(__dirname, '..', '..', 'uploads', 'bug-reports'),
      filename: (_req, file, cb) => {
        const unique = Date.now() + '-' + Math.round(Math.random() * 1e9);
        cb(null, unique + extname(file.originalname));
      },
    }),
    limits: { fileSize: 5 * 1024 * 1024 },
  }))
  create(
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: CreateBugReportDto,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    const screenshotPath = file ? `uploads/bug-reports/${file.filename}` : undefined;
    return this.service.create(user.id, dto, screenshotPath);
  }

  @UseGuards(RolesGuard)
  @Admin()
  @Get('admin')
  findAllForAdmin(@Query('status') status?: string) {
    return this.service.findAllForAdmin(status);
  }

  @UseGuards(RolesGuard)
  @Admin()
  @Patch(':id/status')
  updateStatus(@Param('id') id: string, @Body() dto: UpdateStatusDto) {
    return this.service.updateStatus(id, dto);
  }
}
```

- [ ] **创建 roles.decorator.ts**:

```typescript
import { SetMetadata } from '@nestjs/common';
import { ADMIN_ROLE_KEY } from './guards/roles.guard';

export const Admin = () => SetMetadata(ADMIN_ROLE_KEY, true);
```

要创建这个文件：`apps/api/src/auth/decorators/roles.decorator.ts`

- [ ] **bug-reports.module.ts**:

```typescript
import { Module } from '@nestjs/common';
import { BugReportsService } from './bug-reports.service';
import { BugReportsController } from './bug-reports.controller';

@Module({
  providers: [BugReportsService],
  controllers: [BugReportsController],
})
export class BugReportsModule {}
```

- [ ] **app.module.ts**: 添加 BugReportsModule 和 ServeStaticModule：

```typescript
import { ServeStaticModule } from '@nestjs/serve-static';
import { join } from 'path';

@Module({
  imports: [
    // ... 现有模块
    BugReportsModule,
    ServeStaticModule.forRoot({
      rootPath: join(__dirname, '..', 'uploads'),
      serveRoot: '/uploads',
    }),
  ],
})
```

需要安装 `@nestjs/serve-static`：

```bash
cd apps/api
pnpm add @nestjs/serve-static
```

- [ ] 创建上传目录：`apps/api/uploads/bug-reports/.gitkeep`

- [ ] **docker-compose.dev.yml / docker-compose.yml**: 添加 uploads 卷映射：

```yaml
volumes:
  - ./apps/api/uploads:/app/apps/api/uploads
```

### Task 6: 前端 BugReportsPage 组件

**Files:**
- Create: `apps/web/src/pages/BugReportsPage.tsx`

- [ ] 创建 BugReportsPage 组件：

```tsx
import { useState, useEffect, useRef } from 'react';
import { useAuthStore, User } from '../stores/auth.store';
import { api } from '../lib/api';

interface BugReport {
  id: string;
  title: string;
  description: string;
  screenshot: string | null;
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'WONT_FIX';
  createdAt: string;
  user: { id: string; username: string };
}

function isAdmin(user: User | null): boolean {
  return (user as any)?.role === 'ADMIN';
}

const STATUS_LABELS: Record<string, string> = {
  OPEN: '待处理',
  IN_PROGRESS: '处理中',
  RESOLVED: '已修复',
  WONT_FIX: '忽略',
};

const STATUS_COLORS: Record<string, string> = {
  OPEN: 'bg-yellow-100 text-yellow-800',
  IN_PROGRESS: 'bg-blue-100 text-blue-800',
  RESOLVED: 'bg-green-100 text-green-800',
  WONT_FIX: 'bg-gray-100 text-gray-500',
};

export default function BugReportsPage() {
  const { user } = useAuthStore();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  // Admin state
  const [reports, setReports] = useState<BugReport[]>([]);
  const [filter, setFilter] = useState('');
  const [loadingReports, setLoadingReports] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !description.trim()) return;
    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('title', title);
      formData.append('description', description);
      if (file) formData.append('screenshot', file);
      const API_BASE = (import.meta as any).env?.VITE_API_BASE_URL || '/api';
      const token = localStorage.getItem('mymenu.token');
      const res = await fetch(`${API_BASE}/bug-reports`, {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: formData,
      });
      if (!res.ok) throw new Error('提交失败');
      setTitle('');
      setDescription('');
      setFile(null);
      setPreview(null);
      setDone(true);
      if (isAdmin(user)) loadReports();
    } catch (e: any) {
      alert(e.message || '提交失败');
    } finally {
      setSubmitting(false);
    }
  }

  async function loadReports() {
    setLoadingReports(true);
    try {
      const url = filter ? `/bug-reports/admin?status=${filter}` : '/bug-reports/admin';
      const data = await api.get<BugReport[]>(url);
      setReports(data);
    } catch { /* ignore */ }
    setLoadingReports(false);
  }

  async function updateStatus(id: string, status: string) {
    try {
      await api.patch(`/bug-reports/${id}/status`, { status });
      loadReports();
    } catch { alert('更新失败'); }
  }

  useEffect(() => {
    if (isAdmin(user)) loadReports();
  }, [user, filter]);

  useEffect(() => {
    if (!file) { setPreview(null); return; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  return (
    <div className="max-w-2xl mx-auto px-4 pt-6 pb-12">
      <h1 className="text-xl font-semibold text-primary-800 mb-6">Bug 反馈</h1>

      {done ? (
        <div className="bg-green-50 border border-green-200 rounded-xl p-6 text-center">
          <p className="text-green-800 font-medium mb-2">感谢你的反馈！</p>
          <p className="text-green-600 text-sm mb-4">我们会尽快处理。</p>
          <button
            onClick={() => setDone(false)}
            className="text-[#0071e3] hover:underline text-sm"
          >
            再提交一条
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4 mb-8">
          <div>
            <label className="block text-sm font-medium text-primary-700 mb-1">标题</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={200}
              placeholder="简述遇到的问题..."
              className="w-full rounded-xl border border-primary-200 px-4 py-2.5 text-sm outline-none focus:border-[#0071e3] transition-colors"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-primary-700 mb-1">描述</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={2000}
              rows={4}
              placeholder="详细描述操作步骤、期望结果和实际结果..."
              className="w-full rounded-xl border border-primary-200 px-4 py-2.5 text-sm outline-none focus:border-[#0071e3] transition-colors resize-y"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-primary-700 mb-1">截图（可选）</label>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="hidden"
            />
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-4 py-2 rounded-xl border border-primary-200 text-sm text-primary-600 hover:bg-primary-50 transition-colors"
              >
                选择图片
              </button>
              {file && (
                <span className="text-sm text-primary-500">{file.name}</span>
              )}
            </div>
            {preview && (
              <div className="mt-2">
                <img src={preview} alt="预览" className="max-h-40 rounded-lg border border-primary-200" />
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-xl bg-[#0071e3] text-white text-sm font-medium hover:bg-[#0077ed] disabled:opacity-50 transition-colors"
          >
            {submitting ? '提交中...' : '提交反馈'}
          </button>
        </form>
      )}

      {isAdmin(user) && (
        <div>
          <h2 className="text-lg font-semibold text-primary-800 mb-4">所有反馈</h2>

          <div className="flex gap-2 mb-4 flex-wrap">
            {['', 'OPEN', 'IN_PROGRESS', 'RESOLVED', 'WONT_FIX'].map((s) => (
              <button
                key={s}
                onClick={() => setFilter(s)}
                className={`px-3 py-1 rounded-lg text-xs transition-colors ${
                  filter === s
                    ? 'bg-[#0071e3] text-white'
                    : 'bg-primary-50 text-primary-600 hover:bg-primary-100'
                }`}
              >
                {s ? STATUS_LABELS[s] : '全部'}
              </button>
            ))}
          </div>

          {loadingReports ? (
            <p className="text-primary-400 text-sm">加载中...</p>
          ) : reports.length === 0 ? (
            <p className="text-primary-400 text-sm">暂无反馈</p>
          ) : (
            <div className="space-y-3">
              {reports.map((r) => (
                <div key={r.id} className="border border-primary-100 rounded-xl p-4">
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <h3 className="font-medium text-primary-800">{r.title}</h3>
                      <p className="text-xs text-primary-400 mt-0.5">
                        {r.user.username} · {new Date(r.createdAt).toLocaleDateString('zh-CN')}
                      </p>
                    </div>
                    <span className={`text-xs px-2 py-0.5 rounded-full ${STATUS_COLORS[r.status]}`}>
                      {STATUS_LABELS[r.status]}
                    </span>
                  </div>
                  <p className="text-sm text-primary-600 whitespace-pre-wrap">{r.description}</p>
                  {r.screenshot && (
                    <a
                      href={`${(import.meta as any).env?.VITE_API_BASE_URL || '/api'}/../${r.screenshot}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-block mt-2 text-xs text-[#0071e3] hover:underline"
                    >
                      查看截图 ↗
                    </a>
                  )}
                  <div className="mt-3 flex gap-2">
                    {['OPEN', 'IN_PROGRESS', 'RESOLVED', 'WONT_FIX'].filter((s) => s !== r.status).map((s) => (
                      <button
                        key={s}
                        onClick={() => updateStatus(r.id, s)}
                        className="text-xs px-2 py-1 rounded-lg bg-primary-50 text-primary-600 hover:bg-primary-100 transition-colors"
                      >
                        标记为{STATUS_LABELS[s]}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
```

### Task 7: 前端 — 路由 + 侧边栏 + AuthStore

**Files:**
- Modify: `apps/web/src/App.tsx`
- Modify: `apps/web/src/components/SideMenu.tsx`
- Modify: `apps/web/src/stores/auth.store.ts`

- [ ] **App.tsx**: 添加路由：

```tsx
import BugReportsPage from './pages/BugReportsPage';

// 在 Routes 内添加：
<Route path="/bug-reports" element={<ProtectedRoute><BugReportsPage /></ProtectedRoute>} />
```

- [ ] **SideMenu.tsx**: 添加页签：

```typescript
const menuItems = [
  // ... 现有
  { label: 'Bug 反馈', path: '/bug-reports' },
];
```

- [ ] **auth.store.ts**: User 接口添加 role：

```typescript
export interface User {
  id: string;
  username: string;
  role?: string;  // 可选，兼容旧 token
}
```

### Task 8: 杂项 — gitignore, uploads 目录

**Files:**
- Modify: `.gitignore`
- Create: `apps/api/uploads/bug-reports/.gitkeep`

- [ ] **.gitignore** 添加：

```
uploads/
```

- [ ] 创建 `apps/api/uploads/bug-reports/` 目录和 `.gitkeep`

### Task 9: 构建并验证

- [ ] 安装新依赖：

```bash
docker compose exec api pnpm add @nestjs/serve-static
```

- [ ] 重建并重启：

```bash
docker compose restart api
docker compose restart web
```

- [ ] 验证：登录 admin / changeme，进入 Bug 反馈页，确认看到管理员视图

### Task 10: 提交

- [ ] 提交所有更改：

```bash
git add .
git commit -m "feat: add bug report submission and admin review system"
```
