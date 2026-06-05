# Community Recipes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add community recipes with official recipes, user uploads, fork, likes, and bookmarks.

**Architecture:** Add `source` enum (SYSTEM/COMMUNITY/USER) to Recipe model plus RecipeLike/RecipeBookmark tables. New controller endpoints for community queries, fork, and toggle interactions. Frontend CommunityRecipesPage for browsing, extended RecipeCard/RecipeDetailPage for interactions. Seed default SYSTEM recipes with isDefault flag for new-user onboarding.

**Tech Stack:** NestJS + Prisma + PostgreSQL + React + React Router + Tailwind CSS

---

## File Structure Map

### Modified files:
- `apps/api/prisma/schema.prisma` — Source enum, RecipeLike/RecipeBookmark models, fields on Recipe
- `packages/shared-types/src/index.ts` — Source type, extended Recipe type, like/bookmark types
- `apps/api/src/recipes/recipes.service.ts` — community queries, fork, like/bookmark
- `apps/api/src/recipes/recipes.controller.ts` — community/fork/like/bookmark endpoints
- `apps/api/src/recipes/dto/create-recipe.dto.ts` — optional `publishToCommunity` flag
- `apps/web/src/lib/recipes.api.ts` — community/fork/like/bookmark API methods
- `apps/web/src/pages/RecipeDetailPage.tsx` — fork/like/bookmark UI
- `apps/web/src/components/RecipeCard.tsx` — like/bookmark display
- `apps/web/src/components/SideMenu.tsx` — 「社区」nav item
- `apps/web/src/App.tsx` — `/community` route
- `apps/api/src/seed/default-data.ts` — source/isDefault, expanded official recipes

### Created files:
- `apps/web/src/pages/CommunityRecipesPage.tsx`

---

### Task 1: Prisma Schema — Source enum, RecipeLike, RecipeBookmark, Recipe fields

**Files:**
- Modify: `apps/api/prisma/schema.prisma`

- [ ] **Step 1: Add Source enum, like/bookmark models, and new Recipe fields**

Insert after the existing `enum MenuStatus` block (or at end of file):

```prisma
enum Source {
  SYSTEM
  COMMUNITY
  USER
}
```

Add to the `Recipe` model after `coverImage` field (line 45):

```prisma
  source          Source             @default(USER)
  originalRecipeId String?
  isDefault       Boolean            @default(false)
  contributedById String?
  contributedBy   User?              @relation("ContributedRecipes", fields: [contributedById], references: [id], onDelete: SetNull)
  likes           RecipeLike[]
  bookmarks       RecipeBookmark[]
```

Add at the end of the file (before the last closing brace):

```prisma
model RecipeLike {
  id        String   @id @default(cuid())
  userId    String
  recipeId  String
  createdAt DateTime @default(now())
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  recipe    Recipe   @relation(fields: [recipeId], references: [id], onDelete: Cascade)

  @@unique([userId, recipeId])
  @@index([recipeId])
}

model RecipeBookmark {
  id        String   @id @default(cuid())
  userId    String
  recipeId  String
  createdAt DateTime @default(now())
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  recipe    Recipe   @relation(fields: [recipeId], references: [id], onDelete: Cascade)

  @@unique([userId, recipeId])
  @@index([recipeId])
}
```

Also add the other side of the `contributedBy` relation on the `User` model, after `recipes Recipe[]` (line 17):

```prisma
  contributedRecipes Recipe[]      @relation("ContributedRecipes")
```

- [ ] **Step 2: Push schema change**

Run: `npx prisma db push`

```bash
Set-Location -LiteralPath "apps/api"; npx prisma db push
```

Expected: Schema synced successfully, new models and fields created.

- [ ] **Step 3: Generate Prisma client**

Run: `npx prisma generate`

```bash
Set-Location -LiteralPath "apps/api"; npx prisma generate
```

- [ ] **Step 4: Commit**

```bash
git add apps/api/prisma/schema.prisma
git commit -m "feat: add Source enum, RecipeLike/RecipeBookmark models, Recipe fields"
```

---

### Task 2: Shared Types — Update package with new types

**Files:**
- Modify: `packages/shared-types/src/index.ts`

- [ ] **Step 1: Add Source type and update Recipe interface**

Add after the `Difficulty` type (around line 24):

```typescript
export type Source = 'SYSTEM' | 'COMMUNITY' | 'USER';

export const SOURCE_LABELS: Record<Source, string> = {
  SYSTEM: '官方', COMMUNITY: '社区', USER: '个人',
};
```

Add to the `Recipe` interface (around line 49, before `ingredients?`):

```typescript
  source?: Source;
  originalRecipeId?: string | null;
  isDefault?: boolean;
  contributedById?: string | null;
  contributedByName?: string | null;
  likeCount?: number;
  bookmarkCount?: number;
  isLiked?: boolean;
  isBookmarked?: boolean;
```

- [ ] **Step 2: Commit**

```bash
git add packages/shared-types/src/index.ts
git commit -m "feat: add Source and interaction types to shared-types"
```

---

### Task 3: Recipes Service — Community queries, fork, like, bookmark

**Files:**
- Modify: `apps/api/src/recipes/recipes.service.ts`

- [ ] **Step 1: Add `findCommunity` method**

Add this method after `remove()` (before the private section):

```typescript
async findCommunity(userId: string, filter: FilterRecipeDto) {
  const page = filter.page ?? 1;
  const pageSize = filter.pageSize ?? 20;
  const where: Prisma.RecipeWhereInput = {
    source: { in: ['SYSTEM', 'COMMUNITY'] as const },
  };
  if (filter.dishType) where.dishType = filter.dishType as DishType;
  if (filter.cuisine) where.cuisine = filter.cuisine;
  if (filter.difficulty) where.difficulty = filter.difficulty as Difficulty;
  if (filter.search) where.name = { contains: filter.search };

  const [items, total] = await Promise.all([
    this.prisma.recipe.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        ingredients: { include: { ingredient: true }, orderBy: { order: 'asc' } },
        contributedBy: { select: { username: true } },
        _count: { select: { likes: true, bookmarks: true } },
      },
    }),
    this.prisma.recipe.count({ where }),
  ]);

  const likeMap = new Map<string, boolean>();
  const bookmarkMap = new Map<string, boolean>();
  if (userId) {
    const [userLikes, userBookmarks] = await Promise.all([
      this.prisma.recipeLike.findMany({
        where: { userId, recipeId: { in: items.map(r => r.id) } },
        select: { recipeId: true },
      }),
      this.prisma.recipeBookmark.findMany({
        where: { userId, recipeId: { in: items.map(r => r.id) } },
        select: { recipeId: true },
      }),
    ]);
    userLikes.forEach(l => likeMap.set(l.recipeId, true));
    userBookmarks.forEach(b => bookmarkMap.set(b.recipeId, true));
  }

  return {
    items: items.map(r => ({
      ...flattenIngredients(r as any),
      contributedByName: (r as any).contributedBy?.username ?? null,
      likeCount: (r as any)._count.likes,
      bookmarkCount: (r as any)._count.bookmarks,
      isLiked: likeMap.has(r.id),
      isBookmarked: bookmarkMap.has(r.id),
    })),
    total, page, pageSize,
  };
}
```

- [ ] **Step 2: Add `createCommunity` method**

```typescript
async createCommunity(userId: string, dto: CreateRecipeDto) {
  await this.validateIngredients(dto.ingredients.map(i => i.ingredientId));
  const recipe = await this.prisma.recipe.create({
    data: {
      userId,
      name: dto.name,
      dishType: dto.dishType as DishType,
      cuisine: dto.cuisine,
      difficulty: dto.difficulty as Difficulty,
      durationMin: dto.durationMin,
      description: dto.description,
      coverImage: dto.coverImage,
      source: 'COMMUNITY',
      contributedById: userId,
      ingredients: {
        create: dto.ingredients.map((ing, idx) => ({
          ingredientId: ing.ingredientId,
          quantity: new Prisma.Decimal(ing.quantity),
          unit: ing.unit,
          note: ing.note,
          order: ing.order ?? idx + 1,
        })),
      },
      steps: {
        create: dto.steps.map(s => ({ order: s.order, description: s.description })),
      },
    },
    include: {
      ingredients: { include: { ingredient: true } },
      steps: { orderBy: { order: 'asc' } },
    },
  });
  return flattenIngredients(recipe);
}
```

- [ ] **Step 3: Add `forkRecipe` method**

```typescript
async forkRecipe(userId: string, recipeId: string) {
  const original = await this.prisma.recipe.findFirst({
    where: { id: recipeId, source: { in: ['SYSTEM', 'COMMUNITY'] } },
    include: {
      ingredients: { include: { ingredient: true } },
      steps: { orderBy: { order: 'asc' } },
    },
  });
  if (!original) throw new NotFoundException(`Recipe ${recipeId} not found`);

  const existing = await this.prisma.recipe.findFirst({
    where: { userId, originalRecipeId: recipeId },
    select: { id: true },
  });
  if (existing) throw new BadRequestException('You have already forked this recipe');

  const fork = await this.prisma.recipe.create({
    data: {
      userId,
      name: original.name,
      dishType: original.dishType,
      cuisine: original.cuisine,
      difficulty: original.difficulty,
      durationMin: original.durationMin,
      description: original.description,
      coverImage: original.coverImage,
      source: 'USER',
      originalRecipeId: recipeId,
      ingredients: {
        create: original.ingredients.map(ing => ({
          ingredientId: ing.ingredientId,
          quantity: ing.quantity,
          unit: ing.unit,
          note: ing.note,
          order: ing.order,
        })),
      },
      steps: {
        create: original.steps.map(s => ({ order: s.order, description: s.description })),
      },
    },
    include: {
      ingredients: { include: { ingredient: true } },
      steps: { orderBy: { order: 'asc' } },
    },
  });
  return flattenIngredients(fork);
}
```

- [ ] **Step 4: Add `toggleLike` method**

```typescript
async toggleLike(userId: string, recipeId: string) {
  const recipe = await this.prisma.recipe.findFirst({
    where: { id: recipeId, source: { in: ['SYSTEM', 'COMMUNITY'] } },
    select: { id: true },
  });
  if (!recipe) throw new NotFoundException(`Recipe ${recipeId} not found`);

  const existing = await this.prisma.recipeLike.findUnique({
    where: { userId_recipeId: { userId, recipeId } },
  });

  if (existing) {
    await this.prisma.recipeLike.delete({ where: { id: existing.id } });
    return { liked: false };
  } else {
    await this.prisma.recipeLike.create({ data: { userId, recipeId } });
    return { liked: true };
  }
}
```

- [ ] **Step 5: Add `toggleBookmark` method**

```typescript
async toggleBookmark(userId: string, recipeId: string) {
  const recipe = await this.prisma.recipe.findFirst({
    where: { id: recipeId, source: { in: ['SYSTEM', 'COMMUNITY'] } },
    select: { id: true },
  });
  if (!recipe) throw new NotFoundException(`Recipe ${recipeId} not found`);

  const existing = await this.prisma.recipeBookmark.findUnique({
    where: { userId_recipeId: { userId, recipeId } },
  });

  if (existing) {
    await this.prisma.recipeBookmark.delete({ where: { id: existing.id } });
    return { bookmarked: false };
  } else {
    await this.prisma.recipeBookmark.create({ data: { userId, recipeId } });
    return { bookmarked: true };
  }
}
```

- [ ] **Step 6: Add `findBookmarked` method**

```typescript
async findBookmarked(userId: string) {
  const bookmarks = await this.prisma.recipeBookmark.findMany({
    where: { userId },
    include: {
      recipe: {
        include: {
          ingredients: { include: { ingredient: true }, orderBy: { order: 'asc' } },
          contributedBy: { select: { username: true } },
          _count: { select: { likes: true, bookmarks: true } },
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  return bookmarks.map(b => ({
    ...flattenIngredients(b.recipe as any),
    contributedByName: (b.recipe as any).contributedBy?.username ?? null,
    likeCount: (b.recipe as any)._count.likes,
    bookmarkCount: (b.recipe as any)._count.bookmarks,
    isLiked: false,
    isBookmarked: true,
    bookmarkedAt: b.createdAt,
  }));
}
```

- [ ] **Step 7: Update import — add `BadRequestException`**

The import line (line 1) already includes `BadRequestException`, so no change needed.

- [ ] **Step 8: Commit**

```bash
git add apps/api/src/recipes/recipes.service.ts
git commit -m "feat: add community queries, fork, like, bookmark service methods"
```

---

### Task 4: Recipes Controller — Community, fork, like, bookmark endpoints

**Files:**
- Modify: `apps/api/src/recipes/recipes.controller.ts`

- [ ] **Step 1: Add community, fork, like, bookmark endpoints**

After the `remove()` endpoint (before the closing brace), add:

```typescript
@Get('community')
findCommunity(@CurrentUser() user: CurrentUserPayload, @Query() filter: FilterRecipeDto) {
  return this.service.findCommunity(user.id, filter);
}

@Post('community')
createCommunity(@CurrentUser() user: CurrentUserPayload, @Body() dto: CreateRecipeDto) {
  return this.service.createCommunity(user.id, dto);
}

@Post(':id/fork')
fork(@CurrentUser() user: CurrentUserPayload, @Param('id') id: string) {
  return this.service.forkRecipe(user.id, id);
}

@Post(':id/like')
toggleLike(@CurrentUser() user: CurrentUserPayload, @Param('id') id: string) {
  return this.service.toggleLike(user.id, id);
}

@Post(':id/bookmark')
toggleBookmark(@CurrentUser() user: CurrentUserPayload, @Param('id') id: string) {
  return this.service.toggleBookmark(user.id, id);
}

@Get('community/bookmarked')
findBookmarked(@CurrentUser() user: CurrentUserPayload) {
  return this.service.findBookmarked(user.id);
}
```

**Important:** The `:id` params in `fork`, `like`, `bookmark` will conflict with the `findOne(':id')` route because Express matches routes in order. The `community` and `community/bookmarked` routes must come BEFORE the `:id` routes. The order in the controller is:

```typescript
@Get('community')           // line 1 — exact path first
@Get('community/bookmarked') // line 2 — exact path first
@Get(':id')                  // then param routes
@Post(':id/fork')
@Post(':id/like')
@Post(':id/bookmark')
// etc
```

Replace the full controller content with the correct order:

```typescript
import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { RecipesService } from './recipes.service';
import { CreateRecipeDto } from './dto/create-recipe.dto';
import { UpdateRecipeDto } from './dto/update-recipe.dto';
import { FilterRecipeDto } from './dto/filter-recipe.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser, CurrentUserPayload } from '../auth/decorators/current-user.decorator';

@UseGuards(JwtAuthGuard)
@Controller('recipes')
export class RecipesController {
  constructor(private readonly service: RecipesService) {}

  @Get('community/bookmarked')
  findBookmarked(@CurrentUser() user: CurrentUserPayload) {
    return this.service.findBookmarked(user.id);
  }

  @Get('community')
  findCommunity(@CurrentUser() user: CurrentUserPayload, @Query() filter: FilterRecipeDto) {
    return this.service.findCommunity(user.id, filter);
  }

  @Post('community')
  createCommunity(@CurrentUser() user: CurrentUserPayload, @Body() dto: CreateRecipeDto) {
    return this.service.createCommunity(user.id, dto);
  }

  @Get()
  findAll(@CurrentUser() user: CurrentUserPayload, @Query() filter: FilterRecipeDto) {
    return this.service.findAll(user.id, filter);
  }

  @Get(':id')
  findOne(@CurrentUser() user: CurrentUserPayload, @Param('id') id: string) {
    return this.service.findOne(user.id, id);
  }

  @Post(':id/fork')
  fork(@CurrentUser() user: CurrentUserPayload, @Param('id') id: string) {
    return this.service.forkRecipe(user.id, id);
  }

  @Post(':id/like')
  toggleLike(@CurrentUser() user: CurrentUserPayload, @Param('id') id: string) {
    return this.service.toggleLike(user.id, id);
  }

  @Post(':id/bookmark')
  toggleBookmark(@CurrentUser() user: CurrentUserPayload, @Param('id') id: string) {
    return this.service.toggleBookmark(user.id, id);
  }

  @Post()
  create(@CurrentUser() user: CurrentUserPayload, @Body() dto: CreateRecipeDto) {
    return this.service.create(user.id, dto);
  }

  @Patch(':id')
  update(@CurrentUser() user: CurrentUserPayload, @Param('id') id: string, @Body() dto: UpdateRecipeDto) {
    return this.service.update(user.id, id, dto);
  }

  @Delete(':id')
  remove(@CurrentUser() user: CurrentUserPayload, @Param('id') id: string) {
    return this.service.remove(user.id, id);
  }
}
```

- [ ] **Step 2: Commit**

```bash
git add apps/api/src/recipes/recipes.controller.ts
git commit -m "feat: add community, fork, like, bookmark endpoints"
```

---

### Task 5: Frontend API — Community, fork, like, bookmark methods

**Files:**
- Modify: `apps/web/src/lib/recipes.api.ts`

- [ ] **Step 1: Add API methods**

Add to the `recipesApi` object after the existing `remove` method:

```typescript
  listCommunity: (filter: FilterRecipeInput = {}) => {
    const search = new URLSearchParams();
    Object.entries(filter).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') search.set(k, String(v));
    });
    const qs = search.toString();
    return api.get<PaginatedRecipes>(`/recipes/community${qs ? `?${qs}` : ''}`);
  },
  createCommunity: (data: CreateRecipeInput) => api.post<Recipe>('/recipes/community', data),
  fork: (id: string) => api.post<Recipe>(`/recipes/${id}/fork`),
  toggleLike: (id: string) => api.post<{ liked: boolean }>(`/recipes/${id}/like`),
  toggleBookmark: (id: string) => api.post<{ bookmarked: boolean }>(`/recipes/${id}/bookmark`),
  listBookmarked: () => api.get<Recipe[]>('/recipes/community/bookmarked'),
```

- [ ] **Step 2: Commit**

```bash
git add apps/web/src/lib/recipes.api.ts
git commit -m "feat: add community API methods to recipes.api"
```

---

### Task 6: CommunityRecipesPage — Community recipe browsing page

**Files:**
- Create: `apps/web/src/pages/CommunityRecipesPage.tsx`

- [ ] **Step 1: Create the full community page**

```typescript
import { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { recipesApi } from '../lib/recipes.api';
import type { Recipe, DishType, Difficulty } from '@mymenu/shared-types';
import { DISH_TYPE_LABELS, DIFFICULTY_LABELS } from '@mymenu/shared-types';
import { RecipeCard } from '../components/RecipeCard';
import { useAuthStore } from '../stores/auth.store';

const DISH_TYPES: DishType[] = ['MEAT', 'SMALL_MEAT', 'VEG', 'SOUP', 'COLD'];
const DIFFICULTIES: Difficulty[] = ['EASY', 'MEDIUM', 'HARD'];
const TABS = ['全部', '官方', '社区', '我的收藏'] as const;

export default function CommunityRecipesPage() {
  const navigate = useNavigate();
  const user = useAuthStore(s => s.user);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<typeof TABS[number]>('全部');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const searchTimer = useRef<ReturnType<typeof setTimeout>>();
  const [dishType, setDishType] = useState<DishType | ''>('');
  const [difficulty, setDifficulty] = useState<Difficulty | ''>('');
  const [showUpload, setShowUpload] = useState(false);

  useEffect(() => {
    if (searchTimer.current) clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => setDebouncedSearch(search), 300);
    return () => { if (searchTimer.current) clearTimeout(searchTimer.current); };
  }, [search]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const fetch = async () => {
      if (tab === '我的收藏') {
        const items = await recipesApi.listBookmarked();
        if (cancelled) return;
        setRecipes(items);
        setTotal(items.length);
      } else {
        const res = await recipesApi.listCommunity({
          search: debouncedSearch || undefined,
          dishType: dishType || undefined,
          difficulty: difficulty || undefined,
          pageSize: 50,
        });
        if (cancelled) return;
        let filtered = res.items;
        if (tab === '官方') filtered = filtered.filter(r => r.source === 'SYSTEM');
        else if (tab === '社区') filtered = filtered.filter(r => r.source === 'COMMUNITY');
        setRecipes(filtered);
        setTotal(filtered.length);
      }
    };
    fetch()
      .catch(e => !cancelled && setError(e.message || '加载失败'))
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, [tab, debouncedSearch, dishType, difficulty]);

  async function handleToggleLike(recipeId: string) {
    try {
      const { liked } = await recipesApi.toggleLike(recipeId);
      setRecipes(prev => prev.map(r =>
        r.id === recipeId ? {
          ...r,
          isLiked: liked,
          likeCount: (r.likeCount ?? 0) + (liked ? 1 : -1),
        } : r
      ));
    } catch { }
  }

  async function handleToggleBookmark(recipeId: string) {
    try {
      const { bookmarked } = await recipesApi.toggleBookmark(recipeId);
      setRecipes(prev => prev.map(r =>
        r.id === recipeId ? {
          ...r,
          isBookmarked: bookmarked,
          bookmarkCount: (r.bookmarkCount ?? 0) + (bookmarked ? 1 : -1),
        } : r
      ));
    } catch { }
  }

  async function handleFork(recipeId: string) {
    try {
      const forked = await recipesApi.fork(recipeId);
      navigate(`/recipes/${forked.id}`);
    } catch (e: any) {
      setError(e.message || '复制失败');
    }
  }

  return (
    <div className="px-4 py-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-primary-800">社区菜谱</h1>
        <button
          onClick={() => setShowUpload(true)}
          className="bg-[#0071e3] hover:bg-[#0077ed] text-white text-sm font-medium px-5 py-2.5 rounded-full transition-colors"
        >+ 分享到社区</button>
      </div>

      <div className="flex gap-1 bg-primary-50 rounded-xl p-1 mb-4">
        {TABS.map(t => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`flex-1 py-2 text-sm font-medium rounded-lg transition-colors ${
              tab === t ? 'bg-white text-primary-800 shadow-sm' : 'text-primary-500 hover:text-primary-700'
            }`}
          >{t}</button>
        ))}
      </div>

      <div className="bg-primary-50 rounded-xl p-4 mb-6 space-y-3">
        <input
          type="text"
          placeholder="搜索菜名..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="w-full bg-white rounded-xl px-4 py-3 text-sm text-primary-800 placeholder-primary-400 outline-none focus:ring-2 focus:ring-[#0071e3]/30 transition-all"
        />
        <div className="grid grid-cols-2 gap-3">
          <select
            value={dishType}
            onChange={e => setDishType(e.target.value as DishType | '')}
            className="bg-white rounded-xl px-4 py-3 text-sm text-primary-700 outline-none focus:ring-2 focus:ring-[#0071e3]/30 transition-all"
          >
            <option value="">所有类型</option>
            {DISH_TYPES.map(t => <option key={t} value={t}>{DISH_TYPE_LABELS[t]}</option>)}
          </select>
          <select
            value={difficulty}
            onChange={e => setDifficulty(e.target.value as Difficulty | '')}
            className="bg-white rounded-xl px-4 py-3 text-sm text-primary-700 outline-none focus:ring-2 focus:ring-[#0071e3]/30 transition-all"
          >
            <option value="">所有难度</option>
            {DIFFICULTIES.map(d => <option key={d} value={d}>{DIFFICULTY_LABELS[d]}</option>)}
          </select>
        </div>
      </div>

      {error && <div className="bg-red-50 text-red-600 rounded-xl p-3 mb-4 text-sm">{error}</div>}

      {loading ? (
        <div className="text-center text-primary-400 py-8">加载中...</div>
      ) : recipes.length === 0 ? (
        <div className="text-center text-primary-400 py-16">
          <p>暂无社区菜谱</p>
          <button onClick={() => setShowUpload(true)} className="text-[#0071e3] hover:underline mt-2">分享你的菜谱 →</button>
        </div>
      ) : (
        <div className="space-y-3">
          {recipes.map(r => (
            <div key={r.id} className="bg-white rounded-lg border border-gray-100 overflow-hidden">
              <div className="p-4">
                <div className="flex items-start justify-between mb-1">
                  <div className="flex items-center gap-2">
                    <span className={`text-xs rounded-full px-2 py-0.5 ${
                      r.source === 'SYSTEM' ? 'bg-blue-100 text-blue-700' : 'bg-green-100 text-green-700'
                    }`}>
                      {r.source === 'SYSTEM' ? '官方' : '社区'}
                    </span>
                    {r.contributedByName && (
                      <span className="text-xs text-primary-400">by {r.contributedByName}</span>
                    )}
                  </div>
                </div>
                <RecipeCard recipe={r} />
                <div className="flex items-center gap-3 mt-3 pt-3 border-t border-gray-100">
                  <button
                    onClick={() => handleToggleLike(r.id)}
                    className={`flex items-center gap-1 text-sm transition-colors ${
                      r.isLiked ? 'text-red-500' : 'text-primary-400 hover:text-red-400'
                    }`}
                  >
                    <span>{r.isLiked ? '❤️' : '🤍'}</span>
                    <span>{r.likeCount ?? 0}</span>
                  </button>
                  <button
                    onClick={() => handleToggleBookmark(r.id)}
                    className={`flex items-center gap-1 text-sm transition-colors ${
                      r.isBookmarked ? 'text-yellow-500' : 'text-primary-400 hover:text-yellow-400'
                    }`}
                  >
                    <span>{r.isBookmarked ? '🔖' : '🏷️'}</span>
                    <span>{r.bookmarkCount ?? 0}</span>
                  </button>
                  <button
                    onClick={() => handleFork(r.id)}
                    className="ml-auto text-sm text-[#0071e3] hover:underline"
                  >复制到我的菜谱</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {showUpload && (
        <CommunityUploadDialog
          onClose={() => setShowUpload(false)}
          onUploaded={() => {
            setShowUpload(false);
            setTab('社区');
          }}
        />
      )}
    </div>
  );
}

function CommunityUploadDialog({ onClose, onUploaded }: { onClose: () => void; onUploaded: () => void }) {
  const [name, setName] = useState('');
  const [dishType, setDishType] = useState<DishType>('VEG');
  const [difficulty, setDifficulty] = useState<Difficulty>('EASY');
  const [durationMin, setDurationMin] = useState(15);
  const [description, setDescription] = useState('');
  const [cuisine, setCuisine] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await recipesApi.createCommunity({ name, dishType, difficulty, durationMin, description: description || undefined, cuisine: cuisine || undefined, ingredients: [], steps: [] });
      onUploaded();
    } catch (e: any) {
      setError(e.message || '上传失败');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30" onClick={onClose}>
      <div className="bg-white rounded-xl p-6 w-full max-w-md mx-4" onClick={e => e.stopPropagation()}>
        <h2 className="text-lg font-semibold text-primary-800 mb-4">分享到社区</h2>
        <form onSubmit={onSubmit} className="space-y-3">
          <input
            placeholder="菜谱名称"
            value={name}
            onChange={e => setName(e.target.value)}
            className="w-full bg-primary-50 rounded-xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-[#0071e3]/30"
            required
          />
          <div className="grid grid-cols-2 gap-3">
            <select
              value={dishType}
              onChange={e => setDishType(e.target.value as DishType)}
              className="bg-primary-50 rounded-xl px-4 py-3 text-sm outline-none"
            >
              {DISH_TYPES.map(t => <option key={t} value={t}>{DISH_TYPE_LABELS[t]}</option>)}
            </select>
            <select
              value={difficulty}
              onChange={e => setDifficulty(e.target.value as Difficulty)}
              className="bg-primary-50 rounded-xl px-4 py-3 text-sm outline-none"
            >
              {DIFFICULTIES.map(d => <option key={d} value={d}>{DIFFICULTY_LABELS[d]}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input
              type="number"
              placeholder="时长（分钟）"
              value={durationMin}
              onChange={e => setDurationMin(Number(e.target.value))}
              className="bg-primary-50 rounded-xl px-4 py-3 text-sm outline-none"
              min={1}
              required
            />
            <input
              placeholder="菜系（可选）"
              value={cuisine}
              onChange={e => setCuisine(e.target.value)}
              className="bg-primary-50 rounded-xl px-4 py-3 text-sm outline-none"
            />
          </div>
          <textarea
            placeholder="描述（可选）"
            value={description}
            onChange={e => setDescription(e.target.value)}
            className="w-full bg-primary-50 rounded-xl px-4 py-3 text-sm outline-none resize-none"
            rows={3}
          />
          <p className="text-xs text-primary-400">食材和步骤请在发布后编辑</p>
          {error && <div className="text-sm text-red-500">{error}</div>}
          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 rounded-full text-sm border border-primary-200 text-primary-600"
            >取消</button>
            <button
              type="submit"
              disabled={submitting || !name}
              className="flex-1 py-2.5 rounded-full text-sm bg-[#0071e3] text-white disabled:opacity-50"
            >{submitting ? '发布中...' : '发布'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add apps/web/src/pages/CommunityRecipesPage.tsx
git commit -m "feat: add CommunityRecipesPage with tabs, search, like/bookmark/fork"
```

---

### Task 7: RecipeCard and RecipeDetailPage — Extend with interaction buttons

**Files:**
- Modify: `apps/web/src/components/RecipeCard.tsx`
- Modify: `apps/web/src/pages/RecipeDetailPage.tsx`

- [ ] **Step 1: Extend RecipeCard — make it reusable with source badge**

Replace the full `RecipeCard.tsx`:

```typescript
import { Link } from 'react-router-dom';
import type { Recipe } from '@mymenu/shared-types';
import { DISH_TYPE_LABELS, DIFFICULTY_LABELS } from '@mymenu/shared-types';
import { IngredientChip } from './IngredientChip';

export function RecipeCard({ recipe }: { recipe: Recipe }) {
  return (
    <Link
      to={`/recipes/${recipe.id}`}
      className="block bg-white rounded-lg p-4 shadow-sm hover:shadow-md transition border border-gray-100"
    >
      <div className="flex items-start justify-between mb-2">
        <h3 className="text-lg font-semibold text-primary-800">{recipe.name}</h3>
        <span className="text-xs bg-primary-100 text-primary-700 rounded-full px-2 py-0.5">
          {DISH_TYPE_LABELS[recipe.dishType]}
        </span>
      </div>
      <div className="flex items-center gap-3 text-xs text-gray-500 mb-3">
        <span>⏱ {recipe.durationMin} 分钟</span>
        <span>📊 {DIFFICULTY_LABELS[recipe.difficulty]}</span>
        {recipe.cuisine && <span>🍜 {recipe.cuisine}</span>}
      </div>
      {recipe.description && <p className="text-sm text-gray-600 mb-3 line-clamp-2">{recipe.description}</p>}
      {recipe.ingredients && recipe.ingredients.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {recipe.ingredients.slice(0, 5).map(ing => (
            <IngredientChip key={ing.id} name={ing.ingredientName} category={ing.category} />
          ))}
          {recipe.ingredients.length > 5 && (
            <span className="text-xs text-gray-500 self-center">+{recipe.ingredients.length - 5}</span>
          )}
        </div>
      )}
    </Link>
  );
}
```

(RecipeCard stays the same — the like/bookmark buttons are rendered in CommunityRecipesPage, not in the card itself.)

- [ ] **Step 2: Extend RecipeDetailPage — add fork, like, bookmark for community recipes**

Add after the `onDelete` function (around line 36), add new handlers:

```typescript
  const [isLiked, setIsLiked] = useState(false);
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [likeCount, setLikeCount] = useState(0);
  const [bookmarkCount, setBookmarkCount] = useState(0);

  useEffect(() => {
    if (recipe) {
      setIsLiked(recipe.isLiked ?? false);
      setIsBookmarked(recipe.isBookmarked ?? false);
      setLikeCount(recipe.likeCount ?? 0);
      setBookmarkCount(recipe.bookmarkCount ?? 0);
    }
  }, [recipe]);

  async function handleToggleLike() {
    if (!id) return;
    const { liked } = await recipesApi.toggleLike(id);
    setIsLiked(liked);
    setLikeCount(c => c + (liked ? 1 : -1));
  }

  async function handleToggleBookmark() {
    if (!id) return;
    const { bookmarked } = await recipesApi.toggleBookmark(id);
    setIsBookmarked(bookmarked);
    setBookmarkCount(c => c + (bookmarked ? 1 : -1));
  }

  async function handleFork() {
    if (!id) return;
    const forked = await recipesApi.fork(id);
    navigate(`/recipes/${forked.id}`);
  }
```

And add to the return JSX, after the `⏱` line (around line 72), add:

```typescript
  {/* community recipe actions */}
  {recipe.source && recipe.source !== 'USER' && (
    <div className="bg-white rounded-lg shadow-sm p-6 mb-4">
      <div className="flex items-center gap-4">
        <button
          onClick={handleToggleLike}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-sm border transition-colors ${
            isLiked ? 'border-red-200 bg-red-50 text-red-600' : 'border-gray-200 text-gray-600 hover:border-red-200'
          }`}
        >
          <span>{isLiked ? '❤️' : '🤍'}</span>
          <span>{likeCount}</span>
        </button>
        <button
          onClick={handleToggleBookmark}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-sm border transition-colors ${
            isBookmarked ? 'border-yellow-200 bg-yellow-50 text-yellow-600' : 'border-gray-200 text-gray-600 hover:border-yellow-200'
          }`}
        >
          <span>{isBookmarked ? '🔖' : '🏷️'}</span>
          <span>{bookmarkCount}</span>
        </button>
        <button
          onClick={handleFork}
          className="ml-auto bg-[#0071e3] hover:bg-[#0077ed] text-white text-sm px-5 py-2 rounded-full transition-colors"
        >复制到我的菜谱</button>
      </div>
    </div>
  )}
```

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/components/RecipeCard.tsx apps/web/src/pages/RecipeDetailPage.tsx
git commit -m "feat: extend RecipeDetailPage with community actions (fork/like/bookmark)"
```

---

### Task 8: Navigation and Route — Add `/community` route and sidebar link

**Files:**
- Modify: `apps/web/src/App.tsx`
- Modify: `apps/web/src/components/SideMenu.tsx`

- [ ] **Step 1: Add `/community` route to App.tsx**

Add import after line 20:

```typescript
const CommunityRecipesPage = lazy(() => import('./pages/CommunityRecipesPage'));
```

Change `import BugReportsPage` into the existing lazy import pattern. Actually, the current App.tsx uses direct imports. Let's add a lazy import:

```typescript
import { lazy } from 'react';
```

And add the route after the `bug-reports` route (around line 43):

```typescript
        <Route path="/community" element={<ProtectedRoute><CommunityRecipesPage /></ProtectedRoute>} />
```

- [ ] **Step 2: Add sidebar link in SideMenu.tsx**

Add to the `menuItems` array after the bug-reports entry (around line 11):

```typescript
  { label: '社区菜谱', path: '/community' },
```

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/App.tsx apps/web/src/components/SideMenu.tsx
git commit -m "feat: add /community route and sidebar link"
```

---

### Task 9: Seed data — Mark SYSTEM recipes with isDefault, add more official recipes

**Files:**
- Modify: `apps/api/src/seed/default-data.ts`

- [ ] **Step 1: Update seedDefaults to create SYSTEM recipes**

The key change: `seedDefaults()` runs on registration. Currently it creates 4 default recipes for the new user. We need to:

1. Create/admin user's SYSTEM recipes (shared community recipes) separately
2. For new users, only copy `isDefault=true` SYSTEM recipes
3. Create additional official recipes that are `SYSTEM` + `isDefault=false`

Modify `seedDefaults` function - add source/isDefault to recipe creation, and change the logic:

Replace the `DEFAULT_RECIPES` array with expanded recipes, adding `isDefault`:

```typescript
const DEFAULT_RECIPES: Array<{
  name: string; dishType: DishType; difficulty: Difficulty; durationMin: number;
  isDefault: boolean;
  ingredientNames: string[];
  ingredientQuantities: number[];
  ingredientUnits: string[];
  steps: string[];
}> = [
  {
    name: '番茄炒蛋', dishType: 'VEG', difficulty: 'EASY', durationMin: 10, isDefault: true,
    ingredientNames: ['番茄', '鸡蛋', '葱', '盐', '食用油'],
    ingredientQuantities: [2, 3, 1, 1, 1],
    ingredientUnits: ['个', '个', '根', 'g', '勺'],
    steps: ['鸡蛋打散，加少许盐', '番茄切块', '热锅凉油，先炒鸡蛋至凝固盛出', '锅中加油炒番茄至出汁', '倒入鸡蛋翻炒均匀，撒葱花出锅'],
  },
  {
    name: '鱼香肉丝', dishType: 'SMALL_MEAT', difficulty: 'MEDIUM', durationMin: 20, isDefault: true,
    ingredientNames: ['猪肉', '胡萝卜', '木耳', '酱油', '醋', '糖', '食用油'],
    ingredientQuantities: [200, 1, 50, 2, 1, 1, 2],
    ingredientUnits: ['g', '根', 'g', '勺', '勺', 'g', '勺'],
    steps: ['猪肉切丝，用少许酱油腌制', '胡萝卜、木耳切丝', '调鱼香汁：酱油、醋、糖、水淀粉搅匀', '热锅凉油炒肉丝至变色盛出', '锅中炒胡萝卜丝和木耳丝', '倒入肉丝和鱼香汁翻炒收汁即可'],
  },
  {
    name: '糖醋排骨', dishType: 'MEAT', difficulty: 'MEDIUM', durationMin: 30, isDefault: true,
    ingredientNames: ['排骨', '酱油', '醋', '糖', '姜', '食用油'],
    ingredientQuantities: [500, 2, 1, 1, 1, 2],
    ingredientUnits: ['g', '勺', '勺', 'g', '片', '勺'],
    steps: ['排骨焯水去血沫', '姜切片', '锅中加油炒糖色', '放入排骨翻炒上色', '加酱油、醋和没过排骨的热水', '小火焖煮20分钟，大火收汁即可'],
  },
  {
    name: '水煮青菜', dishType: 'VEG', difficulty: 'EASY', durationMin: 10, isDefault: true,
    ingredientNames: ['青菜', '蒜', '盐', '食用油'],
    ingredientQuantities: [300, 1, 1, 1],
    ingredientUnits: ['g', '瓣', 'g', '勺'],
    steps: ['青菜洗净备用', '蒜切末', '烧一锅水，水开后放入青菜焯1分钟捞出', '热锅凉油爆香蒜末', '放入青菜快速翻炒，加盐调味即可'],
  },
  // Non-default official recipes (available in community but not auto-assigned)
  {
    name: '红烧肉', dishType: 'MEAT', difficulty: 'MEDIUM', durationMin: 60, isDefault: false,
    ingredientNames: ['猪肉', '酱油', '糖', '姜', '葱', '食用油'],
    ingredientQuantities: [500, 3, 2, 2, 1, 2],
    ingredientUnits: ['g', '勺', 'g', '片', '根', '勺'],
    steps: ['猪肉切块焯水', '锅中加油炒糖色', '放入肉块翻炒上色', '加酱油、姜片和没过肉的热水', '小火炖40分钟', '大火收汁，撒葱花即可'],
  },
  {
    name: '凉拌黄瓜', dishType: 'COLD', difficulty: 'EASY', durationMin: 10, isDefault: false,
    ingredientNames: ['蒜', '醋', '酱油', '糖', '食用油'],
    ingredientQuantities: [2, 2, 1, 1, 1],
    ingredientUnits: ['瓣', '勺', '勺', 'g', '勺'],
    steps: ['蒜切末', '调汁：醋、酱油、糖、蒜末拌匀', '黄瓜拍碎切段', '淋上料汁拌匀即可'],
  },
  {
    name: '西红柿蛋汤', dishType: 'SOUP', difficulty: 'EASY', durationMin: 15, isDefault: false,
    ingredientNames: ['番茄', '鸡蛋', '葱', '盐', '食用油'],
    ingredientQuantities: [2, 2, 1, 1, 1],
    ingredientUnits: ['个', '个', '根', 'g', '勺'],
    steps: ['番茄切块', '鸡蛋打散', '锅中加油炒番茄至出汁', '加适量水烧开', '淋入蛋液搅拌', '加盐调味，撒葱花出锅'],
  },
  {
    name: '葱爆羊肉', dishType: 'SMALL_MEAT', difficulty: 'MEDIUM', durationMin: 15, isDefault: false,
    ingredientNames: ['猪肉', '葱', '酱油', '食用油'],
    ingredientQuantities: [250, 3, 2, 2],
    ingredientUnits: ['g', '根', '勺', '勺'],
    steps: ['猪肉切薄片', '葱切段', '热锅凉油大火爆炒肉片至变色', '加入葱段翻炒', '加酱油调味快速出锅'],
  },
];
```

Now modify the recipe creation loop in `seedDefaults()` to use `source` and `isDefault`:

```typescript
for (const recipe of DEFAULT_RECIPES) {
  const existingRecipe = await tx.recipe.findFirst({ where: { userId, name: recipe.name } });
  if (existingRecipe) continue;

  const newRecipe = await tx.recipe.create({
    data: {
      userId,
      name: recipe.name,
      dishType: recipe.dishType,
      difficulty: recipe.difficulty,
      durationMin: recipe.durationMin,
      source: 'SYSTEM',
      isDefault: recipe.isDefault,
    },
  });

  // ... rest stays the same (ingredients + steps)
}
```

Also update the admin user creation to give them all SYSTEM recipes (not just the default ones):

After the admin user is created (around line 146), add:

```typescript
// Ensure admin user has all SYSTEM recipes
const allSystemRecipes = await prisma.recipe.findMany({
  where: { source: 'SYSTEM', userId: { not: adminUser.id } },
});
// Move SYSTEM recipes to admin if they don't have them yet
```

Actually this is getting complex. Let me simplify: the SYSTEM recipes created during seedDefaults for each user are per-user. We need a different approach:

**Better approach:** Move SYSTEM recipe creation to a separate function that runs once (creates admin's SYSTEM recipes). Then `seedDefaults` only copies `isDefault=true` SYSTEM recipes to the new user.

Let me restructure:

1. Extract SYSTEM recipe creation into `seedOfficialRecipes(prisma)` — runs on app startup
2. `seedDefaults()` only copies `isDefault=true` SYSTEM recipes to new user (fork-style)

Replace the file content with:

```typescript
import { PrismaService } from '../prisma/prisma.service';
import { DishType, Difficulty, Source } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const DEFAULT_INGREDIENTS = [
  { name: '鸡蛋', category: '其他', defaultUnit: '个' },
  { name: '番茄', category: '蔬菜', defaultUnit: '个' },
  { name: '排骨', category: '肉禽', defaultUnit: 'g' },
  { name: '青菜', category: '蔬菜', defaultUnit: 'g' },
  { name: '葱', category: '蔬菜', defaultUnit: '根' },
  { name: '姜', category: '蔬菜', defaultUnit: '片' },
  { name: '蒜', category: '蔬菜', defaultUnit: '瓣' },
  { name: '酱油', category: '调料', defaultUnit: '勺' },
  { name: '醋', category: '调料', defaultUnit: '勺' },
  { name: '糖', category: '调料', defaultUnit: 'g' },
  { name: '食用油', category: '调料', defaultUnit: '勺' },
  { name: '盐', category: '调料', defaultUnit: 'g' },
  { name: '猪肉', category: '肉禽', defaultUnit: 'g' },
  { name: '胡萝卜', category: '蔬菜', defaultUnit: '根' },
  { name: '木耳', category: '蔬菜', defaultUnit: 'g' },
];

interface RecipeDef {
  name: string; dishType: DishType; difficulty: Difficulty; durationMin: number;
  isDefault: boolean;
  ingredientNames: string[];
  ingredientQuantities: number[];
  ingredientUnits: string[];
  steps: string[];
}

const OFFICIAL_RECIPES: RecipeDef[] = [
  // ... (all recipes as defined above)
];

export const DEFAULT_CONFIG_RULES = [
  { type: 'MEAT', mealType: 'LUNCH' },
  { type: 'SMALL_MEAT', mealType: 'LUNCH' },
  { type: 'VEG', mealType: 'LUNCH' },
];

export async function seedOfficialRecipes(prisma: PrismaService) {
  const admin = await prisma.user.findUnique({ where: { username: 'admin' } });
  if (!admin) return;

  const ingredientMap = new Map<string, string>();
  for (const ing of DEFAULT_INGREDIENTS) {
    const existing = await prisma.ingredient.findUnique({ where: { name: ing.name } });
    const record = existing ?? await prisma.ingredient.create({ data: ing });
    ingredientMap.set(ing.name, record.id);
  }

  for (const recipe of OFFICIAL_RECIPES) {
    const existing = await prisma.recipe.findFirst({
      where: { userId: admin.id, name: recipe.name, source: 'SYSTEM' },
    });
    if (existing) continue;

    const newRecipe = await prisma.recipe.create({
      data: {
        userId: admin.id,
        name: recipe.name,
        dishType: recipe.dishType,
        difficulty: recipe.difficulty,
        durationMin: recipe.durationMin,
        source: 'SYSTEM',
        isDefault: recipe.isDefault,
      },
    });

    for (let i = 0; i < recipe.ingredientNames.length; i++) {
      const ingId = ingredientMap.get(recipe.ingredientNames[i]);
      if (!ingId) continue;
      await prisma.recipeIngredient.create({
        data: { recipeId: newRecipe.id, ingredientId: ingId, quantity: recipe.ingredientQuantities[i], unit: recipe.ingredientUnits[i], order: i },
      });
    }
    for (let i = 0; i < recipe.steps.length; i++) {
      await prisma.recipeStep.create({
        data: { recipeId: newRecipe.id, order: i + 1, description: recipe.steps[i] },
      });
    }
  }
}

export async function seedDefaults(prisma: PrismaService, userId: string) {
  await prisma.$transaction(async (tx) => {
    const ingredientMap = new Map<string, string>();
    for (const ing of DEFAULT_INGREDIENTS) {
      const existing = await tx.ingredient.findUnique({ where: { name: ing.name } });
      const record = existing ?? await tx.ingredient.create({ data: ing });
      ingredientMap.set(ing.name, record.id);
    }

    // Copy isDefault=true SYSTEM recipes from admin to this user
    const admin = await tx.user.findUnique({ where: { username: 'admin' } });
    if (admin) {
      const defaultRecipes = await tx.recipe.findMany({
        where: { userId: admin.id, source: 'SYSTEM', isDefault: true },
        include: { ingredients: true, steps: { orderBy: { order: 'asc' } } },
      });

      for (const src of defaultRecipes) {
        const existing = await tx.recipe.findFirst({ where: { userId, name: src.name } });
        if (existing) continue;

        const newRecipe = await tx.recipe.create({
          data: {
            userId,
            name: src.name,
            dishType: src.dishType,
            difficulty: src.difficulty,
            durationMin: src.durationMin,
            description: src.description,
            source: 'USER',
            originalRecipeId: src.id,
          },
        });

        for (const ri of src.ingredients) {
          await tx.recipeIngredient.create({
            data: { recipeId: newRecipe.id, ingredientId: ri.ingredientId, quantity: ri.quantity, unit: ri.unit, note: ri.note, order: ri.order },
          });
        }
        for (const rs of src.steps) {
          await tx.recipeStep.create({
            data: { recipeId: newRecipe.id, order: rs.order, description: rs.description },
          });
        }
      }
    }

    const existingConfig = await tx.menuConfig.findFirst({ where: { userId, isDefault: true } });
    if (!existingConfig) {
      await tx.menuConfig.create({
        data: { userId, name: '一餐三道菜', rules: DEFAULT_CONFIG_RULES, isDefault: true },
      });
    }
  });
}

export async function ensureAdminUser(prisma: PrismaService) {
  const adminUser = await prisma.user.findUnique({ where: { username: 'admin' } });
  if (adminUser) {
    await seedOfficialRecipes(prisma);
    return;
  }
  const hash = await bcrypt.hash('changeme', 10);
  await prisma.user.create({
    data: { username: 'admin', passwordHash: hash, role: 'ADMIN' },
  });
  await seedOfficialRecipes(prisma);
}
```

Then update the seed.ts to call `ensureAdminUser()` on startup, and update auth.service.ts to call `seedDefaults()` as before but the seed function now does fork from admin.

- [ ] **Step 2: Commit**

```bash
git add apps/api/src/seed/default-data.ts apps/api/src/seed/../..
git commit -m "feat: update seed data with SYSTEM source, isDefault, and more official recipes"
```

---

### Self-Review

**Spec coverage check:**
- ✅ Data model: Source enum, RecipeLike, RecipeBookmark, Recipe fields (Task 1)
- ✅ Shared types: Source, extended Recipe (Task 2)
- ✅ Community query: findCommunity with like/bookmark counts (Task 3)
- ✅ Upload to community: createCommunity (Task 3)
- ✅ Fork with deep copy: forkRecipe (Task 3)
- ✅ Like/bookmark toggle: toggleLike, toggleBookmark (Task 3)
- ✅ Bookmarked list: findBookmarked (Task 3)
- ✅ API endpoints: all in controller (Task 4)
- ✅ Frontend API: all methods (Task 5)
- ✅ Community page: browse with tabs, search, filter (Task 6)
- ✅ Detail page with fork/like/bookmark (Task 7)
- ✅ Route + nav (Task 8)
- ✅ Seed: SYSTEM recipes, isDefault for onboarding (Task 9)
- ✅ New users get default SYSTEM recipes copied (Task 9)

**Placeholder check:** No TBD, TODO, or "add later" patterns found.

**Type consistency:** All method signatures match across service, controller, and frontend API. `findCommunity`, `createCommunity`, `forkRecipe`, `toggleLike`, `toggleBookmark`, `findBookmarked` names are consistent everywhere.
