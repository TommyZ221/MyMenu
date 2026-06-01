# P3：打磨（3-5 天）

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task.

**目标：** 基础调料、种子数据、生产部署、文档完善

**阶段验证：** `docker compose -f docker-compose.prod.yml up` 成功，新部署包含示例数据

---

## Task P3.1: 基础调料后端 API

**Files:**
- Create: `apps/api/src/pantry/{pantry.module.ts,pantry.controller.ts,pantry.service.ts,dto/add-pantry.dto.ts}`, `apps/api/test/pantry.e2e-spec.ts`, 修改 `apps/api/src/app.module.ts`

- [ ] **Step 1: 创建 DTO**

`apps/api/src/pantry/dto/add-pantry.dto.ts`:
```typescript
import { IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class AddPantryDto {
  @ApiProperty() @IsUUID() ingredientId!: string;
}
```

- [ ] **Step 2: 创建 pantry.service.ts**

```typescript
import { Injectable, ConflictException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PantryService {
  constructor(private prisma: PrismaService) {}

  async findAll(userId: string) {
    return this.prisma.pantryItem.findMany({
      where: { userId },
      include: { ingredient: true },
      orderBy: { ingredient: { name: 'asc' } },
    });
  }

  async add(userId: string, ingredientId: string) {
    // 校验食材存在
    const ing = await this.prisma.ingredient.findUnique({ where: { id: ingredientId } });
    if (!ing) throw new NotFoundException('食材不存在');
    // 查重
    const existing = await this.prisma.pantryItem.findUnique({
      where: { userId_ingredientId: { userId, ingredientId } },
    });
    if (existing) throw new ConflictException('该食材已在调料库中');
    return this.prisma.pantryItem.create({ data: { userId, ingredientId }, include: { ingredient: true } });
  }

  async remove(userId: string, ingredientId: string) {
    await this.prisma.pantryItem.deleteMany({ where: { userId, ingredientId } });
    return { message: '已删除' };
  }

  /** 首次启动时为用户预置默认调料 */
  async seedDefaults(userId: string) {
    const defaults = ['盐', '生抽', '老抽', '糖', '料酒', '醋', '食用油', '鸡精'];
    for (const name of defaults) {
      let ing = await this.prisma.ingredient.findUnique({ where: { name } });
      if (!ing) ing = await this.prisma.ingredient.create({ data: { name, category: '调料' } });
      const exists = await this.prisma.pantryItem.findUnique({
        where: { userId_ingredientId: { userId, ingredientId: ing.id } },
      });
      if (!exists) await this.prisma.pantryItem.create({ data: { userId, ingredientId: ing.id } });
    }
  }
}
```

- [ ] **Step 3: 创建 pantry.controller.ts**

```typescript
import { Body, Controller, Delete, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PantryService } from './pantry.service';
import { AddPantryDto } from './dto/add-pantry.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@ApiTags('pantry') @ApiBearerAuth() @UseGuards(JwtAuthGuard)
@Controller('pantry')
export class PantryController {
  constructor(private service: PantryService) {}
  @Get() findAll(@CurrentUser() u: { userId: string }) { return this.service.findAll(u.userId); }
  @Post() add(@CurrentUser() u: { userId: string }, @Body() dto: AddPantryDto) { return this.service.add(u.userId, dto.ingredientId); }
  @Delete(':ingredientId') remove(@CurrentUser() u: { userId: string }, @Param('ingredientId') id: string) { return this.service.remove(u.userId, id); }
}
```

- [ ] **Step 4: 创建 pantry.module.ts**

```typescript
import { Module } from '@nestjs/common';
import { PantryService } from './pantry.service';
import { PantryController } from './pantry.controller';
@Module({ controllers: [PantryController], providers: [PantryService], exports: [PantryService] })
export class PantryModule {}
```

- [ ] **Step 5: 在 app.module.ts 注册；注册时调用 seedDefaults**

修改 `apps/api/src/auth/auth.service.ts` 的 `register` 方法，在创建用户后调用：
```typescript
// 在 register 方法末尾
const pantryService = ... // 通过 ModuleRef 注入更佳
// 简化：直接在 service 里写
```

更简洁做法：在 `auth.service.ts` 的 `register` 中直接调用 PantryService：
```typescript
import { PantryService } from '../pantry/pantry.service';

// 在 register 末尾：
const pantry = new PantryService(this.prisma);
await pantry.seedDefaults(user.id);
```

或在 `UsersService.create` hook 中做。**最简单：直接在 AuthService 注入 PantryService**。

修改 `apps/api/src/auth/auth.module.ts` 添加 PantryModule imports：
```typescript
import { PantryModule } from '../pantry/pantry.module';
// ...
imports: [..., PantryModule],
```

修改 `apps/api/src/auth/auth.service.ts`:
```typescript
import { PantryService } from '../pantry/pantry.service';
// 注入
constructor(private prisma: PrismaService, private jwt: JwtService, private pantry: PantryService) {}

// 在 register 末尾 user 创建后：
await this.pantry.seedDefaults(user.id);
```

- [ ] **Step 6: 创建 e2e 测试**

`apps/api/test/pantry.e2e-spec.ts`:
```typescript
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';

describe('Pantry (e2e)', () => {
  let app: INestApplication; let token: string; let ingredientId: string;

  beforeAll(async () => {
    const m = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = m.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();
    const auth = await request(app.getHttpServer()).post('/api/auth/register')
      .send({ email: `p-${Date.now()}@test.com`, password: 'password123', name: 'P' });
    token = auth.body.token;

    // 默认应有 8 种调料
    const list = await request(app.getHttpServer()).get('/api/pantry')
      .set('Authorization', `Bearer ${token}`).expect(200);
    expect(list.body.length).toBe(8);
    ingredientId = list.body[0].ingredient.id;
  });
  afterAll(async () => { await app.close(); });

  it('GET - 列表', async () => {
    const res = await request(app.getHttpServer()).get('/api/pantry')
      .set('Authorization', `Bearer ${token}`).expect(200);
    expect(res.body.length).toBe(8);
  });

  it('POST - 添加', async () => {
    const newIng = await request(app.getHttpServer()).post('/api/ingredients')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: `测试调料-${Date.now()}`, category: '调料' }).expect(201);
    const res = await request(app.getHttpServer()).post('/api/pantry')
      .set('Authorization', `Bearer ${token}`)
      .send({ ingredientId: newIng.body.id }).expect(201);
    expect(res.body.ingredient.id).toBe(newIng.body.id);
  });

  it('DELETE - 删除', async () => {
    await request(app.getHttpServer()).delete(`/api/pantry/${ingredientId}`)
      .set('Authorization', `Bearer ${token}`).expect(200);
  });
});
```

- [ ] **Step 7: 运行 + 提交**

```bash
docker compose -f docker-compose.dev.yml run --rm api pnpm test:e2e
git add apps/api/src/pantry/ apps/api/test/pantry.e2e-spec.ts apps/api/src/app.module.ts apps/api/src/auth/
git commit -m "feat(pantry): add pantry API with default seeding on user register"
```

---

## Task P3.2: 基础调料前端页面

**Files:**
- Create: `apps/web/src/lib/pantry.ts`, `apps/web/src/pages/PantryPage.tsx`, 修改 `apps/web/src/router.tsx`

- [ ] **Step 1: 创建 src/lib/pantry.ts**

```typescript
import { api } from './api';
import type { Ingredient } from '@mymenu/shared-types';

export interface PantryItem { id: string; ingredient: Ingredient; }

export async function fetchPantry(): Promise<PantryItem[]> {
  const { data } = await api.get('/pantry'); return data;
}
export async function addPantry(ingredientId: string): Promise<PantryItem> {
  const { data } = await api.post('/pantry', { ingredientId }); return data;
}
export async function removePantry(ingredientId: string): Promise<void> {
  await api.delete(`/pantry/${ingredientId}`);
}
```

- [ ] **Step 2: 创建 PantryPage.tsx**

```typescript
import { useEffect, useState } from 'react';
import { fetchPantry, removePantry } from '@/lib/pantry';
import { fetchIngredients } from '@/lib/ingredients';
import type { Ingredient } from '@mymenu/shared-types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Trash2, Plus } from 'lucide-react';
import { getErrorMessage } from '@/lib/api';

export default function PantryPage() {
  const [pantry, setPantry] = useState<any[]>([]);
  const [newName, setNewName] = useState('');
  const [error, setError] = useState('');

  useEffect(() => { load(); }, []);
  async function load() { setPantry(await fetchPantry()); }

  async function onAdd() {
    if (!newName.trim()) return;
    setError('');
    try {
      let ings: Ingredient[] = await fetchIngredients(newName);
      let ing = ings.find((i) => i.name === newName);
      if (!ing) {
        ing = await (await fetch('/api/ingredients', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${(window as any).token}` },
          body: JSON.stringify({ name: newName, category: '调料' }),
        })).json();
      }
      await addPantry(ing!.id);
      setNewName('');
      await load();
    } catch (e) { setError(getErrorMessage(e)); }
  }

  async function onRemove(ingredientId: string) { await removePantry(ingredientId); await load(); }

  return (
    <div className="space-y-6 max-w-3xl">
      <h1 className="text-3xl font-bold">基础调料</h1>
      <p className="text-sm text-muted-foreground">
        这些食材默认"家里有"，不会出现在采购清单中。
      </p>

      <Card>
        <CardContent className="p-4 flex gap-2">
          <Input placeholder="新调料名（如 蚝油）" value={newName} onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && onAdd()} />
          <Button onClick={onAdd}><Plus className="w-4 h-4 mr-1" /> 添加</Button>
        </CardContent>
      </Card>

      {error && <p className="text-sm text-destructive">{error}</p>}

      <Card>
        <CardHeader><CardTitle>调料库（{pantry.length} 项）</CardTitle></CardHeader>
        <CardContent>
          <div className="divide-y">
            {pantry.map((p) => (
              <div key={p.id} className="py-2 flex justify-between items-center">
                <div>
                  <span className="font-medium">{p.ingredient.name}</span>
                  <span className="text-xs text-muted-foreground ml-2">{p.ingredient.category}</span>
                </div>
                <Button size="sm" variant="ghost" onClick={() => onRemove(p.ingredient.id)}>
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
```

> ⚠️ 上面的 onAdd 用 fetch 直接调用是简化写法；正式实现应通过 lib/ingredients.ts 的 createIngredient 包装。

- [ ] **Step 3: 修改 router.tsx**

```typescript
{ path: 'settings/pantry', element: <PantryPage /> },
```

- [ ] **Step 4: 提交**

```bash
git add apps/web/src/
git commit -m "feat(web): add pantry management page"
```

---

## Task P3.3: 种子数据（首次启动自动加载示例菜谱 + 配置）

**Files:**
- Create: `apps/api/prisma/seed.ts`, 修改 `apps/api/package.json` 添加 prisma seed 配置

> 种子仅在 **生产环境首次启动** 时执行。开发环境不需要（用户自己加）。

- [ ] **Step 1: 创建 prisma/seed.ts**

```typescript
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 开始种子...');

  // 1. 创建示例用户
  const passwordHash = await bcrypt.hash('demo123456', 10);
  const demoUser = await prisma.user.upsert({
    where: { email: 'demo@mymenu.local' },
    update: {},
    create: { email: 'demo@mymenu.local', passwordHash, name: '示例用户' },
  });
  console.log(`✅ 用户: ${demoUser.email}`);

  // 2. 预置调料
  const staples = ['盐', '生抽', '老抽', '糖', '料酒', '醋', '食用油', '鸡精'];
  for (const name of staples) {
    const ing = await prisma.ingredient.upsert({
      where: { name }, update: {},
      create: { name, category: '调料' },
    });
    await prisma.pantryItem.upsert({
      where: { userId_ingredientId: { userId: demoUser.id, ingredientId: ing.id } },
      update: {}, create: { userId: demoUser.id, ingredientId: ing.id },
    });
  }
  console.log(`✅ 调料: ${staples.length} 项`);

  // 3. 创建食材
  const ingredientDefs = [
    { name: '鸡蛋', category: '肉禽' }, { name: '番茄', category: '蔬菜' },
    { name: '葱', category: '蔬菜' }, { name: '五花肉', category: '肉禽' },
    { name: '白菜', category: '蔬菜' }, { name: '紫菜', category: '其他' },
    { name: '豆腐', category: '豆制品' }, { name: '黄瓜', category: '蔬菜' },
    { name: '蒜', category: '蔬菜' }, { name: '姜', category: '蔬菜' },
  ];
  const ingMap: Record<string, any> = {};
  for (const d of ingredientDefs) {
    const ing = await prisma.ingredient.upsert({
      where: { name: d.name }, update: {}, create: d,
    });
    ingMap[d.name] = ing;
  }
  console.log(`✅ 食材: ${ingredientDefs.length} 项`);

  // 4. 创建示例菜谱
  const recipes = [
    {
      name: '番茄炒蛋', dishType: 'SMALL_MEAT', difficulty: 'EASY', durationMin: 10, cuisine: '家常',
      ingredients: [
        { name: '鸡蛋', quantity: 3, unit: '个' },
        { name: '番茄', quantity: 2, unit: '个' },
        { name: '葱', quantity: 1, unit: '根' },
      ],
      steps: ['番茄划十字，热水烫 30 秒剥皮切块', '鸡蛋打散加少许盐', '热锅冷油，炒蛋至凝固盛出', '锅中加油，炒番茄出汁', '加盐糖调味，倒回鸡蛋翻匀出锅'],
    },
    {
      name: '清炒白菜', dishType: 'VEG', difficulty: 'EASY', durationMin: 8, cuisine: '家常',
      ingredients: [{ name: '白菜', quantity: 1, unit: '颗' }, { name: '蒜', quantity: 3, unit: '瓣' }],
      steps: ['白菜洗净切段', '蒜切片', '热油爆香蒜片', '下白菜翻炒至断生', '加盐调味出锅'],
    },
    {
      name: '紫菜蛋花汤', dishType: 'SOUP', difficulty: 'EASY', durationMin: 8, cuisine: '家常',
      ingredients: [
        { name: '紫菜', quantity: 1, unit: '包' }, { name: '鸡蛋', quantity: 1, unit: '个' },
      ],
      steps: ['水烧开', '下紫菜煮 2 分钟', '淋入蛋液', '加盐调味出锅'],
    },
    {
      name: '红烧肉', dishType: 'MEAT', difficulty: 'HARD', durationMin: 60, cuisine: '家常',
      ingredients: [
        { name: '五花肉', quantity: 500, unit: 'g' }, { name: '葱', quantity: 2, unit: '根' },
        { name: '姜', quantity: 3, unit: '片' },
      ],
      steps: ['五花肉切块焯水', '锅中放少许油，下冰糖炒糖色', '下肉块翻炒上色', '加葱姜、料酒、生抽、老抽', '加水没过肉，大火烧开转小火炖 50 分钟', '大火收汁出锅'],
    },
    {
      name: '麻婆豆腐', dishType: 'SMALL_MEAT', difficulty: 'MEDIUM', durationMin: 20, cuisine: '川菜',
      ingredients: [
        { name: '豆腐', quantity: 1, unit: '盒' }, { name: '葱', quantity: 1, unit: '根' },
      ],
      steps: ['豆腐切丁焯水', '热油爆香葱姜蒜', '下豆瓣酱炒出红油', '加少量水烧开', '下豆腐煮 5 分钟', '勾芡出锅'],
    },
    {
      name: '凉拌黄瓜', dishType: 'COLD', difficulty: 'EASY', durationMin: 5, cuisine: '家常',
      ingredients: [{ name: '黄瓜', quantity: 2, unit: '根' }, { name: '蒜', quantity: 2, unit: '瓣' }],
      steps: ['黄瓜拍碎切段', '蒜切末', '加盐、醋、生抽、香油拌匀'],
    },
  ];
  for (const r of recipes) {
    const exists = await prisma.recipe.findFirst({ where: { userId: demoUser.id, name: r.name } });
    if (exists) continue;
    await prisma.recipe.create({
      data: {
        userId: demoUser.id, name: r.name, dishType: r.dishType as any,
        difficulty: r.difficulty as any, durationMin: r.durationMin, cuisine: r.cuisine,
        ingredients: { create: r.ingredients.map((i) => ({
          ingredientId: ingMap[i.name].id, quantity: i.quantity, unit: i.unit,
        })) },
        steps: { create: r.steps.map((desc, idx) => ({ order: idx + 1, description: desc })) },
      },
    });
  }
  console.log(`✅ 菜谱: ${recipes.length} 道`);

  // 5. 创建示例配置
  const configs = [
    { name: '工作日快手菜', isDefault: false, rules: [{ type: 'SMALL_MEAT', difficultyMax: 'EASY', durationMax: 15 }, { type: 'VEG', durationMax: 10 }] },
    { name: '周末大餐', isDefault: true, rules: [{ type: 'MEAT' }, { type: 'SMALL_MEAT' }, { type: 'VEG' }, { type: 'SOUP' }] },
    { name: '宴客 6 菜', isDefault: false, rules: [{ type: 'MEAT' }, { type: 'MEAT' }, { type: 'SMALL_MEAT' }, { type: 'SMALL_MEAT' }, { type: 'VEG' }, { type: 'COLD' }] },
  ];
  for (const c of configs) {
    const exists = await prisma.menuConfig.findFirst({ where: { userId: demoUser.id, name: c.name } });
    if (exists) continue;
    await prisma.menuConfig.create({ data: { userId: demoUser.id, ...c, rules: c.rules as any } });
  }
  console.log(`✅ 配置: ${configs.length} 套`);

  console.log('🎉 种子完成！示例账号: demo@mymenu.local / demo123456');
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
```

- [ ] **Step 2: 在 apps/api/package.json 添加 prisma seed 配置**

```json
{
  "prisma": {
    "seed": "ts-node prisma/seed.ts"
  }
}
```

- [ ] **Step 3: 测试 seed**

```bash
docker compose -f docker-compose.dev.yml exec api pnpm prisma db seed
```

预期：日志显示 4 个 ✅ 行

- [ ] **Step 4: 提交**

```bash
git add apps/api/prisma/seed.ts apps/api/package.json
git commit -m "feat(api): add seed data for demo user with sample recipes and configs"
```

---

## Task P3.4: Docker 生产环境配置

**Files:**
- Create: `docker/api.Dockerfile`, `docker/web.Dockerfile`, `docker-compose.prod.yml`, `scripts/{backup,restore}.sh`

- [ ] **Step 1: 创建 docker/api.Dockerfile（多阶段构建）**

```dockerfile
# ---- 构建阶段 ----
FROM node:20-alpine AS builder
WORKDIR /app
RUN apk add --no-cache openssl
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate

COPY pnpm-workspace.yaml package.json pnpm-lock.yaml* .npmrc ./
COPY packages/shared-types/package.json ./packages/shared-types/
COPY apps/api/package.json ./apps/api/

RUN pnpm install --frozen-lockfile

COPY packages/shared-types ./packages/shared-types
COPY apps/api ./apps/api

RUN pnpm --filter @mymenu/api build

# ---- 运行阶段 ----
FROM node:20-alpine
RUN apk add --no-cache openssl dumb-init
WORKDIR /app

RUN corepack enable && corepack prepare pnpm@9.15.0 --activate

ENV NODE_ENV=production

COPY pnpm-workspace.yaml package.json pnpm-lock.yaml* .npmrc ./
COPY packages/shared-types/package.json ./packages/shared-types/
COPY apps/api/package.json ./apps/api/

RUN pnpm install --frozen-lockfile --prod

COPY --from=builder /app/packages/shared-types/dist ./packages/shared-types/dist
COPY packages/shared-types/package.json ./packages/shared-types/
COPY --from=builder /app/apps/api/dist ./apps/api/dist
COPY apps/api/package.json ./apps/api/
COPY --from=builder /app/apps/api/prisma ./apps/api/prisma

WORKDIR /app/apps/api

EXPOSE 3000

ENTRYPOINT ["dumb-init", "--"]
CMD ["sh", "-c", "pnpm prisma migrate deploy && pnpm prisma db seed && node dist/main.js"]
```

- [ ] **Step 2: 创建 docker/web.Dockerfile**

```dockerfile
# ---- 构建阶段 ----
FROM node:20-alpine AS builder
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate

COPY pnpm-workspace.yaml package.json pnpm-lock.yaml* .npmrc ./
COPY packages/shared-types/package.json ./packages/shared-types/
COPY apps/web/package.json ./apps/web/

RUN pnpm install --frozen-lockfile

COPY packages/shared-types ./packages/shared-types
COPY apps/web ./apps/web

RUN pnpm --filter @mymenu/web build

# ---- 运行阶段 ----
FROM nginx:alpine
COPY --from=builder /app/apps/web/dist /usr/share/nginx/html
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
```

- [ ] **Step 3: 创建 docker/nginx.conf**

```nginx
server {
  listen 80;
  server_name _;
  root /usr/share/nginx/html;
  index index.html;

  # 前端 SPA
  location / {
    try_files $uri $uri/ /index.html;
  }

  # 反向代理后端 API
  location /api/ {
    proxy_pass http://api:3000;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
  }
}
```

- [ ] **Step 4: 创建 docker-compose.prod.yml**

```yaml
version: '3.8'

services:
  postgres:
    image: postgres:15-alpine
    restart: always
    environment:
      POSTGRES_USER: ${POSTGRES_USER}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
      POSTGRES_DB: ${POSTGRES_DB}
    volumes:
      - postgres-data:/var/lib/postgresql/data
      - ./docker/postgres-init:/docker-entrypoint-initdb.d
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${POSTGRES_USER}"]
      interval: 10s
      timeout: 5s
      retries: 5
    # 生产环境不暴露端口到主机

  api:
    build:
      context: .
      dockerfile: docker/api.Dockerfile
    restart: always
    environment:
      NODE_ENV: production
      DATABASE_URL: postgresql://${POSTGRES_USER}:${POSTGRES_PASSWORD}@postgres:5432/${POSTGRES_DB}?schema=public
      JWT_SECRET: ${JWT_SECRET}
      JWT_EXPIRES_IN: ${JWT_EXPIRES_IN:-7d}
      PORT: 3000
    depends_on:
      postgres: { condition: service_healthy }
    networks: [internal]

  web:
    build:
      context: .
      dockerfile: docker/web.Dockerfile
    restart: always
    ports:
      - "80:80"
      - "443:443"  # 如需 HTTPS，挂载证书
    depends_on: [api]
    networks: [internal, external]

volumes:
  postgres-data:
    driver: local

networks:
  internal:
    driver: bridge
  external:
    driver: bridge
```

- [ ] **Step 5: 创建 scripts/backup.sh**

```bash
#!/bin/bash
set -e
BACKUP_DIR="/backup"
mkdir -p "$BACKUP_DIR"
DATE=$(date +%Y%m%d_%H%M%S)
FILENAME="mymenu-$DATE.sql.gz"

docker compose -f /opt/mymenu/docker-compose.prod.yml exec -T postgres \
  pg_dump -U ${POSTGRES_USER:-postgres} ${POSTGRES_DB:-mymenu} | gzip > "$BACKUP_DIR/$FILENAME"

echo "✅ 备份完成: $FILENAME"

# 保留 30 天
find "$BACKUP_DIR" -name "mymenu-*.sql.gz" -mtime +30 -delete

# 可选：上传到 OSS
# aliyun oss cp "$BACKUP_DIR/$FILENAME" oss://your-bucket/mymenu/
```

```bash
chmod +x scripts/backup.sh scripts/restore.sh
```

- [ ] **Step 6: 创建 scripts/restore.sh**

```bash
#!/bin/bash
set -e
if [ -z "$1" ]; then
  echo "用法: ./scripts/restore.sh <backup-file>"
  echo "示例: ./scripts/restore.sh /backup/mymenu-20260601_030000.sql.gz"
  exit 1
fi

BACKUP_FILE="$1"
echo "⚠️  即将从 $BACKUP_FILE 恢复数据库"
read -p "确认? (yes/no) " confirm
if [ "$confirm" != "yes" ]; then exit 0; fi

gunzip -c "$BACKUP_FILE" | docker compose -f /opt/mymenu/docker-compose.prod.yml exec -T postgres \
  psql -U ${POSTGRES_USER:-postgres} ${POSTGRES_DB:-mymenu}

echo "✅ 恢复完成"
```

- [ ] **Step 7: 提交**

```bash
git add docker/ docker-compose.prod.yml scripts/
git commit -m "chore: add production Docker config and backup/restore scripts"
```

---

## Task P3.5: 完整 README

**Files:**
- Create: `README.md`

- [ ] **Step 1: 创建 README.md**

```markdown
# 🍳 MyMenu

> 不再为"今天吃什么"发愁的 Web 应用

管理个人菜谱 → 一键生成可配置菜单 → 自动汇总采购清单。

## ✨ 核心功能

- 📖 **菜谱库**：详细记录食材、步骤、分类
- 📅 **菜单生成**：按配置（菜品数+类型约束）智能生成
- 🛒 **采购清单**：自动合并食材、过滤基础调料
- 🔐 **多用户**：每人有独立菜谱库
- 📱 **响应式**：桌面和移动端均可用

## 🚀 快速开始

### 本地开发（Windows / macOS / Linux）

要求：Docker Desktop + Node.js 20+

```bash
git clone <repo> mymenu && cd mymenu
pnpm install  # 首次安装依赖
docker compose -f docker-compose.dev.yml up --build
# 访问 http://localhost:5173
```

首次启动后，访问应用并**注册**第一个账号。系统会自动为你预置 8 种基础调料。

### 生产部署（Linux VM）

要求：Docker + Docker Compose

```bash
# 1. 克隆代码
git clone <repo> /opt/mymenu && cd /opt/mymenu

# 2. 配置环境变量
cp .env.example .env
vim .env  # 修改 POSTGRES_PASSWORD、JWT_SECRET

# 3. 启动
docker compose -f docker-compose.prod.yml up -d --build

# 4. 访问
# http://your-server-ip
# 默认示例账号: demo@mymenu.local / demo123456（首次启动自动创建）
```

## 📖 文档

- [设计文档](docs/superpowers/specs/2026-06-01-mymenu-design.md)
- [实施计划](docs/superpowers/plans/README.md)

## 🛠️ 技术栈

- **前端**：React 18 + Vite + TailwindCSS + shadcn/ui + Zustand + React Router
- **后端**：NestJS 10 + Prisma 5 + PostgreSQL 15 + JWT
- **工具**：pnpm workspaces + Docker + TypeScript 5

## 📁 目录结构

```
MyMenu/
├── apps/
│   ├── api/          # NestJS 后端
│   └── web/          # React 前端
├── packages/
│   └── shared-types/ # 共享 TS 类型
├── docker/           # Docker 配置
├── scripts/          # 备份/恢复脚本
└── docs/             # 文档
```

## 🧪 测试

```bash
# 后端单元测试（核心算法）
docker compose exec api pnpm test

# 后端 e2e 测试
docker compose run --rm api pnpm test:e2e
```

## 🔧 常用命令

```bash
# 数据库迁移（开发）
docker compose exec api pnpm prisma migrate dev

# 数据库迁移（生产）
docker compose -f docker-compose.prod.yml exec api pnpm prisma migrate deploy

# 加载种子数据
docker compose exec api pnpm prisma db seed

# 查看数据
docker compose exec api pnpm prisma studio  # 访问 http://localhost:5555

# 数据备份
./scripts/backup.sh

# 数据恢复
./scripts/restore.sh /backup/mymenu-20260601_030000.sql.gz
```

## 🗺️ 路线图

- v1.0 (当前)：单人使用 + 个人菜谱 + 菜单生成 + 采购清单
- v1.1：菜谱 JSON 导入导出、菜谱图片
- v1.2：社区菜谱库
- v2.0：移动端 PWA、AI 菜谱推荐

## 📄 License

MIT
```

- [ ] **Step 2: 提交**

```bash
git add README.md
git commit -m "docs: add comprehensive README with quick start and deploy guide"
```

---

## Task P3.6: 端到端集成验证

- [ ] **Step 1: 清理开发环境**

```bash
docker compose -f docker-compose.dev.yml down -v
```

- [ ] **Step 2: 完整重启验证**

```bash
docker compose -f docker-compose.dev.yml up -d --build
docker compose -f docker-compose.dev.yml exec api pnpm prisma migrate deploy
docker compose -f docker-compose.dev.yml exec api pnpm prisma db seed
```

- [ ] **Step 3: 浏览器端到端验证清单**

- [ ] 访问 http://localhost:5173
- [ ] 用 demo@mymenu.local / demo123456 登录
- [ ] 看到 6 道示例菜谱
- [ ] 看到 3 套配置（含默认"周末大餐"）
- [ ] 调料库有 8 项
- [ ] 生成 7 天菜单成功
- [ ] 采购清单合并正确（鸡蛋 6 个 = 番茄炒蛋 3 + 紫菜蛋花汤 1 + 其他含蛋菜）
- [ ] 调料（盐、生抽等）不出现在采购清单

- [ ] **Step 4: 测试生产部署**

```bash
docker compose -f docker-compose.dev.yml down
cp .env.example .env
# 编辑 .env 设置 JWT_SECRET=生产强密钥
docker compose -f docker-compose.prod.yml up -d --build
# 访问 http://localhost（端口 80）
```

预期：也能完整跑通

- [ ] **Step 5: 提交（如果有任何修复）**

---

## ✅ P3 阶段完成检查

- [ ] `docker compose -f docker-compose.dev.yml up` 完整跑通
- [ ] 端到端流程：登录 demo → 看到示例数据 → 生成菜单 → 采购清单
- [ ] `docker compose -f docker-compose.prod.yml up -d --build` 成功
- [ ] 生产环境也能完整跑通
- [ ] `pnpm test` 和 `pnpm test:e2e` 全过
- [ ] README 清晰，新人 10 分钟内能上手

---

## 🎉 全部完成！

完成所有阶段后，**v1.0 MVP 即可发布**。下一步：

1. 把代码 push 到 GitHub / Gitee
2. 在云服务器（阿里云/腾讯云轻量）部署
3. 配置域名 + HTTPS（推荐 Caddy 自动证书）
4. 邀请家人朋友试用，收集反馈
5. 规划 v1.1（菜谱导入导出 / 图片）
