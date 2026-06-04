# MyMenu v2 User Experience Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix 4 UX issues: missing ingredient management page, sidebar nav, menu generation blank display, and default data seeding

**Architecture:** 4 backend tasks (seed data, auth hook, ingredient reference check on delete) + 5 frontend tasks (nav, page, autocomplete, generate fix, pantry link)

**Tech Stack:** NestJS + Prisma + PostgreSQL (backend), React + TailwindCSS + React Router (frontend), pnpm monorepo

---

### Task 1: Create default-data.ts seed module

**Files:**
- Create: `apps/api/src/seed/default-data.ts`

- [ ] **Create `apps/api/src/seed/default-data.ts`**

```typescript
import { PrismaService } from '../prisma/prisma.service';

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

const DEFAULT_RECIPES: Array<{
  name: string; dishType: any; difficulty: any; durationMin: number;
  ingredientNames: string[];
  ingredientQuantities: number[];
  ingredientUnits: string[];
  steps: string[];
}> = [
  {
    name: '番茄炒蛋',
    dishType: 'VEG',
    difficulty: 'EASY',
    durationMin: 10,
    ingredientNames: ['番茄', '鸡蛋', '葱', '盐', '食用油'],
    ingredientQuantities: [2, 3, 1, 1, 1],
    ingredientUnits: ['个', '个', '根', 'g', '勺'],
    steps: ['鸡蛋打散，加少许盐', '番茄切块', '热锅凉油，先炒鸡蛋至凝固盛出', '锅中加油炒番茄至出汁', '倒入鸡蛋翻炒均匀，撒葱花出锅'],
  },
  {
    name: '鱼香肉丝',
    dishType: 'SMALL_MEAT',
    difficulty: 'MEDIUM',
    durationMin: 20,
    ingredientNames: ['猪肉', '胡萝卜', '木耳', '酱油', '醋', '糖', '食用油'],
    ingredientQuantities: [200, 1, 50, 2, 1, 1, 2],
    ingredientUnits: ['g', '根', 'g', '勺', '勺', 'g', '勺'],
    steps: ['猪肉切丝，用少许酱油腌制', '胡萝卜、木耳切丝', '调鱼香汁：酱油、醋、糖、水淀粉搅匀', '热锅凉油炒肉丝至变色盛出', '锅中炒胡萝卜丝和木耳丝', '倒入肉丝和鱼香汁翻炒收汁即可'],
  },
  {
    name: '糖醋排骨',
    dishType: 'MEAT',
    difficulty: 'MEDIUM',
    durationMin: 30,
    ingredientNames: ['排骨', '酱油', '醋', '糖', '姜', '食用油'],
    ingredientQuantities: [500, 2, 1, 1, 1, 2],
    ingredientUnits: ['g', '勺', '勺', 'g', '片', '勺'],
    steps: ['排骨焯水去血沫', '姜切片', '锅中加油炒糖色', '放入排骨翻炒上色', '加酱油、醋和没过排骨的热水', '小火焖煮20分钟，大火收汁即可'],
  },
  {
    name: '水煮青菜',
    dishType: 'VEG',
    difficulty: 'EASY',
    durationMin: 10,
    ingredientNames: ['青菜', '蒜', '盐', '食用油'],
    ingredientQuantities: [300, 1, 1, 1],
    ingredientUnits: ['g', '瓣', 'g', '勺'],
    steps: ['青菜洗净备用', '蒜切末', '烧一锅水，水开后放入青菜焯1分钟捞出', '热锅凉油爆香蒜末', '放入青菜快速翻炒，加盐调味即可'],
  },
];

export const DEFAULT_CONFIG_RULES = [
  { type: 'dishType', mealType: 'LUNCH', dishType: 'MEAT', count: 1 },
  { type: 'dishType', mealType: 'LUNCH', dishType: 'SMALL_MEAT', count: 1 },
  { type: 'dishType', mealType: 'LUNCH', dishType: 'VEG', count: 1 },
];

export async function seedDefaults(prisma: PrismaService, userId: string) {
  const ingredientMap = new Map<string, string>();

  for (const ing of DEFAULT_INGREDIENTS) {
    const existing = await prisma.ingredient.findUnique({ where: { name: ing.name } });
    const record = existing ?? await prisma.ingredient.create({ data: ing });
    ingredientMap.set(ing.name, record.id);
  }

  for (const recipe of DEFAULT_RECIPES) {
    const existingRecipe = await prisma.recipe.findFirst({ where: { userId, name: recipe.name } });
    if (existingRecipe) continue;

    const newRecipe = await prisma.recipe.create({
      data: {
        userId,
        name: recipe.name,
        dishType: recipe.dishType,
        difficulty: recipe.difficulty,
        durationMin: recipe.durationMin,
      },
    });

    for (let i = 0; i < recipe.ingredientNames.length; i++) {
      const ingId = ingredientMap.get(recipe.ingredientNames[i]);
      if (!ingId) continue;
      await prisma.recipeIngredient.create({
        data: {
          recipeId: newRecipe.id,
          ingredientId: ingId,
          quantity: recipe.ingredientQuantities[i],
          unit: recipe.ingredientUnits[i],
          order: i,
        },
      });
    }

    for (let i = 0; i < recipe.steps.length; i++) {
      await prisma.recipeStep.create({
        data: {
          recipeId: newRecipe.id,
          order: i + 1,
          description: recipe.steps[i],
        },
      });
    }
  }

  const existingConfig = await prisma.menuConfig.findFirst({ where: { userId, isDefault: true } });
  if (!existingConfig) {
    await prisma.menuConfig.create({
      data: {
        userId,
        name: '一餐三道菜',
        rules: DEFAULT_CONFIG_RULES,
        isDefault: true,
      },
    });
  }
}
```

- [ ] **Commit**

```bash
git add apps/api/src/seed/default-data.ts
git commit -m "feat: add default data seed module"
```

---

### Task 2: Hook seed into auth.service.ts register()

**Files:**
- Modify: `apps/api/src/auth/auth.service.ts` (add 2 imports + 1 line after user creation)

- [ ] **Update auth.service.ts** — add import and call after user creation

Add import at line 5:
```typescript
import { PrismaService } from '../prisma/prisma.service';
import { seedDefaults } from '../seed/default-data';
```

Wait — `PrismaService` is already imported at line 4. Only add the seed import.

After line 31 (`return { accessToken, user };`), insert before it:
```typescript
try { await seedDefaults(this.prisma, user.id); } catch { /* non-fatal */ }
```

Full updated register method:
```typescript
import { seedDefaults } from '../seed/default-data';

// In register(), after user creation:
    const accessToken = await this.signToken(user.id, user.username);
    try { await seedDefaults(this.prisma, user.id); } catch { /* non-fatal */ }
    return { accessToken, user };
```

- [ ] **Commit**

```bash
git add apps/api/src/auth/auth.service.ts apps/api/src/seed/default-data.ts
git commit -m "feat: auto-seed default data on user registration"
```

---

### Task 3: Add ingredient reference check on delete

**Files:**
- Modify: `apps/api/src/ingredients/ingredients.service.ts` (add reference check)

- [ ] **Update ingredients.service.ts remove()** — check recipe references before delete

```typescript
import { Injectable, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';

  async remove(id: string) {
    await this.findOne(id);
    const refs = await this.prisma.recipeIngredient.count({ where: { ingredientId: id } });
    if (refs > 0) {
      throw new BadRequestException(`该食材被 ${refs} 个菜谱引用，无法删除`);
    }
    await this.prisma.ingredient.delete({ where: { id } });
  }
```

- [ ] **Commit**

```bash
git add apps/api/src/ingredients/ingredients.service.ts
git commit -m "feat: prevent ingredient deletion when referenced by recipes"
```

---

### Task 4: Update SideMenu with Home and Ingredients entries

**Files:**
- Modify: `apps/web/src/components/SideMenu.tsx`

- [ ] **Update menuItems array** — prepend 首页 and 食材库

```typescript
const menuItems = [
  { label: '首页', path: '/' },
  { label: '食材库', path: '/ingredients' },
  { label: '菜谱库', path: '/recipes' },
  { label: '菜单历史', path: '/menus' },
  { label: '菜单配置', path: '/menu-configs' },
  { label: '基础调料', path: '/pantry' },
];
```

- [ ] **Commit**

```bash
git add apps/web/src/components/SideMenu.tsx
git commit -m "feat: add home and ingredients nav to sidebar"
```

---

### Task 5: Create IngredientsPage

**Files:**
- Create: `apps/web/src/pages/IngredientsPage.tsx`

- [ ] **Create IngredientsPage.tsx**

```typescript
import { useEffect, useState } from 'react';
import { INGREDIENT_CATEGORIES } from '@mymenu/shared-types';
import type { Ingredient } from '@mymenu/shared-types';
import { ingredientsApi } from '../lib/ingredients.api';
import { useUIStore } from '../stores/ui.store';

export default function IngredientsPage() {
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [formName, setFormName] = useState('');
  const [formCategory, setFormCategory] = useState(INGREDIENT_CATEGORIES[0]);
  const [formUnit, setFormUnit] = useState('g');
  const [saving, setSaving] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const showToast = useUIStore(s => s.showToast);

  let cancelled = false;
  function load() {
    setLoading(true);
    ingredientsApi.list().then(items => {
      if (!cancelled) setIngredients(items);
    }).finally(() => {
      if (!cancelled) setLoading(false);
    });
  }
  useEffect(() => { cancelled = false; load(); return () => { cancelled = true; }; }, []);

  const filtered = ingredients.filter(ing =>
    !search.trim() || ing.name.includes(search.trim())
  );

  function resetForm() {
    setFormName('');
    setFormCategory(INGREDIENT_CATEGORIES[0]);
    setFormUnit('g');
    setEditId(null);
    setShowForm(false);
  }

  function openEdit(ing: Ingredient) {
    setFormName(ing.name);
    setFormCategory(ing.category);
    setFormUnit(ing.defaultUnit);
    setEditId(ing.id);
    setShowForm(true);
  }

  async function handleSave() {
    if (!formName.trim()) return;
    setSaving(true);
    try {
      if (editId) {
        await ingredientsApi.update(editId, { name: formName.trim(), category: formCategory, defaultUnit: formUnit.trim() || 'g' });
        showToast('食材已更新', 'info');
      } else {
        await ingredientsApi.create({ name: formName.trim(), category: formCategory, defaultUnit: formUnit.trim() || 'g' });
        showToast('食材已创建', 'info');
      }
      resetForm();
      load();
    } catch (e: any) {
      showToast(e.message || '操作失败', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string, name: string) {
    if (!confirm(`确定要删除「${name}」吗？`)) return;
    try {
      await ingredientsApi.remove(id);
      showToast('食材已删除', 'info');
      load();
    } catch (e: any) {
      showToast(e.message || '删除失败', 'error');
    }
  }

  return (
    <div className="px-4 py-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-primary-800">食材库</h1>
          <p className="text-sm text-primary-400 mt-1">管理所有可用食材</p>
        </div>
        <button
          onClick={() => { resetForm(); setShowForm(true); }}
          className="bg-[#0071e3] hover:bg-[#0077ed] text-white text-sm font-medium px-4 py-2 rounded-full transition-colors"
        >+ 新建食材</button>
      </div>

      <input
        type="text"
        value={search}
        onChange={e => setSearch(e.target.value)}
        placeholder="搜索食材..."
        className="w-full bg-primary-50 rounded-xl px-4 py-3 text-sm text-primary-800 placeholder-primary-400 outline-none focus:ring-2 focus:ring-[#0071e3]/30 transition-all mb-4"
      />

      {showForm && (
        <div className="bg-primary-50 rounded-xl p-4 mb-4 space-y-3">
          <h2 className="font-semibold text-primary-800">{editId ? '编辑食材' : '新建食材'}</h2>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs text-primary-400 mb-1">名称</label>
              <input
                type="text"
                value={formName}
                onChange={e => setFormName(e.target.value)}
                maxLength={20}
                placeholder="食材名称"
                className="w-full bg-white rounded-lg px-3 py-2 text-sm border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#0071e3]/30"
              />
            </div>
            <div>
              <label className="block text-xs text-primary-400 mb-1">分类</label>
              <select
                value={formCategory}
                onChange={e => setFormCategory(e.target.value)}
                className="w-full bg-white rounded-lg px-3 py-2 text-sm border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#0071e3]/30"
              >
                {INGREDIENT_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs text-primary-400 mb-1">默认单位</label>
              <input
                type="text"
                value={formUnit}
                onChange={e => setFormUnit(e.target.value)}
                maxLength={10}
                placeholder="g"
                className="w-full bg-white rounded-lg px-3 py-2 text-sm border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#0071e3]/30"
              />
            </div>
          </div>
          <div className="flex gap-2 justify-end">
            <button
              onClick={resetForm}
              className="text-sm text-primary-400 hover:text-primary-600 px-4 py-1.5"
            >取消</button>
            <button
              onClick={handleSave}
              disabled={saving || !formName.trim()}
              className="bg-[#0071e3] hover:bg-[#0077ed] text-white text-sm px-4 py-1.5 rounded-full disabled:opacity-50"
            >{saving ? '保存中...' : (editId ? '更新' : '创建')}</button>
          </div>
        </div>
      )}

      {loading ? (
        <p className="text-sm text-primary-400">加载中...</p>
      ) : filtered.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-primary-400">{search ? '未找到匹配食材' : '还没有食材，点击上方按钮新建'}</p>
        </div>
      ) : (
        <div className="space-y-1">
          {filtered.map(ing => (
            <div key={ing.id} className="py-3 flex items-center justify-between border-b border-primary-100 last:border-0">
              <div>
                <span className="font-medium text-sm text-primary-800">{ing.name}</span>
                <span className="text-xs text-primary-400 ml-2">· {ing.category} · {ing.defaultUnit}</span>
              </div>
              <div className="flex gap-2">
                <button onClick={() => openEdit(ing)} className="text-xs text-[#0071e3] hover:underline">编辑</button>
                <button onClick={() => handleDelete(ing.id, ing.name)} className="text-xs text-red-400 hover:text-red-600">删除</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
```

- [ ] **Commit**

```bash
git add apps/web/src/pages/IngredientsPage.tsx
git commit -m "feat: add ingredient management page"
```

---

### Task 6: Add /ingredients route in App.tsx

**Files:**
- Modify: `apps/web/src/App.tsx`

- [ ] **Add import and route**

Add import at line 15:
```typescript
import IngredientsPage from './pages/IngredientsPage';
```

Add route after line 35 (`/pantry`):
```typescript
        <Route path="/ingredients" element={<ProtectedRoute><IngredientsPage /></ProtectedRoute>} />
```

- [ ] **Commit**

```bash
git add apps/web/src/App.tsx
git commit -m "feat: add /ingredients route"
```

---

### Task 7: Improve IngredientAutocomplete with "create new" option in search results

**Files:**
- Modify: `apps/web/src/components/IngredientAutocomplete.tsx`

- [ ] **Update IngredientAutocomplete** — show "+ 新增「xxx」" at bottom of dropdown when query doesn't match any name exactly

The key change: always show a "create new" option when the search query doesn't exactly match an existing ingredient name. Remove the separate `showCreate` state and inline the create button into the dropdown.

Replace the entire component with this version (the change adds a create-new option at the bottom of the dropdown):

```typescript
import { useEffect, useRef, useState } from 'react';
import type { Ingredient } from '@mymenu/shared-types';
import { INGREDIENT_CATEGORIES } from '@mymenu/shared-types';
import { ingredientsApi } from '../lib/ingredients.api';

export interface SelectedIngredient {
  ingredientId: string;
  name: string;
  category: string;
  defaultUnit: string;
}

interface Props {
  value: SelectedIngredient | null;
  onChange: (ing: SelectedIngredient | null) => void;
  placeholder?: string;
}

export function IngredientAutocomplete({ value, onChange, placeholder = '搜索食材...' }: Props) {
  const [query, setQuery] = useState(value?.name ?? '');
  const [results, setResults] = useState<Ingredient[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setQuery(value?.name ?? '');
  }, [value]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (value && query === value.name) {
      setResults([]);
      return;
    }
    if (query.trim().length === 0) {
      setResults([]);
      return;
    }
    setLoading(true);
    debounceRef.current = setTimeout(() => {
      ingredientsApi
        .list({ search: query.trim() })
        .then(items => {
          setResults(items);
          setShowDropdown(true);
        })
        .catch(() => setResults([]))
        .finally(() => setLoading(false));
    }, 300);
  }, [query, value]);

  function selectIngredient(ing: Ingredient) {
    onChange({
      ingredientId: ing.id,
      name: ing.name,
      category: ing.category,
      defaultUnit: ing.defaultUnit,
    });
    setQuery(ing.name);
    setShowDropdown(false);
  }

  async function createNew() {
    if (!query.trim()) return;
    setCreating(true);
    try {
      const ing = await ingredientsApi.create({
        name: query.trim(),
        category: INGREDIENT_CATEGORIES[0],
        defaultUnit: 'g',
      });
      selectIngredient(ing);
    } catch {
      // name might already exist — try to select it
      try {
        const items = await ingredientsApi.list({ search: query.trim() });
        const match = items.find(i => i.name === query.trim());
        if (match) selectIngredient(match);
      } catch { /* ignore */ }
    } finally {
      setCreating(false);
    }
  }

  const exactMatch = results.some(r => r.name === query.trim());

  return (
    <div ref={containerRef} className="relative">
      <input
        type="text"
        value={query}
        onChange={e => {
          setQuery(e.target.value);
          if (value) onChange(null);
        }}
        onFocus={() => {
          if (results.length > 0 || query.trim()) setShowDropdown(true);
        }}
        placeholder={placeholder}
        className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400"
        autoComplete="off"
      />
      {showDropdown && (results.length > 0 || query.trim()) && (
        <div className="absolute z-10 w-full mt-1 bg-white border border-gray-200 rounded-md shadow-lg max-h-60 overflow-y-auto">
          {results.map(ing => (
            <button
              key={ing.id}
              type="button"
              onClick={() => selectIngredient(ing)}
              className="w-full text-left px-3 py-2 hover:bg-primary-50 text-sm flex items-center justify-between"
            >
              <span className="font-medium">{ing.name}</span>
              <span className="text-xs text-gray-500">{ing.category} · {ing.defaultUnit}</span>
            </button>
          ))}
          {query.trim() && !exactMatch && (
            <button
              type="button"
              onClick={createNew}
              disabled={creating}
              className="w-full text-left px-3 py-2 hover:bg-primary-50 text-sm text-[#0071e3] border-t border-gray-100 disabled:opacity-50"
            >
              {creating ? '创建中...' : `+ 新增「${query.trim()}」`}
            </button>
          )}
        </div>
      )}
      {loading && !showDropdown && (
        <div className="absolute z-10 w-full mt-1 bg-white border border-gray-200 rounded-md shadow-lg p-2 text-xs text-gray-500">
          搜索中...
        </div>
      )}
    </div>
  );
}
```

- [ ] **Commit**

```bash
git add apps/web/src/components/IngredientAutocomplete.tsx
git commit -m "feat: add create-new option in ingredient autocomplete dropdown"
```

---

### Task 8: Fix HomePage — fetch full menu after generate

**Files:**
- Modify: `apps/web/src/pages/HomePage.tsx`

- [ ] **Fix handleGenerate** — call `menusApi.get(res.menu.id)` after generate to populate recipe objects

Replace lines 58-65 in HomePage.tsx:

```typescript
      const res = await menusApi.generate({
        configId: defaultCfg.id,
        startDate: today(),
        endDate: today(),
      });
      const fullMenu = await menusApi.get(res.menu.id);
      const listData = await menusApi.shoppingList(res.menu.id);
      setMenu(fullMenu);
      setShoppingItems(listData.items);
      setState('success');
```

- [ ] **Commit**

```bash
git add apps/web/src/pages/HomePage.tsx
git commit -m "fix: fetch full menu with recipes after generate"
```

---

### Task 9: Add link to ingredients from PantryPage

**Files:**
- Modify: `apps/web/src/pages/PantryPage.tsx`

- [ ] **Add link below "添加新调料" section**

After line 126 (closing `</div>` of the add section), insert:

```typescript
      <div className="mt-4 text-center">
        <Link to="/ingredients" className="text-sm text-[#0071e3] hover:underline">
          没有想要的食材？去食材库新增 →
        </Link>
      </div>
```

And add the import at line 2:
```typescript
import { Link } from 'react-router-dom';
```

- [ ] **Commit**

```bash
git add apps/web/src/pages/PantryPage.tsx
git commit -m "feat: add link to ingredient management from pantry page"
```

---

### Self-Review Checklist

1. **Spec coverage:**
   - [x] Sidebar nav (首页, 食材库) → Task 4
   - [x] IngredientsPage → Task 5 + Task 6
   - [x] IngredientAutocomplete inline creation → Task 7
   - [x] Default data seed on register → Task 1 + Task 2
   - [x] Menu generation fix (blank page) → Task 8
   - [x] PantryPage link → Task 9
   - [x] Ingredient delete protection → Task 3

2. **Placeholder scan:** No TBD, TODO, or incomplete code patterns found. All imports explicit, all code complete.

3. **Type consistency:** All method names (create, update, remove, list, get, generate) match existing API client methods. `seedDefaults` signature matches usage in auth.service.ts. `DEFAULT_CONFIG_RULES` matches the `rules` JSON structure in MenuConfig. `dishType` values (VEG, MEAT, SMALL_MEAT) match the Prisma enum.
