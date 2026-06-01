# P1：菜谱 CRUD（5-7 天）

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task.

**目标：** 完整的菜谱库管理（创建、列表、详情、编辑、删除、搜索、过滤）+ 食材管理

**阶段验证：** 注册 → 创建菜谱（含食材+步骤）→ 列表显示 → 搜索 → 编辑 → 删除

---

## Task P1.1: 食材 API

**Files:**
- Create: `apps/api/src/ingredients/{ingredients.module.ts,ingredients.controller.ts,ingredients.service.ts,dto/create-ingredient.dto.ts,dto/query-ingredient.dto.ts}`, 修改 `apps/api/src/app.module.ts`

- [ ] **Step 1: 创建 DTOs**

`apps/api/src/ingredients/dto/create-ingredient.dto.ts`:
```typescript
import { IsString, MinLength, MaxLength, IsIn, IsOptional } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { INGREDIENT_CATEGORIES, IngredientCategory } from '@mymenu/shared-types';

export class CreateIngredientDto {
  @ApiProperty() @IsString() @MinLength(1) @MaxLength(50) name!: string;
  @ApiProperty({ enum: INGREDIENT_CATEGORIES })
  @IsIn(INGREDIENT_CATEGORIES as readonly string[]) category!: IngredientCategory;
  @ApiProperty({ required: false, default: 'g' })
  @IsOptional() @IsString() @MaxLength(10) defaultUnit?: string;
}
```

`apps/api/src/ingredients/dto/query-ingredient.dto.ts`:
```typescript
import { IsOptional, IsString } from 'class-validator';
export class QueryIngredientDto { @IsOptional() @IsString() search?: string; }
```

- [ ] **Step 2: 创建 ingredients.service.ts**

```typescript
import { Injectable, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateIngredientDto } from './dto/create-ingredient.dto';
import { QueryIngredientDto } from './dto/query-ingredient.dto';

@Injectable()
export class IngredientsService {
  constructor(private prisma: PrismaService) {}

  async findAll(query: QueryIngredientDto) {
    const where = query.search ? { name: { contains: query.search, mode: 'insensitive' as const } } : undefined;
    return this.prisma.ingredient.findMany({ where, orderBy: { name: 'asc' }, take: 50 });
  }

  async create(dto: CreateIngredientDto) {
    const existing = await this.prisma.ingredient.findUnique({ where: { name: dto.name } });
    if (existing) throw new ConflictException('该食材已存在');
    return this.prisma.ingredient.create({
      data: { name: dto.name, category: dto.category, defaultUnit: dto.defaultUnit || 'g' },
    });
  }
}
```

- [ ] **Step 3: 创建 ingredients.controller.ts**

```typescript
import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IngredientsService } from './ingredients.service';
import { CreateIngredientDto } from './dto/create-ingredient.dto';
import { QueryIngredientDto } from './dto/query-ingredient.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';

@ApiTags('ingredients') @ApiBearerAuth() @UseGuards(JwtAuthGuard)
@Controller('ingredients')
export class IngredientsController {
  constructor(private service: IngredientsService) {}
  @Get() findAll(@Query() query: QueryIngredientDto) { return this.service.findAll(query); }
  @Post() create(@Body() dto: CreateIngredientDto) { return this.service.create(dto); }
}
```

- [ ] **Step 4: 创建 ingredients.module.ts**

```typescript
import { Module } from '@nestjs/common';
import { IngredientsService } from './ingredients.service';
import { IngredientsController } from './ingredients.controller';

@Module({ controllers: [IngredientsController], providers: [IngredientsService], exports: [IngredientsService] })
export class IngredientsModule {}
```

- [ ] **Step 5: 在 app.module.ts 注册**

```typescript
import { IngredientsModule } from './ingredients/ingredients.module';
// 在 imports 数组中添加 IngredientsModule
```

- [ ] **Step 6: 创建 e2e 测试**

`apps/api/test/ingredients.e2e-spec.ts`:
```typescript
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';

describe('Ingredients (e2e)', () => {
  let app: INestApplication; let token: string;

  beforeAll(async () => {
    const m = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = m.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();
    const res = await request(app.getHttpServer()).post('/api/auth/register')
      .send({ email: `ing-${Date.now()}@test.com`, password: 'password123', name: 'I' });
    token = res.body.token;
  });
  afterAll(async () => { await app.close(); });

  it('GET - 需鉴权', () => request(app.getHttpServer()).get('/api/ingredients').expect(401));

  it('POST - 创建', async () => {
    const res = await request(app.getHttpServer()).post('/api/ingredients')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: `鸡腿-${Date.now()}`, category: '肉禽', defaultUnit: '个' }).expect(201);
    expect(res.body.name).toContain('鸡腿-');
  });

  it('POST - 重复', async () => {
    const name = `重复-${Date.now()}`;
    await request(app.getHttpServer()).post('/api/ingredients').set('Authorization', `Bearer ${token}`)
      .send({ name, category: '蔬菜' }).expect(201);
    await request(app.getHttpServer()).post('/api/ingredients').set('Authorization', `Bearer ${token}`)
      .send({ name, category: '蔬菜' }).expect(409);
  });

  it('GET?search - 搜索', async () => {
    const res = await request(app.getHttpServer()).get('/api/ingredients?search=鸡')
      .set('Authorization', `Bearer ${token}`).expect(200);
    expect(Array.isArray(res.body)).toBe(true);
  });
});
```

- [ ] **Step 7: 运行测试 + 提交**

```bash
docker compose -f docker-compose.dev.yml run --rm api pnpm test:e2e
git add apps/api/src/ingredients/ apps/api/test/ingredients.e2e-spec.ts apps/api/src/app.module.ts
git commit -m "feat(ingredients): add ingredients CRUD API with e2e tests"
```

---

## Task P1.2: 菜谱 DTO + Service

**Files:**
- Create: `apps/api/src/recipes/dto/{create-recipe,update-recipe,filter-recipe}.dto.ts`, `apps/api/src/recipes/recipes.service.ts`

- [ ] **Step 1: 创建 create-recipe.dto.ts**

```typescript
import { Type } from 'class-transformer';
import {
  IsString, IsInt, Min, IsEnum, IsOptional, IsArray, ValidateNested, MinLength, MaxLength, ArrayMinSize,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { DishType, Difficulty } from '@mymenu/shared-types';

export class CreateRecipeIngredientDto {
  @ApiProperty() @IsString() ingredientId!: string;
  @ApiProperty() @IsInt() @Min(1) quantity!: number;
  @ApiProperty() @IsString() unit!: string;
  @ApiProperty({ required: false }) @IsOptional() @IsString() note?: string;
}

export class CreateRecipeStepDto {
  @ApiProperty() @IsInt() @Min(1) order!: number;
  @ApiProperty() @IsString() description!: string;
}

export class CreateRecipeDto {
  @ApiProperty() @IsString() @MinLength(1) @MaxLength(100) name!: string;
  @ApiProperty({ enum: DishType }) @IsEnum(DishType) dishType!: DishType;
  @ApiProperty({ required: false }) @IsOptional() @IsString() @MaxLength(50) cuisine?: string;
  @ApiProperty({ enum: Difficulty }) @IsEnum(Difficulty) difficulty!: Difficulty;
  @ApiProperty() @IsInt() @Min(1) durationMin!: number;
  @ApiProperty({ required: false }) @IsOptional() @IsString() @MaxLength(2000) description?: string;
  @ApiProperty({ type: [CreateRecipeIngredientDto] })
  @IsArray() @ArrayMinSize(1) @ValidateNested({ each: true }) @Type(() => CreateRecipeIngredientDto)
  ingredients!: CreateRecipeIngredientDto[];
  @ApiProperty({ type: [CreateRecipeStepDto] })
  @IsArray() @ArrayMinSize(1) @ValidateNested({ each: true }) @Type(() => CreateRecipeStepDto)
  steps!: CreateRecipeStepDto[];
}
```

- [ ] **Step 2: 创建 update-recipe.dto.ts**

```typescript
import { PartialType } from '@nestjs/swagger';
import { CreateRecipeDto } from './create-recipe.dto';
export class UpdateRecipeDto extends PartialType(CreateRecipeDto) {}
```

- [ ] **Step 3: 创建 filter-recipe.dto.ts**

```typescript
import { IsEnum, IsOptional, IsString, IsInt, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { DishType, Difficulty } from '@mymenu/shared-types';

export class FilterRecipeDto {
  @IsOptional() @IsEnum(DishType) dishType?: DishType;
  @IsOptional() @IsString() cuisine?: string;
  @IsOptional() @IsEnum(Difficulty) difficulty?: Difficulty;
  @IsOptional() @IsString() search?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) pageSize?: number;
}
```

- [ ] **Step 4: 创建 recipes.service.ts**

```typescript
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateRecipeDto } from './dto/create-recipe.dto';
import { UpdateRecipeDto } from './dto/update-recipe.dto';
import { FilterRecipeDto } from './dto/filter-recipe.dto';
import { BusinessException } from '../common/exceptions/business.exception';

@Injectable()
export class RecipesService {
  constructor(private prisma: PrismaService) {}

  async findAll(userId: string, filter: FilterRecipeDto) {
    const page = filter.page ?? 1;
    const pageSize = filter.pageSize ?? 20;
    const where: any = { userId };
    if (filter.dishType) where.dishType = filter.dishType;
    if (filter.cuisine) where.cuisine = filter.cuisine;
    if (filter.difficulty) where.difficulty = filter.difficulty;
    if (filter.search) where.name = { contains: filter.search, mode: 'insensitive' };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.recipe.findMany({
        where, orderBy: { updatedAt: 'desc' },
        skip: (page - 1) * pageSize, take: pageSize,
        include: { ingredients: { include: { ingredient: true } } },
      }),
      this.prisma.recipe.count({ where }),
    ]);
    return { items, total, page, pageSize };
  }

  async findOne(userId: string, id: string) {
    const recipe = await this.prisma.recipe.findFirst({
      where: { id, userId },
      include: {
        ingredients: { include: { ingredient: true }, orderBy: { id: 'asc' } },
        steps: { orderBy: { order: 'asc' } },
      },
    });
    if (!recipe) throw new NotFoundException('菜谱不存在');
    return recipe;
  }

  async create(userId: string, dto: CreateRecipeDto) {
    return this.prisma.recipe.create({
      data: {
        userId, name: dto.name, dishType: dto.dishType,
        cuisine: dto.cuisine, difficulty: dto.difficulty, durationMin: dto.durationMin,
        description: dto.description,
        ingredients: { create: dto.ingredients.map((i) => ({
          ingredientId: i.ingredientId, quantity: i.quantity, unit: i.unit, note: i.note,
        })) },
        steps: { create: dto.steps.map((s) => ({ order: s.order, description: s.description })) },
      },
      include: { ingredients: { include: { ingredient: true } }, steps: true },
    });
  }

  async update(userId: string, id: string, dto: UpdateRecipeDto) {
    const existing = await this.prisma.recipe.findFirst({ where: { id, userId } });
    if (!existing) throw new NotFoundException('菜谱不存在');

    const data: any = {};
    if (dto.name !== undefined) data.name = dto.name;
    if (dto.dishType !== undefined) data.dishType = dto.dishType;
    if (dto.cuisine !== undefined) data.cuisine = dto.cuisine;
    if (dto.difficulty !== undefined) data.difficulty = dto.difficulty;
    if (dto.durationMin !== undefined) data.durationMin = dto.durationMin;
    if (dto.description !== undefined) data.description = dto.description;

    if (dto.ingredients) {
      await this.prisma.recipeIngredient.deleteMany({ where: { recipeId: id } });
      data.ingredients = { create: dto.ingredients.map((i) => ({
        ingredientId: i.ingredientId, quantity: i.quantity, unit: i.unit, note: i.note,
      })) };
    }
    if (dto.steps) {
      await this.prisma.step.deleteMany({ where: { recipeId: id } });
      data.steps = { create: dto.steps.map((s) => ({ order: s.order, description: s.description })) };
    }

    return this.prisma.recipe.update({
      where: { id }, data,
      include: { ingredients: { include: { ingredient: true } }, steps: true },
    });
  }

  async remove(userId: string, id: string) {
    const existing = await this.prisma.recipe.findFirst({ where: { id, userId } });
    if (!existing) throw new NotFoundException('菜谱不存在');
    const referenced = await this.prisma.menuItem.count({ where: { recipeId: id } });
    if (referenced > 0) {
      throw new BusinessException(`该菜谱被 ${referenced} 个菜单引用，请先删除相关菜单`, 'RECIPE_REFERENCED');
    }
    await this.prisma.recipe.delete({ where: { id } });
  }
}
```

- [ ] **Step 5: 提交**

```bash
git add apps/api/src/recipes/
git commit -m "feat(recipes): add recipe DTOs and service"
```

---

## Task P1.3: 菜谱 Controller + Module + E2E 测试

**Files:**
- Create: `apps/api/src/recipes/{recipes.controller.ts,recipes.module.ts}`, `apps/api/test/recipes.e2e-spec.ts`, 修改 `apps/api/src/app.module.ts`

- [ ] **Step 1: 创建 recipes.controller.ts**

```typescript
import { Body, Controller, Delete, Get, Param, Post, Put, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RecipesService } from './recipes.service';
import { CreateRecipeDto } from './dto/create-recipe.dto';
import { UpdateRecipeDto } from './dto/update-recipe.dto';
import { FilterRecipeDto } from './dto/filter-recipe.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@ApiTags('recipes') @ApiBearerAuth() @UseGuards(JwtAuthGuard)
@Controller('recipes')
export class RecipesController {
  constructor(private service: RecipesService) {}

  @Get() findAll(@CurrentUser() u: { userId: string }, @Query() filter: FilterRecipeDto) {
    return this.service.findAll(u.userId, filter);
  }
  @Get(':id') findOne(@CurrentUser() u: { userId: string }, @Param('id') id: string) {
    return this.service.findOne(u.userId, id);
  }
  @Post() create(@CurrentUser() u: { userId: string }, @Body() dto: CreateRecipeDto) {
    return this.service.create(u.userId, dto);
  }
  @Put(':id') update(@CurrentUser() u: { userId: string }, @Param('id') id: string, @Body() dto: UpdateRecipeDto) {
    return this.service.update(u.userId, id, dto);
  }
  @Delete(':id') async remove(@CurrentUser() u: { userId: string }, @Param('id') id: string) {
    await this.service.remove(u.userId, id);
    return { message: '已删除' };
  }
}
```

- [ ] **Step 2: 创建 recipes.module.ts**

```typescript
import { Module } from '@nestjs/common';
import { RecipesService } from './recipes.service';
import { RecipesController } from './recipes.controller';
@Module({ controllers: [RecipesController], providers: [RecipesService], exports: [RecipesService] })
export class RecipesModule {}
```

- [ ] **Step 3: 在 app.module.ts 注册 RecipesModule**

- [ ] **Step 4: 创建 recipes.e2e-spec.ts**

```typescript
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';

describe('Recipes (e2e)', () => {
  let app: INestApplication; let token: string; let ingredientId: string; let recipeId: string;

  beforeAll(async () => {
    const m = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = m.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();

    const auth = await request(app.getHttpServer()).post('/api/auth/register')
      .send({ email: `r-${Date.now()}@test.com`, password: 'password123', name: 'R' });
    token = auth.body.token;

    const ing = await request(app.getHttpServer()).post('/api/ingredients')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: `鸡蛋-${Date.now()}`, category: '肉禽' });
    ingredientId = ing.body.id;
  });
  afterAll(async () => { await app.close(); });

  it('POST - 创建菜谱', async () => {
    const res = await request(app.getHttpServer()).post('/api/recipes')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: '测试番茄炒蛋', dishType: 'SMALL_MEAT', difficulty: 'EASY', durationMin: 10, cuisine: '家常',
        ingredients: [{ ingredientId, quantity: 3, unit: '个' }],
        steps: [{ order: 1, description: '打散鸡蛋' }, { order: 2, description: '炒熟' }],
      }).expect(201);
    expect(res.body.name).toBe('测试番茄炒蛋');
    recipeId = res.body.id;
  });

  it('GET - 列表', async () => {
    const res = await request(app.getHttpServer()).get('/api/recipes')
      .set('Authorization', `Bearer ${token}`).expect(200);
    expect(res.body.items.length).toBeGreaterThan(0);
  });

  it('GET :id - 详情', async () => {
    const res = await request(app.getHttpServer()).get(`/api/recipes/${recipeId}`)
      .set('Authorization', `Bearer ${token}`).expect(200);
    expect(res.body.ingredients.length).toBe(1);
    expect(res.body.steps.length).toBe(2);
  });

  it('PUT :id - 更新', async () => {
    const res = await request(app.getHttpServer()).put(`/api/recipes/${recipeId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: '改名后' }).expect(200);
    expect(res.body.name).toBe('改名后');
  });

  it('DELETE :id - 删除', async () => {
    await request(app.getHttpServer()).delete(`/api/recipes/${recipeId}`)
      .set('Authorization', `Bearer ${token}`).expect(200);
    await request(app.getHttpServer()).get(`/api/recipes/${recipeId}`)
      .set('Authorization', `Bearer ${token}`).expect(404);
  });
});
```

- [ ] **Step 5: 运行 + 提交**

```bash
docker compose -f docker-compose.dev.yml run --rm api pnpm test:e2e
git add apps/api/src/recipes/ apps/api/test/recipes.e2e-spec.ts apps/api/src/app.module.ts
git commit -m "feat(recipes): add recipe controller, module, e2e tests"
```

---

## Task P1.4: 前端菜谱库 + 食材 UI 组件

**Files:**
- Create: `apps/web/src/lib/{recipes.ts,ingredients.ts}`, `apps/web/src/components/ui/{badge,select,textarea}.tsx`, `apps/web/src/components/recipe/RecipeCard.tsx`, `apps/web/src/pages/RecipeListPage.tsx`, 修改 `apps/web/src/router.tsx`

- [ ] **Step 1: 创建 src/lib/recipes.ts**

```typescript
import { api } from './api';
import type { Recipe, RecipeFilter } from '@mymenu/shared-types';

export interface RecipeListResponse { items: Recipe[]; total: number; page: number; pageSize: number; }
export async function fetchRecipes(filter: RecipeFilter): Promise<RecipeListResponse> {
  const { data } = await api.get('/recipes', { params: filter });
  return data;
}
export async function fetchRecipe(id: string): Promise<Recipe> {
  const { data } = await api.get(`/recipes/${id}`); return data;
}
export async function createRecipe(payload: Partial<Recipe> & { ingredients: any[]; steps: any[] }): Promise<Recipe> {
  const { data } = await api.post('/recipes', payload); return data;
}
export async function updateRecipe(id: string, payload: Partial<Recipe> & { ingredients?: any[]; steps?: any[] }): Promise<Recipe> {
  const { data } = await api.put(`/recipes/${id}`, payload); return data;
}
export async function deleteRecipe(id: string): Promise<void> { await api.delete(`/recipes/${id}`); }
```

- [ ] **Step 2: 创建 src/lib/ingredients.ts**

```typescript
import { api } from './api';
import type { Ingredient } from '@mymenu/shared-types';

export async function fetchIngredients(search?: string): Promise<Ingredient[]> {
  const { data } = await api.get('/ingredients', { params: { search } }); return data;
}
export async function createIngredient(payload: { name: string; category: string; defaultUnit?: string }): Promise<Ingredient> {
  const { data } = await api.post('/ingredients', payload); return data;
}
```

- [ ] **Step 3: 创建 ui/badge.tsx**

```typescript
import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold',
  {
    variants: {
      variant: {
        default: 'border-transparent bg-primary text-primary-foreground',
        secondary: 'border-transparent bg-secondary text-secondary-foreground',
        outline: 'text-foreground',
        meat: 'border-transparent bg-red-100 text-red-800',
        'small-meat': 'border-transparent bg-orange-100 text-orange-800',
        veg: 'border-transparent bg-green-100 text-green-800',
        soup: 'border-transparent bg-blue-100 text-blue-800',
        cold: 'border-transparent bg-purple-100 text-purple-800',
      },
    },
    defaultVariants: { variant: 'default' },
  },
);
export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof badgeVariants> {}
export function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}
```

- [ ] **Step 4: 创建 ui/select.tsx 和 ui/textarea.tsx**

`apps/web/src/components/ui/select.tsx`:
```typescript
import * as React from 'react';
import { cn } from '@/lib/utils';
export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, children, ...props }, ref) => (
    <select ref={ref} className={cn(
      'flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50',
      className)} {...props}>{children}</select>
  ),
);
Select.displayName = 'Select';
```

`apps/web/src/components/ui/textarea.tsx`:
```typescript
import * as React from 'react';
import { cn } from '@/lib/utils';
export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => (
    <textarea ref={ref} className={cn(
      'flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50',
      className)} {...props} />
  ),
);
Textarea.displayName = 'Textarea';
```

- [ ] **Step 5: 创建 RecipeCard.tsx**

```typescript
import { Link } from 'react-router-dom';
import type { Recipe } from '@mymenu/shared-types';
import { DISH_TYPE_LABELS, DIFFICULTY_LABELS } from '@mymenu/shared-types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

const dishTypeVariant: Record<string, 'meat' | 'small-meat' | 'veg' | 'soup' | 'cold'> = {
  MEAT: 'meat', SMALL_MEAT: 'small-meat', VEG: 'veg', SOUP: 'soup', COLD: 'cold',
};

export function RecipeCard({ recipe }: { recipe: Recipe }) {
  return (
    <Link to={`/recipes/${recipe.id}`}>
      <Card className="hover:shadow-md transition-shadow cursor-pointer h-full">
        <CardHeader>
          <div className="flex items-start justify-between gap-2">
            <CardTitle className="text-lg">{recipe.name}</CardTitle>
            <Badge variant={dishTypeVariant[recipe.dishType]}>{DISH_TYPE_LABELS[recipe.dishType]}</Badge>
          </div>
        </CardHeader>
        <CardContent>
          <div className="text-sm text-muted-foreground space-y-1">
            {recipe.cuisine && <div>菜系: {recipe.cuisine}</div>}
            <div>难度: {DIFFICULTY_LABELS[recipe.difficulty]}</div>
            <div>耗时: {recipe.durationMin} 分钟</div>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
```

- [ ] **Step 6: 创建 RecipeListPage.tsx**

```typescript
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchRecipes } from '@/lib/recipes';
import { RecipeCard } from '@/components/recipe/RecipeCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import type { DishType, RecipeFilter } from '@mymenu/shared-types';
import { DISH_TYPE_LABELS } from '@mymenu/shared-types';
import { Plus, Search } from 'lucide-react';

export default function RecipeListPage() {
  const [recipes, setRecipes] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [dishType, setDishType] = useState<string>('');
  const [loading, setLoading] = useState(true);

  useEffect(() => { load(); }, [dishType]);

  async function load() {
    setLoading(true);
    const filter: RecipeFilter = { pageSize: 50 };
    if (search) filter.search = search;
    if (dishType) filter.dishType = dishType as DishType;
    const res = await fetchRecipes(filter);
    setRecipes(res.items); setLoading(false);
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">菜谱库</h1>
        <Button asChild><Link to="/recipes/new"><Plus className="w-4 h-4 mr-1" /> 新建菜谱</Link></Button>
      </div>
      <div className="flex gap-3">
        <form onSubmit={(e) => { e.preventDefault(); load(); }} className="flex-1 flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-3 w-4 h-4 text-muted-foreground" />
            <Input placeholder="搜索菜谱..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
          </div>
          <Button type="submit" variant="secondary">搜索</Button>
        </form>
        <Select value={dishType} onChange={(e) => setDishType(e.target.value)} className="w-40">
          <option value="">全部类型</option>
          {Object.entries(DISH_TYPE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </Select>
      </div>
      {loading ? <p className="text-muted-foreground">加载中...</p>
        : recipes.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            <p>还没有菜谱</p>
            <Button asChild className="mt-4"><Link to="/recipes/new">创建第一个菜谱</Link></Button>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {recipes.map((r) => <RecipeCard key={r.id} recipe={r} />)}
          </div>
        )}
      <p className="text-sm text-muted-foreground">共 {recipes.length} 道菜谱</p>
    </div>
  );
}
```

- [ ] **Step 7: 修改 router.tsx 添加 recipes 路由**

```typescript
{ path: 'recipes', element: <RecipeListPage /> },
{ path: 'recipes/new', element: <RecipeEditPage /> },
{ path: 'recipes/:id', element: <RecipeDetailPage /> },
{ path: 'recipes/:id/edit', element: <RecipeEditPage /> },
```

并在顶部 import 对应页面（RecipeEditPage 和 RecipeDetailPage 后续任务创建）。

- [ ] **Step 8: 提交**

```bash
git add apps/web/src/
git commit -m "feat(web): add recipe list page with search/filter"
```

---

## Task P1.5: 食材自动补全组件

**Files:**
- Create: `apps/web/src/components/recipe/IngredientAutocomplete.tsx`

- [ ] **Step 1: 创建 IngredientAutocomplete.tsx**

```typescript
import { useState, useEffect, useRef } from 'react';
import { fetchIngredients, createIngredient } from '@/lib/ingredients';
import { INGREDIENT_CATEGORIES } from '@mymenu/shared-types';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { getErrorMessage } from '@/lib/api';
import { Plus } from 'lucide-react';

interface Props {
  value: { id: string; name: string } | null;
  onChange: (val: { id: string; name: string }) => void;
}

export default function IngredientAutocomplete({ value, onChange }: Props) {
  const [query, setQuery] = useState(value?.name || '');
  const [suggestions, setSuggestions] = useState<{ id: string; name: string }[]>([]);
  const [open, setOpen] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [newCategory, setNewCategory] = useState('其他');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');
  const debounceRef = useRef<number | null>(null);

  useEffect(() => {
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    debounceRef.current = window.setTimeout(async () => {
      if (query.trim().length > 0) {
        const results = await fetchIngredients(query);
        setSuggestions(results.map((r) => ({ id: r.id, name: r.name })));
        setOpen(true);
        setShowCreate(results.length === 0);
      } else { setSuggestions([]); setOpen(false); setShowCreate(false); }
    }, 200);
    return () => { if (debounceRef.current) window.clearTimeout(debounceRef.current); };
  }, [query]);

  async function handleCreate() {
    if (!query.trim()) return;
    setCreating(true); setError('');
    try {
      const ing = await createIngredient({ name: query.trim(), category: newCategory });
      onChange({ id: ing.id, name: ing.name });
      setOpen(false); setShowCreate(false);
    } catch (e) { setError(getErrorMessage(e)); } finally { setCreating(false); }
  }

  return (
    <div className="relative">
      <Input value={query} onChange={(e) => setQuery(e.target.value)}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 200)}
        placeholder="食材名（如 鸡蛋）" />
      {open && (suggestions.length > 0 || showCreate) && (
        <div className="absolute z-10 top-full mt-1 w-full bg-card border rounded-md shadow-lg max-h-60 overflow-auto">
          {suggestions.map((s) => (
            <div key={s.id} className="px-3 py-2 hover:bg-accent cursor-pointer"
              onMouseDown={() => { onChange(s); setQuery(s.name); setOpen(false); }}>
              {s.name}
            </div>
          ))}
          {showCreate && (
            <div className="px-3 py-2 border-t bg-muted/30">
              <p className="text-sm mb-2">未找到「{query}」，创建新食材：</p>
              <div className="flex gap-2">
                <select value={newCategory} onChange={(e) => setNewCategory(e.target.value)}
                  className="flex h-9 rounded-md border border-input bg-background px-2 text-sm">
                  {INGREDIENT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <Button size="sm" onClick={handleCreate} disabled={creating}>
                  <Plus className="w-3 h-3 mr-1" /> 创建
                </Button>
              </div>
              {error && <p className="text-xs text-destructive mt-1">{error}</p>}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 2: 提交**

```bash
git add apps/web/src/components/recipe/IngredientAutocomplete.tsx
git commit -m "feat(web): add ingredient autocomplete with create-new flow"
```

---

## Task P1.6: 菜谱表单（创建/编辑）

**Files:**
- Create: `apps/web/src/components/recipe/StepEditor.tsx`, `apps/web/src/components/recipe/RecipeForm.tsx`, `apps/web/src/pages/RecipeEditPage.tsx`

- [ ] **Step 1: 创建 StepEditor.tsx**

```typescript
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Trash2, Plus } from 'lucide-react';

interface Step { order: number; description: string; }
interface Props { steps: Step[]; onChange: (steps: Step[]) => void; }

export default function StepEditor({ steps, onChange }: Props) {
  function update(i: number, description: string) { onChange(steps.map((s, idx) => idx === i ? { ...s, description } : s)); }
  function add() { onChange([...steps, { order: steps.length + 1, description: '' }]); }
  function remove(i: number) { onChange(steps.filter((_, idx) => idx !== i).map((s, idx) => ({ ...s, order: idx + 1 }))); }

  return (
    <div className="space-y-3">
      {steps.map((s, i) => (
        <div key={i} className="flex gap-2">
          <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-sm font-semibold">{s.order}</div>
          <Textarea value={s.description} onChange={(e) => update(i, e.target.value)} placeholder={`第 ${s.order} 步...`} rows={2} className="flex-1" />
          <Button type="button" variant="ghost" size="icon" onClick={() => remove(i)}><Trash2 className="w-4 h-4" /></Button>
        </div>
      ))}
      <Button type="button" variant="outline" size="sm" onClick={add}><Plus className="w-4 h-4 mr-1" /> 添加步骤</Button>
    </div>
  );
}
```

- [ ] **Step 2: 创建 RecipeForm.tsx**

```typescript
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import IngredientAutocomplete from './IngredientAutocomplete';
import StepEditor from './StepEditor';
import { createRecipe, updateRecipe } from '@/lib/recipes';
import { getErrorMessage } from '@/lib/api';
import { DISH_TYPE_LABELS, DIFFICULTY_LABELS } from '@mymenu/shared-types';
import type { Recipe } from '@mymenu/shared-types';
import { Trash2, Plus } from 'lucide-react';

interface IngredientRow {
  ingredientId: string; ingredientName: string;
  quantity: number; unit: string; note: string;
}

export default function RecipeForm({ initial, onSaved }: { initial?: Recipe; onSaved?: (r: Recipe) => void }) {
  const navigate = useNavigate();
  const [name, setName] = useState(initial?.name || '');
  const [dishType, setDishType] = useState(initial?.dishType || 'VEG');
  const [cuisine, setCuisine] = useState(initial?.cuisine || '');
  const [difficulty, setDifficulty] = useState(initial?.difficulty || 'EASY');
  const [durationMin, setDurationMin] = useState(initial?.durationMin || 10);
  const [description, setDescription] = useState(initial?.description || '');
  const [ingredients, setIngredients] = useState<IngredientRow[]>(
    initial?.ingredients?.map((i: any) => ({
      ingredientId: i.ingredientId, ingredientName: i.ingredient?.name || '',
      quantity: i.quantity, unit: i.unit, note: i.note || '',
    })) || [],
  );
  const [steps, setSteps] = useState<{ order: number; description: string }[]>(
    initial?.steps?.map((s) => ({ order: s.order, description: s.description })) || [{ order: 1, description: '' }],
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  function setIngredient(i: number, patch: Partial<IngredientRow>) {
    setIngredients(ingredients.map((row, idx) => idx === i ? { ...row, ...patch } : row));
  }
  function addIngredient() {
    setIngredients([...ingredients, { ingredientId: '', ingredientName: '', quantity: 1, unit: 'g', note: '' }]);
  }
  function removeIngredient(i: number) { setIngredients(ingredients.filter((_, idx) => idx !== i)); }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault(); setError(''); setSubmitting(true);
    try {
      const payload = {
        name, dishType, cuisine: cuisine || undefined, difficulty, durationMin, description: description || undefined,
        ingredients: ingredients.filter((i) => i.ingredientId).map((i) => ({
          ingredientId: i.ingredientId, quantity: Number(i.quantity), unit: i.unit, note: i.note || undefined,
        })),
        steps: steps.filter((s) => s.description.trim()),
      };
      const saved = initial ? await updateRecipe(initial.id, payload) : await createRecipe(payload);
      if (onSaved) onSaved(saved); else navigate(`/recipes/${saved.id}`);
    } catch (e) { setError(getErrorMessage(e)); } finally { setSubmitting(false); }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <Card>
        <CardHeader><CardTitle>基本信息</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2"><Label>菜名 *</Label><Input value={name} onChange={(e) => setName(e.target.value)} required /></div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="space-y-2"><Label>类型 *</Label>
              <Select value={dishType} onChange={(e) => setDishType(e.target.value as any)}>
                {Object.entries(DISH_TYPE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </Select></div>
            <div className="space-y-2"><Label>菜系</Label><Input value={cuisine} onChange={(e) => setCuisine(e.target.value)} placeholder="家常" /></div>
            <div className="space-y-2"><Label>难度 *</Label>
              <Select value={difficulty} onChange={(e) => setDifficulty(e.target.value as any)}>
                {Object.entries(DIFFICULTY_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </Select></div>
            <div className="space-y-2"><Label>耗时(分钟) *</Label><Input type="number" min={1} value={durationMin} onChange={(e) => setDurationMin(Number(e.target.value))} required /></div>
          </div>
          <div className="space-y-2"><Label>简介</Label><Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} /></div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>食材清单</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {ingredients.map((ing, i) => (
            <div key={i} className="grid grid-cols-12 gap-2 items-start">
              <div className="col-span-5">
                <IngredientAutocomplete value={ing.ingredientId ? { id: ing.ingredientId, name: ing.ingredientName } : null}
                  onChange={(v) => setIngredient(i, { ingredientId: v.id, ingredientName: v.name })} />
              </div>
              <div className="col-span-2"><Input type="number" min={0.1} step={0.1} value={ing.quantity} onChange={(e) => setIngredient(i, { quantity: Number(e.target.value) })} /></div>
              <div className="col-span-2"><Input value={ing.unit} onChange={(e) => setIngredient(i, { unit: e.target.value })} placeholder="个/g" /></div>
              <div className="col-span-2"><Input value={ing.note} onChange={(e) => setIngredient(i, { note: e.target.value })} placeholder="备注" /></div>
              <div className="col-span-1"><Button type="button" variant="ghost" size="icon" onClick={() => removeIngredient(i)}><Trash2 className="w-4 h-4" /></Button></div>
            </div>
          ))}
          <Button type="button" variant="outline" size="sm" onClick={addIngredient}><Plus className="w-4 h-4 mr-1" /> 添加食材</Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>制作步骤</CardTitle></CardHeader>
        <CardContent><StepEditor steps={steps} onChange={setSteps} /></CardContent>
      </Card>

      {error && <p className="text-sm text-destructive">{error}</p>}
      <div className="flex gap-3">
        <Button type="submit" disabled={submitting}>{submitting ? '保存中...' : (initial ? '保存修改' : '创建菜谱')}</Button>
        <Button type="button" variant="outline" onClick={() => navigate(-1)}>取消</Button>
      </div>
    </form>
  );
}
```

- [ ] **Step 3: 创建 RecipeEditPage.tsx**

```typescript
import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { fetchRecipe } from '@/lib/recipes';
import RecipeForm from '@/components/recipe/RecipeForm';
import type { Recipe } from '@mymenu/shared-types';

export default function RecipeEditPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => { if (id) fetchRecipe(id).then(setRecipe).finally(() => setLoading(false)); }, [id]);

  if (loading) return <p className="text-muted-foreground">加载中...</p>;
  if (!recipe) return <p>菜谱不存在</p>;

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">{recipe.id ? `编辑：${recipe.name}` : '新建菜谱'}</h1>
      <RecipeForm initial={recipe} onSaved={() => navigate(`/recipes/${recipe.id}`)} />
    </div>
  );
}
```

- [ ] **Step 4: 验证 + 提交**

```bash
# 访问 http://localhost:5173/recipes/new
# 测试：填写 → 选食材（自动补全）→ 添加步骤 → 提交
git add apps/web/src/
git commit -m "feat(web): add recipe create/edit form with autocomplete"
```

---

## Task P1.7: 菜谱详情页 + 删除

**Files:**
- Create: `apps/web/src/pages/RecipeDetailPage.tsx`

- [ ] **Step 1: 创建 RecipeDetailPage.tsx**

```typescript
import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { fetchRecipe, deleteRecipe } from '@/lib/recipes';
import type { Recipe } from '@mymenu/shared-types';
import { DISH_TYPE_LABELS, DIFFICULTY_LABELS } from '@mymenu/shared-types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ArrowLeft, Edit, Trash2 } from 'lucide-react';
import { getErrorMessage } from '@/lib/api';

export default function RecipeDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [recipe, setRecipe] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => { if (id) fetchRecipe(id).then(setRecipe).catch((e) => setError(getErrorMessage(e))).finally(() => setLoading(false)); }, [id]);

  async function onDelete() {
    if (!recipe || !confirm(`确定要删除「${recipe.name}」吗？`)) return;
    try { await deleteRecipe(recipe.id); navigate('/recipes'); } catch (e) { setError(getErrorMessage(e)); }
  }

  if (loading) return <p className="text-muted-foreground">加载中...</p>;
  if (!recipe) return <p className="text-muted-foreground">菜谱不存在</p>;

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center justify-between">
        <Button asChild variant="ghost"><Link to="/recipes"><ArrowLeft className="w-4 h-4 mr-1" /> 返回菜谱库</Link></Button>
        <div className="flex gap-2">
          <Button asChild variant="outline"><Link to={`/recipes/${recipe.id}/edit`}><Edit className="w-4 h-4 mr-1" /> 编辑</Link></Button>
          <Button variant="destructive" onClick={onDelete}><Trash2 className="w-4 h-4 mr-1" /> 删除</Button>
        </div>
      </div>

      <div>
        <h1 className="text-3xl font-bold mb-2">{recipe.name}</h1>
        <div className="flex gap-3 text-sm text-muted-foreground">
          <Badge>{DISH_TYPE_LABELS[recipe.dishType as keyof typeof DISH_TYPE_LABELS]}</Badge>
          {recipe.cuisine && <span>· {recipe.cuisine}</span>}
          <span>· {DIFFICULTY_LABELS[recipe.difficulty as keyof typeof DIFFICULTY_LABELS]}</span>
          <span>· {recipe.durationMin} 分钟</span>
        </div>
      </div>

      {recipe.description && <p className="text-muted-foreground">{recipe.description}</p>}

      <Card>
        <CardHeader><CardTitle>🥕 食材清单（{recipe.ingredients.length} 项）</CardTitle></CardHeader>
        <CardContent>
          <table className="w-full">
            <tbody>
              {recipe.ingredients.map((i: any) => (
                <tr key={i.id} className="border-b last:border-0">
                  <td className="py-2">{i.ingredient.name}</td>
                  <td className="py-2 text-right">{i.quantity} {i.unit}</td>
                  <td className="py-2 text-muted-foreground text-sm">{i.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>📋 制作步骤</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {recipe.steps.map((s: any) => (
            <div key={s.id} className="flex gap-3">
              <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-sm font-semibold">{s.order}</div>
              <p className="flex-1 pt-1">{s.description}</p>
            </div>
          ))}
        </CardContent>
      </Card>

      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
```

- [ ] **Step 2: 验证 + 提交**

```bash
# 访问菜谱详情页，测试编辑、删除
git add apps/web/src/pages/RecipeDetailPage.tsx
git commit -m "feat(web): add recipe detail page with edit/delete"
```

---

## ✅ P1 阶段完成检查

- [ ] `/recipes` 菜谱库正常显示
- [ ] 搜索和类型过滤生效
- [ ] `/recipes/new` 创建菜谱（含食材自动补全）成功
- [ ] 菜谱详情页显示食材、步骤
- [ ] 编辑和删除功能正常
- [ ] `pnpm test:e2e` 全部测试通过
- [ ] 至少手动创建 3 道不同类型的菜谱（用于 P2 测试菜单生成）
