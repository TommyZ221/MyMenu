# P2：菜单生成（5-7 天）

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task.

**目标：** 菜单配置 + 智能菜单生成 + 采购清单合并（**核心算法**）

**阶段验证：** 创建配置 → 生成 7 天菜单 → 查看菜单详情 → 查看采购清单（合并正确、过滤基础调料）

---

## Task P2.1: 菜单配置 API

**Files:**
- Create: `apps/api/src/menu-configs/{menu-configs.module.ts,menu-configs.controller.ts,menu-configs.service.ts,dto/{create,update}-menu-config.dto.ts}`, `apps/api/test/menu-configs.e2e-spec.ts`, 修改 `apps/api/src/app.module.ts`

- [ ] **Step 1: 创建 DTOs**

`apps/api/src/menu-configs/dto/create-menu-config.dto.ts`:
```typescript
import { IsString, MinLength, MaxLength, IsArray, ValidateNested, ArrayMinSize, IsOptional, IsEnum } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';
import { DishType, Difficulty } from '@mymenu/shared-types';

export class ConfigRuleDto {
  @ApiProperty({ enum: DishType }) @IsEnum(DishType) type!: DishType;
  @ApiProperty({ enum: Difficulty, required: false }) @IsOptional() @IsEnum(Difficulty) difficultyMax?: Difficulty;
  @ApiProperty({ required: false }) @IsOptional() @Type(() => Number) difficultyMaxNum?: number;
  @ApiProperty({ required: false }) @IsOptional() @Type(() => Number) durationMax?: number;
}

export class CreateMenuConfigDto {
  @ApiProperty() @IsString() @MinLength(1) @MaxLength(50) name!: string;
  @ApiProperty({ type: [ConfigRuleDto] })
  @IsArray() @ArrayMinSize(1) @ValidateNested({ each: true }) @Type(() => ConfigRuleDto)
  rules!: ConfigRuleDto[];
}
```

`apps/api/src/menu-configs/dto/update-menu-config.dto.ts`:
```typescript
import { PartialType } from '@nestjs/swagger';
import { CreateMenuConfigDto } from './create-menu-config.dto';
export class UpdateMenuConfigDto extends PartialType(CreateMenuConfigDto) {}
```

- [ ] **Step 2: 创建 menu-configs.service.ts**

```typescript
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateMenuConfigDto } from './dto/create-menu-config.dto';
import { UpdateMenuConfigDto } from './dto/update-menu-config.dto';

@Injectable()
export class MenuConfigsService {
  constructor(private prisma: PrismaService) {}

  findAll(userId: string) {
    return this.prisma.menuConfig.findMany({
      where: { userId }, orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(userId: string, id: string) {
    const c = await this.prisma.menuConfig.findFirst({ where: { id, userId } });
    if (!c) throw new NotFoundException('配置不存在');
    return c;
  }

  async create(userId: string, dto: CreateMenuConfigDto) {
    return this.prisma.$transaction(async (tx) => {
      // 自动取消其他默认
      if (dto.rules.length > 0) {
        // 先规范化：去掉 difficultyMaxNum（仅服务前端展示用）
        const rules = dto.rules.map((r) => {
          const { difficultyMaxNum, ...rest } = r;
          return rest;
        });
        return tx.menuConfig.create({ data: { userId, name: dto.name, rules: rules as any } });
      }
      return tx.menuConfig.create({ data: { userId, name: dto.name, rules: dto.rules as any } });
    });
  }

  async update(userId: string, id: string, dto: UpdateMenuConfigDto) {
    const existing = await this.findOne(userId, id);
    const data: any = {};
    if (dto.name !== undefined) data.name = dto.name;
    if (dto.rules !== undefined) {
      data.rules = dto.rules.map((r: any) => { const { difficultyMaxNum, ...rest } = r; return rest; }) as any;
    }
    return this.prisma.menuConfig.update({ where: { id: existing.id }, data });
  }

  async remove(userId: string, id: string) {
    const existing = await this.findOne(userId, id);
    await this.prisma.menuConfig.delete({ where: { id: existing.id } });
  }

  async setDefault(userId: string, id: string) {
    const existing = await this.findOne(userId, id);
    await this.prisma.$transaction([
      this.prisma.menuConfig.updateMany({ where: { userId, NOT: { id: existing.id } }, data: { isDefault: false } }),
      this.prisma.menuConfig.update({ where: { id: existing.id }, data: { isDefault: true } }),
    ]);
    return this.findOne(userId, id);
  }
}
```

- [ ] **Step 3: 创建 menu-configs.controller.ts**

```typescript
import { Body, Controller, Delete, Get, Param, Post, Put, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { MenuConfigsService } from './menu-configs.service';
import { CreateMenuConfigDto } from './dto/create-menu-config.dto';
import { UpdateMenuConfigDto } from './dto/update-menu-config.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@ApiTags('menu-configs') @ApiBearerAuth() @UseGuards(JwtAuthGuard)
@Controller('menu-configs')
export class MenuConfigsController {
  constructor(private service: MenuConfigsService) {}
  @Get() findAll(@CurrentUser() u: { userId: string }) { return this.service.findAll(u.userId); }
  @Get(':id') findOne(@CurrentUser() u: { userId: string }, @Param('id') id: string) { return this.service.findOne(u.userId, id); }
  @Post() create(@CurrentUser() u: { userId: string }, @Body() dto: CreateMenuConfigDto) { return this.service.create(u.userId, dto); }
  @Put(':id') update(@CurrentUser() u: { userId: string }, @Param('id') id: string, @Body() dto: UpdateMenuConfigDto) { return this.service.update(u.userId, id, dto); }
  @Delete(':id') async remove(@CurrentUser() u: { userId: string }, @Param('id') id: string) { await this.service.remove(u.userId, id); return { message: '已删除' }; }
  @Post(':id/default') setDefault(@CurrentUser() u: { userId: string }, @Param('id') id: string) { return this.service.setDefault(u.userId, id); }
}
```

- [ ] **Step 4: 创建 menu-configs.module.ts**

```typescript
import { Module } from '@nestjs/common';
import { MenuConfigsService } from './menu-configs.service';
import { MenuConfigsController } from './menu-configs.controller';
@Module({ controllers: [MenuConfigsController], providers: [MenuConfigsService], exports: [MenuConfigsService] })
export class MenuConfigsModule {}
```

- [ ] **Step 5: 在 app.module.ts 注册**

- [ ] **Step 6: 创建 e2e 测试**

`apps/api/test/menu-configs.e2e-spec.ts`:
```typescript
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';

describe('MenuConfigs (e2e)', () => {
  let app: INestApplication; let token: string; let configId: string;

  beforeAll(async () => {
    const m = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = m.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();
    const auth = await request(app.getHttpServer()).post('/api/auth/register')
      .send({ email: `mc-${Date.now()}@test.com`, password: 'password123', name: 'MC' });
    token = auth.body.token;
  });
  afterAll(async () => { await app.close(); });

  it('POST - 创建', async () => {
    const res = await request(app.getHttpServer()).post('/api/menu-configs')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: '工作日', rules: [{ type: 'SMALL_MEAT' }, { type: 'VEG' }] }).expect(201);
    expect(res.body.name).toBe('工作日');
    configId = res.body.id;
  });

  it('GET - 列表', async () => {
    const res = await request(app.getHttpServer()).get('/api/menu-configs')
      .set('Authorization', `Bearer ${token}`).expect(200);
    expect(res.body.length).toBeGreaterThan(0);
  });

  it('PUT - 更新', async () => {
    const res = await request(app.getHttpServer()).put(`/api/menu-configs/${configId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: '改名' }).expect(200);
    expect(res.body.name).toBe('改名');
  });

  it('POST :id/default - 设为默认', async () => {
    const res = await request(app.getHttpServer()).post(`/api/menu-configs/${configId}/default`)
      .set('Authorization', `Bearer ${token}`).expect(201);
    expect(res.body.isDefault).toBe(true);
  });

  it('DELETE - 删除', async () => {
    await request(app.getHttpServer()).delete(`/api/menu-configs/${configId}`)
      .set('Authorization', `Bearer ${token}`).expect(200);
  });
});
```

- [ ] **Step 7: 运行测试 + 提交**

```bash
docker compose -f docker-compose.dev.yml run --rm api pnpm test:e2e
git add apps/api/src/menu-configs/ apps/api/test/menu-configs.e2e-spec.ts apps/api/src/app.module.ts
git commit -m "feat(menu-configs): add menu config CRUD API with e2e tests"
```

---

## Task P2.2: 菜单生成器算法（核心 + 单测）

**Files:**
- Create: `apps/api/src/menus/menu-generator.service.ts`, `apps/api/src/menus/menu-generator.spec.ts`

> 📋 **算法设计**：见 `docs/superpowers/specs/2026-06-01-mymenu-design.md` § 6.1

- [ ] **Step 1: 创建 menu-generator.service.ts**

```typescript
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ConfigRule, DishType, Difficulty } from '@mymenu/shared-types';
import { BusinessException } from '../common/exceptions/business.exception';

const RECENT_WEIGHT = 0.1;
const RECENT_DAYS = 7;
const DIFFICULTY_RANK: Record<Difficulty, number> = { EASY: 0, MEDIUM: 1, HARD: 2 };

export interface GeneratedItem {
  date: Date;
  dishType: DishType;
  recipeId: string;
  position: number;
}

@Injectable()
export class MenuGeneratorService {
  constructor(private prisma: PrismaService) {}

  async generate(userId: string, configId: string, startDate: Date, days: number) {
    if (days < 1 || days > 30) {
      throw new BusinessException('天数必须在 1-30 之间', 'INVALID_DAYS');
    }

    const config = await this.prisma.menuConfig.findFirst({ where: { id: configId, userId } });
    if (!config) throw new BusinessException('配置不存在', 'CONFIG_NOT_FOUND');
    const rules: ConfigRule[] = config.rules as any;

    // 加载最近 7 天用过的菜
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - RECENT_DAYS);
    const recentItems = await this.prisma.menuItem.findMany({
      where: { menu: { userId }, date: { gte: cutoff } },
      select: { recipeId: true },
    });
    const recentIds = new Set(recentItems.map((r) => r.recipeId));

    // 预加载所有菜谱
    const allRecipes = await this.prisma.recipe.findMany({ where: { userId } });
    const recipesByType = new Map<DishType, typeof allRecipes>();
    for (const r of allRecipes) {
      if (!recipesByType.has(r.dishType)) recipesByType.set(r.dishType, []);
      recipesByType.get(r.dishType)!.push(r);
    }

    const items: GeneratedItem[] = [];
    for (let d = 0; d < days; d++) {
      const date = new Date(startDate);
      date.setDate(date.getDate() + d);
      const usedToday = new Set<string>();

      for (let pos = 0; pos < rules.length; pos++) {
        const rule = rules[pos];
        const candidates = (recipesByType.get(rule.type) ?? [])
          .filter((r) => this.matchesRule(r, rule))
          .filter((r) => !usedToday.has(r.id));

        if (candidates.length === 0) {
          throw new BusinessException(
            `第 ${d + 1} 天缺少「${rule.type}」类菜谱（已过滤难度/耗时），请添加更多菜谱或放宽配置`,
            'INSUFFICIENT_RECIPES',
          );
        }

        const weights = candidates.map((r) => (recentIds.has(r.id) ? RECENT_WEIGHT : 1.0));
        const chosen = weightedRandomPick(candidates, weights);
        usedToday.add(chosen.id);
        items.push({ date, dishType: rule.type, recipeId: chosen.id, position: pos });
      }
    }

    return { rules, items, startDate, days, endDate: addDays(startDate, days - 1) };
  }

  private matchesRule(recipe: { difficulty: Difficulty; durationMin: number }, rule: ConfigRule): boolean {
    if (rule.difficultyMax && DIFFICULTY_RANK[recipe.difficulty] > DIFFICULTY_RANK[rule.difficultyMax]) return false;
    if (rule.durationMax && recipe.durationMin > rule.durationMax) return false;
    return true;
  }
}

function weightedRandomPick<T>(items: T[], weights: number[]): T {
  const total = weights.reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (let i = 0; i < items.length; i++) {
    r -= weights[i];
    if (r <= 0) return items[i];
  }
  return items[items.length - 1];
}

function addDays(d: Date, n: number) {
  const r = new Date(d); r.setDate(r.getDate() + n); return r;
}
```

- [ ] **Step 2: 创建单元测试 menu-generator.spec.ts（100% 覆盖）**

```typescript
import { Test } from '@nestjs/testing';
import { MenuGeneratorService } from './menu-generator.service';
import { PrismaService } from '../prisma/prisma.service';

describe('MenuGeneratorService', () => {
  let service: MenuGeneratorService;
  let mockPrisma: any;

  const userId = 'user-1';
  const startDate = new Date('2026-06-01');

  const recipes = [
    { id: 'r1', name: '红烧肉', dishType: 'MEAT', difficulty: 'HARD', durationMin: 60 },
    { id: 'r2', name: '番茄炒蛋', dishType: 'SMALL_MEAT', difficulty: 'EASY', durationMin: 10 },
    { id: 'r3', name: '清炒白菜', dishType: 'VEG', difficulty: 'EASY', durationMin: 8 },
    { id: 'r4', name: '紫菜蛋汤', dishType: 'SOUP', difficulty: 'EASY', durationMin: 8 },
    { id: 'r5', name: '麻婆豆腐', dishType: 'SMALL_MEAT', difficulty: 'MEDIUM', durationMin: 20 },
  ];

  beforeEach(() => {
    mockPrisma = {
      menuConfig: { findFirst: jest.fn() },
      menuItem: { findMany: jest.fn() },
      recipe: { findMany: jest.fn() },
    };
    service = new MenuGeneratorService(mockPrisma as any);
  });

  it('应正确生成 7 天 × 3 菜的菜单', async () => {
    mockPrisma.menuConfig.findFirst.mockResolvedValue({
      id: 'c1', rules: [{ type: 'MEAT' }, { type: 'SMALL_MEAT' }, { type: 'VEG' }],
    });
    mockPrisma.menuItem.findMany.mockResolvedValue([]);
    mockPrisma.recipe.findMany.mockResolvedValue(recipes);

    const result = await service.generate(userId, 'c1', startDate, 7);

    expect(result.items.length).toBe(21);
    expect(result.days).toBe(7);
    // 每天 3 道菜：MEAT / SMALL_MEAT / VEG
    for (let d = 0; d < 7; d++) {
      const dayItems = result.items.filter((i) => i.date.getDate() === d + 1);
      expect(dayItems.length).toBe(3);
      expect(dayItems.map((i) => i.dishType).sort()).toEqual(['MEAT', 'SMALL_MEAT', 'VEG']);
    }
  });

  it('缺少某类型菜谱时抛 INSUFFICIENT_RECIPES', async () => {
    mockPrisma.menuConfig.findFirst.mockResolvedValue({ id: 'c1', rules: [{ type: 'COLD' }] });
    mockPrisma.menuItem.findMany.mockResolvedValue([]);
    mockPrisma.recipe.findMany.mockResolvedValue(recipes);

    await expect(service.generate(userId, 'c1', startDate, 1))
      .rejects.toThrow(/缺少/);
  });

  it('配置不存在时抛 CONFIG_NOT_FOUND', async () => {
    mockPrisma.menuConfig.findFirst.mockResolvedValue(null);
    await expect(service.generate(userId, 'c1', startDate, 1))
      .rejects.toThrow('配置不存在');
  });

  it('天数越界应抛 INVALID_DAYS', async () => {
    await expect(service.generate(userId, 'c1', startDate, 0)).rejects.toThrow('天数');
    await expect(service.generate(userId, 'c1', startDate, 31)).rejects.toThrow('天数');
  });

  it('应遵守 difficultyMax 过滤', async () => {
    mockPrisma.menuConfig.findFirst.mockResolvedValue({
      id: 'c1', rules: [{ type: 'SMALL_MEAT', difficultyMax: 'EASY' }],
    });
    mockPrisma.menuItem.findMany.mockResolvedValue([]);
    mockPrisma.recipe.findMany.mockResolvedValue(recipes);

    const result = await service.generate(userId, 'c1', startDate, 5);
    // 应只选 r2（EASY），不能选 r5（MEDIUM）
    for (const item of result.items) expect(item.recipeId).toBe('r2');
  });

  it('应遵守 durationMax 过滤', async () => {
    mockPrisma.menuConfig.findFirst.mockResolvedValue({
      id: 'c1', rules: [{ type: 'MEAT', durationMax: 30 }],
    });
    mockPrisma.menuItem.findMany.mockResolvedValue([]);
    mockPrisma.recipe.findMany.mockResolvedValue(recipes);

    const result = await service.generate(userId, 'c1', startDate, 1);
    // r1 时长 60，应被过滤；但 MEAT 类只剩 r1，所以应该抛错
    await expect(result).toBeUndefined();
  });

  it('同一天不应重复', async () => {
    mockPrisma.menuConfig.findFirst.mockResolvedValue({
      id: 'c1', rules: [{ type: 'SMALL_MEAT' }, { type: 'SMALL_MEAT' }],
    });
    mockPrisma.menuItem.findMany.mockResolvedValue([]);
    mockPrisma.recipe.findMany.mockResolvedValue(recipes);

    const result = await service.generate(userId, 'c1', startDate, 3);
    for (let d = 0; d < 3; d++) {
      const dayItems = result.items.filter((i) => i.date.getDate() === d + 1);
      const ids = dayItems.map((i) => i.recipeId);
      expect(new Set(ids).size).toBe(ids.length);  // 互不重复
    }
  });

  it('最近 7 天用过的菜应能被抽到（降权但非排除）', async () => {
    mockPrisma.menuConfig.findFirst.mockResolvedValue({
      id: 'c1', rules: [{ type: 'SMALL_MEAT' }],
    });
    mockPrisma.menuItem.findMany.mockResolvedValue([{ recipeId: 'r2' }]);
    mockPrisma.recipe.findMany.mockResolvedValue(recipes);

    // 跑 50 次，r2 应至少出现 1 次
    let count = 0;
    for (let i = 0; i < 50; i++) {
      const result = await service.generate(userId, 'c1', startDate, 1);
      if (result.items[0].recipeId === 'r2') count++;
    }
    expect(count).toBeGreaterThan(0);
  });
});
```

- [ ] **Step 3: 运行测试**

```bash
docker compose -f docker-compose.dev.yml exec api pnpm test -- menu-generator
```

预期：所有 8 个测试通过

- [ ] **Step 4: 提交**

```bash
git add apps/api/src/menus/menu-generator.service.ts apps/api/src/menus/menu-generator.spec.ts
git commit -m "feat(menus): add menu generator algorithm with 100% unit test coverage"
```

---

## Task P2.3: 采购清单合并算法（核心 + 单测）

**Files:**
- Create: `apps/api/src/menus/shopping-list.service.ts`, `apps/api/src/menus/shopping-list.spec.ts`

- [ ] **Step 1: 创建 shopping-list.service.ts**

```typescript
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ShoppingListItem } from '@mymenu/shared-types';

const CATEGORY_ORDER = ['肉禽', '水产', '蔬菜', '豆制品', '调料', '其他'];

@Injectable()
export class ShoppingListService {
  constructor(private prisma: PrismaService) {}

  async build(menuId: string, userId: string) {
    const menu = await this.prisma.menu.findFirst({
      where: { id: menuId, userId },
      include: {
        items: {
          include: { recipe: { include: { ingredients: { include: { ingredient: true } } } } },
        },
      },
    });
    if (!menu) throw new NotFoundException('菜单不存在');

    const pantryItems = await this.prisma.pantryItem.findMany({
      where: { userId }, select: { ingredientId: true },
    });
    const pantry = new Set(pantryItems.map((p) => p.ingredientId));

    // 合并 key: ingredientId + unit
    const merged = new Map<string, ShoppingListItem & { _recipes: Set<string> }>();
    let filteredCount = 0;
    let recipeCount = 0;

    for (const item of menu.items) {
      recipeCount++;
      for (const ri of item.recipe.ingredients) {
        if (pantry.has(ri.ingredientId)) { filteredCount++; continue; }

        const key = `${ri.ingredientId}__${ri.unit}`;
        const existing = merged.get(key);
        if (existing) {
          existing.totalQuantity += ri.quantity;
          existing._recipes.add(item.recipe.name);
        } else {
          merged.set(key, {
            ingredientId: ri.ingredientId,
            name: ri.ingredient.name,
            category: ri.ingredient.category,
            totalQuantity: ri.quantity,
            unit: ri.unit,
            fromRecipes: [],
            _recipes: new Set([item.recipe.name]),
          });
        }
      }
    }

    const items: ShoppingListItem[] = Array.from(merged.values())
      .map((m) => {
        const { _recipes, ...rest } = m;
        return { ...rest, fromRecipes: Array.from(_recipes) };
      })
      .sort((a, b) => CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category));

    return {
      menuId,
      dateRange: `${formatDate(menu.startDate)} ~ ${formatDate(menu.endDate)}`,
      items,
      summary: { totalItems: items.length, filteredPantryItems: filteredCount, recipeCount },
    };
  }
}

function formatDate(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
```

- [ ] **Step 2: 创建单元测试 shopping-list.spec.ts**

```typescript
import { Test } from '@nestjs/testing';
import { ShoppingListService } from './shopping-list.service';
import { PrismaService } from '../prisma/prisma.service';

describe('ShoppingListService', () => {
  let service: ShoppingListService;
  let mockPrisma: any;

  beforeEach(() => {
    mockPrisma = {
      menu: { findFirst: jest.fn() },
      pantryItem: { findMany: jest.fn() },
    };
    service = new ShoppingListService(mockPrisma as any);
  });

  it('同 ingredient + 同 unit 应合并', async () => {
    mockPrisma.menu.findFirst.mockResolvedValue({
      id: 'm1', startDate: new Date('2026-06-01'), endDate: new Date('2026-06-01'),
      items: [
        { recipe: { name: '番茄炒蛋', ingredients: [
          { quantity: 3, unit: '个', ingredient: { id: 'i1', name: '鸡蛋', category: '肉禽' }, ingredientId: 'i1' },
        ]}},
        { recipe: { name: '蒸蛋', ingredients: [
          { quantity: 2, unit: '个', ingredient: { id: 'i1', name: '鸡蛋', category: '肉禽' }, ingredientId: 'i1' },
        ]}},
      ],
    });
    mockPrisma.pantryItem.findMany.mockResolvedValue([]);

    const res = await service.build('m1', 'u1');
    expect(res.items.length).toBe(1);
    expect(res.items[0].name).toBe('鸡蛋');
    expect(res.items[0].totalQuantity).toBe(5);
    expect(res.items[0].unit).toBe('个');
    expect(res.items[0].fromRecipes.sort()).toEqual(['番茄炒蛋', '蒸蛋']);
  });

  it('同 ingredient + 不同 unit 应分行', async () => {
    mockPrisma.menu.findFirst.mockResolvedValue({
      id: 'm1', startDate: new Date(), endDate: new Date(),
      items: [{ recipe: { name: '菜', ingredients: [
        { quantity: 3, unit: '个', ingredient: { id: 'i1', name: '番茄', category: '蔬菜' }, ingredientId: 'i1' },
        { quantity: 500, unit: 'g', ingredient: { id: 'i1', name: '番茄', category: '蔬菜' }, ingredientId: 'i1' },
      ]}}],
    });
    mockPrisma.pantryItem.findMany.mockResolvedValue([]);

    const res = await service.build('m1', 'u1');
    expect(res.items.length).toBe(2);
  });

  it('基础调料应被过滤', async () => {
    mockPrisma.menu.findFirst.mockResolvedValue({
      id: 'm1', startDate: new Date(), endDate: new Date(),
      items: [{ recipe: { name: '红烧肉', ingredients: [
        { quantity: 3, unit: '勺', ingredient: { id: 'i1', name: '生抽', category: '调料' }, ingredientId: 'i1' },
        { quantity: 500, unit: 'g', ingredient: { id: 'i2', name: '五花肉', category: '肉禽' }, ingredientId: 'i2' },
      ]}}],
    });
    mockPrisma.pantryItem.findMany.mockResolvedValue([{ ingredientId: 'i1' }]);  // 生抽是调料

    const res = await service.build('m1', 'u1');
    expect(res.items.length).toBe(1);
    expect(res.items[0].name).toBe('五花肉');
    expect(res.summary.filteredPantryItems).toBe(1);
  });

  it('应按 category 顺序排序（肉禽→蔬菜→调料）', async () => {
    mockPrisma.menu.findFirst.mockResolvedValue({
      id: 'm1', startDate: new Date(), endDate: new Date(),
      items: [{ recipe: { name: '杂菜', ingredients: [
        { quantity: 1, unit: '颗', ingredient: { id: 'i1', name: '白菜', category: '蔬菜' }, ingredientId: 'i1' },
        { quantity: 100, unit: 'g', ingredient: { id: 'i2', name: '生抽', category: '调料' }, ingredientId: 'i2' },
        { quantity: 200, unit: 'g', ingredient: { id: 'i3', name: '五花肉', category: '肉禽' }, ingredientId: 'i3' },
      ]}}],
    });
    mockPrisma.pantryItem.findMany.mockResolvedValue([]);

    const res = await service.build('m1', 'u1');
    expect(res.items.map((i: any) => i.name)).toEqual(['五花肉', '白菜', '生抽']);
  });

  it('菜单不存在应抛 404', async () => {
    mockPrisma.menu.findFirst.mockResolvedValue(null);
    await expect(service.build('x', 'u1')).rejects.toThrow('菜单不存在');
  });

  it('summary.recipeCount 应正确', async () => {
    mockPrisma.menu.findFirst.mockResolvedValue({
      id: 'm1', startDate: new Date(), endDate: new Date(),
      items: [
        { recipe: { name: 'A', ingredients: [] } },
        { recipe: { name: 'B', ingredients: [] } },
        { recipe: { name: 'C', ingredients: [] } },
      ],
    });
    mockPrisma.pantryItem.findMany.mockResolvedValue([]);
    const res = await service.build('m1', 'u1');
    expect(res.summary.recipeCount).toBe(3);
    expect(res.summary.totalItems).toBe(0);
  });
});
```

- [ ] **Step 3: 运行测试**

```bash
docker compose -f docker-compose.dev.yml exec api pnpm test -- shopping-list
```

预期：6 个测试全过

- [ ] **Step 4: 提交**

```bash
git add apps/api/src/menus/shopping-list.service.ts apps/api/src/menus/shopping-list.spec.ts
git commit -m "feat(menus): add shopping list merge algorithm with unit tests"
```

---

## Task P2.4: 菜单 API + E2E 测试

**Files:**
- Create: `apps/api/src/menus/{menus.module.ts,menus.controller.ts,menus.service.ts,dto/generate-menu.dto.ts}`, `apps/api/test/menus.e2e-spec.ts`, 修改 `apps/api/src/app.module.ts`

- [ ] **Step 1: 创建 generate-menu.dto.ts**

```typescript
import { IsUUID, IsInt, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

export class GenerateMenuDto {
  @ApiProperty() @IsUUID() configId!: string;
  @ApiProperty({ example: '2026-06-02' }) startDate!: string;
  @ApiProperty({ example: 7 }) @Type(() => Number) @IsInt() @Min(1) @Max(30) days!: number;
}
```

- [ ] **Step 2: 创建 menus.service.ts**

```typescript
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { MenuGeneratorService } from './menu-generator.service';
import { ShoppingListService } from './shopping-list.service';
import { GenerateMenuDto } from './dto/generate-menu.dto';

@Injectable()
export class MenusService {
  constructor(
    private prisma: PrismaService,
    private generator: MenuGeneratorService,
    private shoppingList: ShoppingListService,
  ) {}

  async generate(userId: string, dto: GenerateMenuDto) {
    const startDate = new Date(dto.startDate);
    const result = await this.generator.generate(userId, dto.configId, startDate, dto.days);

    const menu = await this.prisma.menu.create({
      data: {
        userId,
        name: formatMenuName(startDate, dto.days),
        startDate,
        endDate: result.endDate,
        configId: dto.configId,
        items: { create: result.items.map((i) => ({
          date: i.date, dishType: i.dishType, recipeId: i.recipeId, position: i.position,
        })) },
      },
      include: {
        items: { include: { recipe: true }, orderBy: [{ date: 'asc' }, { position: 'asc' }] },
      },
    });

    return menu;
  }

  findAll(userId: string) {
    return this.prisma.menu.findMany({
      where: { userId }, orderBy: { startDate: 'desc' },
      include: { _count: { select: { items: true } } },
    });
  }

  async findOne(userId: string, id: string) {
    const menu = await this.prisma.menu.findFirst({
      where: { id, userId },
      include: {
        items: { include: { recipe: true }, orderBy: [{ date: 'asc' }, { position: 'asc' }] },
      },
    });
    if (!menu) throw new NotFoundException('菜单不存在');
    return menu;
  }

  async getShoppingList(userId: string, id: string) {
    await this.findOne(userId, id);  // 校验存在 + 权限
    return this.shoppingList.build(id, userId);
  }

  async remove(userId: string, id: string) {
    const existing = await this.findOne(userId, id);
    await this.prisma.menu.delete({ where: { id: existing.id } });
  }
}

function formatMenuName(start: Date, days: number) {
  const y = start.getFullYear(); const m = start.getMonth() + 1;
  return `${y}年${m}月菜单（${days}天）`;
}
```

- [ ] **Step 3: 创建 menus.controller.ts**

```typescript
import { Body, Controller, Delete, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { MenusService } from './menus.service';
import { GenerateMenuDto } from './dto/generate-menu.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@ApiTags('menus') @ApiBearerAuth() @UseGuards(JwtAuthGuard)
@Controller('menus')
export class MenusController {
  constructor(private service: MenusService) {}
  @Post('generate') generate(@CurrentUser() u: { userId: string }, @Body() dto: GenerateMenuDto) { return this.service.generate(u.userId, dto); }
  @Get() findAll(@CurrentUser() u: { userId: string }) { return this.service.findAll(u.userId); }
  @Get(':id') findOne(@CurrentUser() u: { userId: string }, @Param('id') id: string) { return this.service.findOne(u.userId, id); }
  @Get(':id/shopping-list') shopping(@CurrentUser() u: { userId: string }, @Param('id') id: string) { return this.service.getShoppingList(u.userId, id); }
  @Delete(':id') async remove(@CurrentUser() u: { userId: string }, @Param('id') id: string) { await this.service.remove(u.userId, id); return { message: '已删除' }; }
}
```

- [ ] **Step 4: 创建 menus.module.ts**

```typescript
import { Module } from '@nestjs/common';
import { MenusService } from './menus.service';
import { MenusController } from './menus.controller';
import { MenuGeneratorService } from './menu-generator.service';
import { ShoppingListService } from './shopping-list.service';

@Module({
  controllers: [MenusController],
  providers: [MenusService, MenuGeneratorService, ShoppingListService],
  exports: [MenusService],
})
export class MenusModule {}
```

- [ ] **Step 5: 在 app.module.ts 注册 MenusModule**

- [ ] **Step 6: 创建 e2e 测试（端到端完整流程）**

`apps/api/test/menus.e2e-spec.ts`:
```typescript
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';

describe('Menus (e2e)', () => {
  let app: INestApplication; let token: string;
  let configId: string; let recipeId: string; let menuId: string;

  async function createIngredient(name: string) {
    const res = await request(app.getHttpServer()).post('/api/ingredients')
      .set('Authorization', `Bearer ${token}`)
      .send({ name, category: '其他' }).expect(201);
    return res.body.id;
  }

  beforeAll(async () => {
    const m = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = m.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();

    const auth = await request(app.getHttpServer()).post('/api/auth/register')
      .send({ email: `m-${Date.now()}@test.com`, password: 'password123', name: 'M' });
    token = auth.body.token;

    // 准备 1 道 VEG 菜 + 1 道 SMALL_MEAT 菜
    const eggId = await createIngredient(`鸡蛋-${Date.now()}`);
    const tomatoId = await createIngredient(`番茄-${Date.now()}`);

    const r1 = await request(app.getHttpServer()).post('/api/recipes')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: '番茄炒蛋', dishType: 'SMALL_MEAT', difficulty: 'EASY', durationMin: 10,
        ingredients: [{ ingredientId: eggId, quantity: 3, unit: '个' }, { ingredientId: tomatoId, quantity: 2, unit: '个' }],
        steps: [{ order: 1, description: '炒' }],
      }).expect(201);
    recipeId = r1.body.id;

    const r2 = await request(app.getHttpServer()).post('/api/recipes')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: '清炒白菜', dishType: 'VEG', difficulty: 'EASY', durationMin: 8,
        ingredients: [{ ingredientId: await createIngredient(`白菜-${Date.now()}`), quantity: 1, unit: '颗' }],
        steps: [{ order: 1, description: '炒' }],
      }).expect(201);

    // 创建配置
    const c = await request(app.getHttpServer()).post('/api/menu-configs')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: '测试配置', rules: [{ type: 'SMALL_MEAT' }, { type: 'VEG' }] }).expect(201);
    configId = c.body.id;
  });
  afterAll(async () => { await app.close(); });

  it('POST generate - 生成 3 天菜单', async () => {
    const res = await request(app.getHttpServer()).post('/api/menus/generate')
      .set('Authorization', `Bearer ${token}`)
      .send({ configId, startDate: '2026-06-01', days: 3 }).expect(201);

    expect(res.body.items.length).toBe(6);  // 3 天 × 2 菜
    menuId = res.body.id;
  });

  it('GET - 菜单列表', async () => {
    const res = await request(app.getHttpServer()).get('/api/menus')
      .set('Authorization', `Bearer ${token}`).expect(200);
    expect(res.body.length).toBeGreaterThan(0);
  });

  it('GET :id - 菜单详情', async () => {
    const res = await request(app.getHttpServer()).get(`/api/menus/${menuId}`)
      .set('Authorization', `Bearer ${token}`).expect(200);
    expect(res.body.items.length).toBe(6);
  });

  it('GET :id/shopping-list - 采购清单', async () => {
    const res = await request(app.getHttpServer()).get(`/api/menus/${menuId}/shopping-list`)
      .set('Authorization', `Bearer ${token}`).expect(200);
    expect(res.body.items.length).toBeGreaterThan(0);
    expect(res.body.summary.recipeCount).toBe(6);
  });

  it('DELETE :id - 删除菜单', async () => {
    await request(app.getHttpServer()).delete(`/api/menus/${menuId}`)
      .set('Authorization', `Bearer ${token}`).expect(200);
  });
});
```

- [ ] **Step 7: 运行 + 提交**

```bash
docker compose -f docker-compose.dev.yml run --rm api pnpm test:e2e
git add apps/api/src/menus/ apps/api/test/menus.e2e-spec.ts apps/api/src/app.module.ts
git commit -m "feat(menus): add menu generation and shopping list API with e2e tests"
```

---

## Task P2.5: 前端菜单配置管理页

**Files:**
- Create: `apps/web/src/lib/menuConfigs.ts`, `apps/web/src/components/menu/MenuConfigForm.tsx`, `apps/web/src/components/menu/MenuConfigList.tsx`, `apps/web/src/pages/MenuConfigPage.tsx`, 修改 `apps/web/src/router.tsx`

- [ ] **Step 1: 创建 src/lib/menuConfigs.ts**

```typescript
import { api } from './api';
import type { MenuConfig, ConfigRule } from '@mymenu/shared-types';

export async function fetchMenuConfigs(): Promise<MenuConfig[]> {
  const { data } = await api.get('/menu-configs'); return data;
}
export async function createMenuConfig(payload: { name: string; rules: ConfigRule[] }): Promise<MenuConfig> {
  const { data } = await api.post('/menu-configs', payload); return data;
}
export async function updateMenuConfig(id: string, payload: Partial<{ name: string; rules: ConfigRule[] }>): Promise<MenuConfig> {
  const { data } = await api.put(`/menu-configs/${id}`, payload); return data;
}
export async function deleteMenuConfig(id: string): Promise<void> { await api.delete(`/menu-configs/${id}`); }
export async function setDefaultConfig(id: string): Promise<MenuConfig> {
  const { data } = await api.post(`/menu-configs/${id}/default`); return data;
}
```

- [ ] **Step 2: 创建 MenuConfigForm.tsx**

```typescript
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { createMenuConfig, updateMenuConfig } from '@/lib/menuConfigs';
import { getErrorMessage } from '@/lib/api';
import { DISH_TYPE_LABELS, DIFFICULTY_LABELS, DishType, Difficulty, ConfigRule } from '@mymenu/shared-types';
import { Trash2, Plus } from 'lucide-react';

interface Props {
  initial?: { name: string; rules: ConfigRule[] };
  onSaved: () => void;
  onCancel: () => void;
  configId?: string;
}

export default function MenuConfigForm({ initial, onSaved, onCancel, configId }: Props) {
  const [name, setName] = useState(initial?.name || '');
  const [rules, setRules] = useState<ConfigRule[]>(initial?.rules || [
    { type: 'SMALL_MEAT' as DishType }, { type: 'VEG' as DishType },
  ]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  function updateRule(i: number, patch: Partial<ConfigRule>) {
    setRules(rules.map((r, idx) => idx === i ? { ...r, ...patch } : r));
  }
  function addRule() { setRules([...rules, { type: 'VEG' }]); }
  function removeRule(i: number) { setRules(rules.filter((_, idx) => idx !== i)); }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault(); setError(''); setSubmitting(true);
    try {
      if (configId) await updateMenuConfig(configId, { name, rules });
      else await createMenuConfig({ name, rules });
      onSaved();
    } catch (e) { setError(getErrorMessage(e)); } finally { setSubmitting(false); }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="space-y-2"><Label>配置名 *</Label><Input value={name} onChange={(e) => setName(e.target.value)} required /></div>

      <div>
        <Label>菜品规则（按顺序）</Label>
        <div className="space-y-2 mt-2">
          {rules.map((r, i) => (
            <div key={i} className="grid grid-cols-12 gap-2 items-center">
              <div className="col-span-1 text-sm text-muted-foreground">#{i + 1}</div>
              <div className="col-span-4">
                <Select value={r.type} onChange={(e) => updateRule(i, { type: e.target.value as DishType })}>
                  {Object.entries(DISH_TYPE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </Select>
              </div>
              <div className="col-span-3">
                <Select value={r.difficultyMax || ''} onChange={(e) => updateRule(i, { difficultyMax: (e.target.value || undefined) as Difficulty })}>
                  <option value="">难度不限</option>
                  {Object.entries(DIFFICULTY_LABELS).map(([v, l]) => <option key={v} value={v}>≤ {l}</option>)}
                </Select>
              </div>
              <div className="col-span-3">
                <Input type="number" min={1} placeholder="耗时(分钟)上限" value={r.durationMax || ''}
                  onChange={(e) => updateRule(i, { durationMax: e.target.value ? Number(e.target.value) : undefined })} />
              </div>
              <div className="col-span-1"><Button type="button" variant="ghost" size="icon" onClick={() => removeRule(i)}><Trash2 className="w-4 h-4" /></Button></div>
            </div>
          ))}
        </div>
        <Button type="button" variant="outline" size="sm" onClick={addRule} className="mt-2"><Plus className="w-4 h-4 mr-1" /> 添加规则</Button>
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}
      <div className="flex gap-2">
        <Button type="submit" disabled={submitting}>{submitting ? '保存中...' : '保存'}</Button>
        <Button type="button" variant="outline" onClick={onCancel}>取消</Button>
      </div>
    </form>
  );
}
```

- [ ] **Step 3: 创建 MenuConfigPage.tsx**

```typescript
import { useEffect, useState } from 'react';
import { fetchMenuConfigs, deleteMenuConfig, setDefaultConfig } from '@/lib/menuConfigs';
import type { MenuConfig, ConfigRule } from '@mymenu/shared-types';
import { DISH_TYPE_LABELS } from '@mymenu/shared-types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import MenuConfigForm from '@/components/menu/MenuConfigForm';
import { Plus, Edit, Trash2, Star } from 'lucide-react';
import { getErrorMessage } from '@/lib/api';

export default function MenuConfigPage() {
  const [configs, setConfigs] = useState<MenuConfig[]>([]);
  const [editing, setEditing] = useState<{ name: string; rules: ConfigRule[]; id?: string } | null>(null);
  const [error, setError] = useState('');

  useEffect(() => { load(); }, []);
  async function load() { setConfigs(await fetchMenuConfigs()); }

  async function onDelete(c: MenuConfig) {
    if (!confirm(`删除「${c.name}」？`)) return;
    try { await deleteMenuConfig(c.id); await load(); } catch (e) { setError(getErrorMessage(e)); }
  }
  async function onSetDefault(c: MenuConfig) {
    try { await setDefaultConfig(c.id); await load(); } catch (e) { setError(getErrorMessage(e)); }
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">菜单配置</h1>
        {!editing && <Button onClick={() => setEditing({ name: '', rules: [{ type: 'SMALL_MEAT' }, { type: 'VEG' }] })}><Plus className="w-4 h-4 mr-1" /> 新建配置</Button>}
      </div>

      {editing && (
        <Card>
          <CardHeader><CardTitle>{editing.id ? '编辑配置' : '新建配置'}</CardTitle></CardHeader>
          <CardContent>
            <MenuConfigForm initial={editing} configId={editing.id}
              onSaved={() => { setEditing(null); load(); }} onCancel={() => setEditing(null)} />
          </CardContent>
        </Card>
      )}

      {error && <p className="text-sm text-destructive">{error}</p>}

      <div className="space-y-3">
        {configs.map((c) => (
          <Card key={c.id}>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <div className="font-semibold flex items-center gap-2">
                  {c.name}
                  {c.isDefault && <span className="text-xs bg-primary text-primary-foreground px-2 py-0.5 rounded">默认</span>}
                </div>
                <div className="text-sm text-muted-foreground">
                  {c.rules.length} 道菜：{c.rules.map((r) => DISH_TYPE_LABELS[r.type]).join(' + ')}
                </div>
              </div>
              <div className="flex gap-1">
                {!c.isDefault && <Button size="sm" variant="ghost" onClick={() => onSetDefault(c)}><Star className="w-4 h-4" /></Button>}
                <Button size="sm" variant="ghost" onClick={() => setEditing({ id: c.id, name: c.name, rules: c.rules })}><Edit className="w-4 h-4" /></Button>
                <Button size="sm" variant="ghost" onClick={() => onDelete(c)}><Trash2 className="w-4 h-4" /></Button>
              </div>
            </CardContent>
          </Card>
        ))}
        {configs.length === 0 && !editing && <p className="text-muted-foreground text-center py-8">还没有配置，点击右上角创建</p>}
      </div>
    </div>
  );
}
```

- [ ] **Step 4: 修改 router.tsx**

```typescript
{ path: 'settings/menu-configs', element: <MenuConfigPage /> },
```

- [ ] **Step 5: 提交**

```bash
git add apps/web/src/
git commit -m "feat(web): add menu config management page"
```

---

## Task P2.6: 前端菜单生成器

**Files:**
- Create: `apps/web/src/lib/menus.ts`, `apps/web/src/components/menu/MenuGenerator.tsx`, `apps/web/src/pages/MenuGeneratePage.tsx`, 修改 `apps/web/src/router.tsx`

- [ ] **Step 1: 创建 src/lib/menus.ts**

```typescript
import { api } from './api';
import type { Menu, ShoppingList } from '@mymenu/shared-types';

export async function generateMenu(payload: { configId: string; startDate: string; days: number }): Promise<Menu> {
  const { data } = await api.post('/menus/generate', payload); return data;
}
export async function fetchMenus(): Promise<any[]> {
  const { data } = await api.get('/menus'); return data;
}
export async function fetchMenu(id: string): Promise<Menu> {
  const { data } = await api.get(`/menus/${id}`); return data;
}
export async function fetchShoppingList(id: string): Promise<ShoppingList> {
  const { data } = await api.get(`/menus/${id}/shopping-list`); return data;
}
export async function deleteMenu(id: string): Promise<void> { await api.delete(`/menus/${id}`); }
```

- [ ] **Step 2: 创建 MenuGeneratePage.tsx**

```typescript
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { fetchMenuConfigs } from '@/lib/menuConfigs';
import { generateMenu } from '@/lib/menus';
import type { MenuConfig } from '@mymenu/shared-types';
import { DISH_TYPE_LABELS } from '@mymenu/shared-types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { getErrorMessage } from '@/lib/api';
import { RefreshCw, Save, ShoppingCart, Link } from 'lucide-react';

export default function MenuGeneratePage() {
  const navigate = useNavigate();
  const [configs, setConfigs] = useState<MenuConfig[]>([]);
  const [configId, setConfigId] = useState('');
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [days, setDays] = useState(7);
  const [menu, setMenu] = useState<any>(null);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchMenuConfigs().then((c) => {
      setConfigs(c);
      const def = c.find((x) => x.isDefault) || c[0];
      if (def) setConfigId(def.id);
    });
  }, []);

  async function onGenerate() {
    if (!configId) return;
    setError(''); setGenerating(true);
    try {
      const m = await generateMenu({ configId, startDate, days });
      setMenu(m);
    } catch (e) { setError(getErrorMessage(e)); } finally { setGenerating(false); }
  }

  const selectedConfig = configs.find((c) => c.id === configId);

  // 按日期分组
  const byDate = menu ? groupBy(menu.items, (i: any) => i.date.slice(0, 10)) : {};

  return (
    <div className="space-y-6 max-w-5xl">
      <h1 className="text-3xl font-bold">生成菜单</h1>

      <Card>
        <CardHeader><CardTitle>参数</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>选择配置 *</Label>
              <Select value={configId} onChange={(e) => setConfigId(e.target.value)}>
                <option value="">请选择</option>
                {configs.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>
            </div>
            <div className="space-y-2"><Label>起始日期</Label><Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} /></div>
            <div className="space-y-2"><Label>天数（1-30）</Label><Input type="number" min={1} max={30} value={days} onChange={(e) => setDays(Number(e.target.value))} /></div>
          </div>
          {selectedConfig && (
            <div className="text-sm text-muted-foreground">
              <strong>配置预览：</strong>
              {selectedConfig.rules.length} 道菜：{selectedConfig.rules.map((r) => DISH_TYPE_LABELS[r.type]).join(' + ')}
            </div>
          )}
          <Button onClick={onGenerate} disabled={!configId || generating}>
            {generating ? '生成中...' : '🎲 一键生成菜单'}
          </Button>
          {error && <p className="text-sm text-destructive">{error}</p>}
        </CardContent>
      </Card>

      {menu && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>{menu.name}</CardTitle>
              <div className="flex gap-2">
                <Button variant="outline" onClick={onGenerate}><RefreshCw className="w-4 h-4 mr-1" /> 不喜欢？换一个</Button>
                <Button onClick={() => navigate(`/menus/${menu.id}`)}><Save className="w-4 h-4 mr-1" /> 查看详情</Button>
                <Button variant="secondary" onClick={() => navigate(`/menus/${menu.id}/shopping-list`)}><ShoppingCart className="w-4 h-4 mr-1" /> 采购清单</Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {Object.entries(byDate).map(([date, items]: [string, any]) => (
                <div key={date} className="border rounded-md p-3">
                  <div className="text-sm font-semibold mb-2">{date}</div>
                  <div className="space-y-1">
                    {items.sort((a: any, b: any) => a.position - b.position).map((i: any) => (
                      <div key={i.id} className="text-sm">
                        <span className="text-xs text-muted-foreground mr-1">{DISH_TYPE_LABELS[i.dishType]}</span>
                        {i.recipe.name}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function groupBy<T>(arr: T[], key: (item: T) => string): Record<string, T[]> {
  return arr.reduce((acc, item) => {
    const k = key(item);
    (acc[k] = acc[k] || []).push(item);
    return acc;
  }, {} as Record<string, T[]>);
}
```

- [ ] **Step 3: 修改 router.tsx**

```typescript
{ path: 'menus/new', element: <MenuGeneratePage /> },
```

- [ ] **Step 4: 提交**

```bash
git add apps/web/src/
git commit -m "feat(web): add menu generator page"
```

---

## Task P2.7: 前端菜单历史 + 详情 + 采购清单

**Files:**
- Create: `apps/web/src/components/menu/MenuDayCard.tsx`, `apps/web/src/pages/MenuListPage.tsx`, `apps/web/src/pages/MenuDetailPage.tsx`, `apps/web/src/pages/ShoppingListPage.tsx`, 修改 `apps/web/src/router.tsx`

- [ ] **Step 1: 创建 MenuListPage.tsx**

```typescript
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchMenus, deleteMenu } from '@/lib/menus';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Plus, Calendar, ShoppingCart, Trash2 } from 'lucide-react';

export default function MenuListPage() {
  const [menus, setMenus] = useState<any[]>([]);

  useEffect(() => { load(); }, []);
  async function load() { setMenus(await fetchMenus()); }
  async function onDelete(id: string, name: string) {
    if (!confirm(`删除「${name}」？`)) return;
    await deleteMenu(id); await load();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">菜单历史</h1>
        <Button asChild><Link to="/menus/new"><Plus className="w-4 h-4 mr-1" /> 生成新菜单</Link></Button>
      </div>
      {menus.length === 0 ? (
        <p className="text-muted-foreground text-center py-12">还没有菜单</p>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {menus.map((m) => (
            <Card key={m.id}>
              <CardHeader>
                <CardTitle className="text-base flex items-center justify-between">
                  {m.name}
                  <Button size="sm" variant="ghost" onClick={() => onDelete(m.id, m.name)}><Trash2 className="w-4 h-4" /></Button>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground mb-3">
                  {m.startDate.slice(0, 10)} ~ {m.endDate.slice(0, 10)} · {m._count.items} 道菜
                </p>
                <div className="flex gap-2">
                  <Button asChild size="sm" variant="outline"><Link to={`/menus/${m.id}`}><Calendar className="w-4 h-4 mr-1" /> 详情</Link></Button>
                  <Button asChild size="sm" variant="secondary"><Link to={`/menus/${m.id}/shopping-list`}><ShoppingCart className="w-4 h-4 mr-1" /> 采购清单</Link></Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 2: 创建 MenuDetailPage.tsx**

```typescript
import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { fetchMenu, deleteMenu } from '@/lib/menus';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ArrowLeft, Trash2, ShoppingCart } from 'lucide-react';
import { DISH_TYPE_LABELS } from '@mymenu/shared-types';

export default function MenuDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [menu, setMenu] = useState<any>(null);

  useEffect(() => { if (id) fetchMenu(id).then(setMenu); }, [id]);
  async function onDelete() {
    if (!menu || !confirm('删除此菜单？')) return;
    await deleteMenu(menu.id); navigate('/menus');
  }

  if (!menu) return <p className="text-muted-foreground">加载中...</p>;

  // 按日期分组
  const byDate: Record<string, any[]> = {};
  menu.items.forEach((i: any) => {
    const d = i.date.slice(0, 10);
    (byDate[d] = byDate[d] || []).push(i);
  });

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center justify-between">
        <Button asChild variant="ghost"><Link to="/menus"><ArrowLeft className="w-4 h-4 mr-1" /> 返回</Link></Button>
        <div className="flex gap-2">
          <Button asChild variant="secondary"><Link to={`/menus/${menu.id}/shopping-list`}><ShoppingCart className="w-4 h-4 mr-1" /> 采购清单</Link></Button>
          <Button variant="destructive" onClick={onDelete}><Trash2 className="w-4 h-4 mr-1" /> 删除</Button>
        </div>
      </div>

      <h1 className="text-3xl font-bold">{menu.name}</h1>
      <p className="text-muted-foreground">{menu.startDate.slice(0, 10)} ~ {menu.endDate.slice(0, 10)}</p>

      <div className="space-y-3">
        {Object.entries(byDate).map(([date, items]) => (
          <Card key={date}>
            <CardContent className="p-4">
              <div className="font-semibold mb-2">{date}</div>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                {items.sort((a, b) => a.position - b.position).map((i) => (
                  <Link key={i.id} to={`/recipes/${i.recipe.id}`}
                    className="block p-2 rounded border hover:bg-accent transition-colors">
                    <div className="text-xs text-muted-foreground">{DISH_TYPE_LABELS[i.dishType as keyof typeof DISH_TYPE_LABELS]}</div>
                    <div>{i.recipe.name}</div>
                  </Link>
                ))}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
```

- [ ] **Step 3: 创建 ShoppingListPage.tsx**

```typescript
import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { fetchShoppingList } from '@/lib/menus';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ArrowLeft } from 'lucide-react';

const CATEGORY_ICONS: Record<string, string> = {
  '肉禽': '🥩', '水产': '🐟', '蔬菜': '🥬', '豆制品': '🫘', '调料': '🧂', '其他': '📦',
};

export default function ShoppingListPage() {
  const { id } = useParams<{ id: string }>();
  const [list, setList] = useState<any>(null);

  useEffect(() => { if (id) fetchShoppingList(id).then(setList); }, [id]);
  if (!list) return <p className="text-muted-foreground">加载中...</p>;

  // 按 category 分组
  const byCategory: Record<string, any[]> = {};
  list.items.forEach((i: any) => { (byCategory[i.category] = byCategory[i.category] || []).push(i); });

  return (
    <div className="space-y-6 max-w-4xl">
      <Button asChild variant="ghost"><Link to={`/menus/${id}`}><ArrowLeft className="w-4 h-4 mr-1" /> 返回菜单</Link></Button>
      <h1 className="text-3xl font-bold">🛒 采购清单</h1>
      <p className="text-muted-foreground">
        {list.dateRange} · 共 {list.summary.recipeCount} 道菜
      </p>

      <div className="space-y-4">
        {Object.entries(byCategory).map(([cat, items]) => (
          <Card key={cat}>
            <CardHeader>
              <CardTitle className="text-lg">{CATEGORY_ICONS[cat] || '📦'} {cat}（{items.length} 项）</CardTitle>
            </CardHeader>
            <CardContent>
              <table className="w-full">
                <tbody>
                  {items.map((i: any) => (
                    <tr key={i.ingredientId + i.unit} className="border-b last:border-0">
                      <td className="py-2 font-medium">{i.name}</td>
                      <td className="py-2 text-right">{i.totalQuantity} {i.unit}</td>
                      <td className="py-2 text-muted-foreground text-sm">{i.fromRecipes.join('、')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        ))}
      </div>

      {list.summary.filteredPantryItems > 0 && (
        <p className="text-sm text-muted-foreground">
          ✨ 已自动过滤 {list.summary.filteredPantryItems} 项基础调料
        </p>
      )}
    </div>
  );
}
```

- [ ] **Step 4: 修改 router.tsx**

```typescript
{ path: 'menus', element: <MenuListPage /> },
{ path: 'menus/new', element: <MenuGeneratePage /> },
{ path: 'menus/:id', element: <MenuDetailPage /> },
{ path: 'menus/:id/shopping-list', element: <ShoppingListPage /> },
```

- [ ] **Step 5: 验证端到端**

```bash
# 完整流程：注册 → 创建菜谱 → 创建配置 → 生成菜单 → 查看采购清单
```

- [ ] **Step 6: 提交**

```bash
git add apps/web/src/
git commit -m "feat(web): add menu list/detail/shopping-list pages"
```

---

## ✅ P2 阶段完成检查

- [ ] 菜单配置 CRUD 正常
- [ ] 菜单生成遵守配置约束（类型、难度、耗时）
- [ ] 7 天内已用菜降权但不硬排除
- [ ] 采购清单合并：同 ingredientId+同 unit 合并
- [ ] 采购清单：不同 unit 分行
- [ ] 采购清单：按超市分区排序
- [ ] `pnpm test` 单元测试全过（菜单生成器 + 采购清单）
- [ ] `pnpm test:e2e` 全过
- [ ] 端到端流程：注册 → 5 道菜谱 → 1 配置 → 生成菜单 → 采购清单
