# 首页菜单配置选择器 实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在首页添加配置选择器，让用户在不跳转配置页的情况下查看、切换、编辑菜单配置

**Architecture:** 新增 `ConfigSelector` 组件和提取共享 `ConfigFormModal`；`useUIStore` 新增持久化 `homeConfigId`；`HomePage.handleGenerate` 改用选中配置而非始终取默认配置

**Tech Stack:** React + TailwindCSS + Zustand (persist middleware)

---

### Task 1: ui.store.ts — 添加 homeConfigId

**Files:**
- Modify: `apps/web/src/stores/ui.store.ts`

- [ ] **Step 1: 在 UIState 接口中添加 homeConfigId**

```typescript
interface UIState {
  sideMenuOpen: boolean;
  toasts: Toast[];
  homeMenu: Menu | null;
  homeShoppingItems: ShoppingListType['items'];
  homeConfigId: string | null;          // ← 新增
  openSideMenu: () => void;
  closeSideMenu: () => void;
  toggleSideMenu: () => void;
  showToast: (message: string, type?: Toast['type']) => void;
  dismissToast: (id: string) => void;
  setHomeMenu: (menu: Menu | null, items: ShoppingListType['items']) => void;
  setHomeConfigId: (id: string | null) => void;  // ← 新增
  clearHomeMenu: () => void;
}
```

- [ ] **Step 2: 初始化值 + actions**

在 store 的 `(set) => ({ ... })` 中：
- 初始值：`homeConfigId: null`
- 新增 action：

```typescript
setHomeConfigId: (id) => set({ homeConfigId: id }),
```

- [ ] **Step 3: 更新 partialize 白名单**

```typescript
partialize: (state) => ({
  homeMenu: state.homeMenu,
  homeShoppingItems: state.homeShoppingItems,
  homeConfigId: state.homeConfigId,   // ← 新增
}),
```

- [ ] **Step 4: 提交**

```bash
git add apps/web/src/stores/ui.store.ts
git commit -m "feat: add homeConfigId to persisted UI store"
```

---

### Task 2: 提取 ConfigFormModal 为共享组件

**Files:**
- Create: `apps/web/src/components/ConfigFormModal.tsx`
- Modify: `apps/web/src/pages/MenuConfigsPage.tsx`

从 `MenuConfigsPage.tsx` 中提取整个 `ConfigFormModal` 定义（包括 `defaultRules` 函数、`ALL_DISH_TYPES`、`ALL_MEAL_TYPES`、`ALL_DIFFICULTIES`）到一个独立文件。

- [ ] **Step 1: 创建 `apps/web/src/components/ConfigFormModal.tsx`**

内容（从 `MenuConfigsPage.tsx` 原样复制）：`ConfigFormModal` 组件 + `defaultRules` 辅助函数 + 三个常量数组。导出 `ConfigFormModal` 作为默认导出，导出 `defaultRules` 作为命名导出。

接口不变：
```typescript
interface ConfigFormModalProps {
  initial: MenuConfig | null;
  onClose: () => void;
  onSaved: () => void;
}
```

需要导入：
```typescript
import { useState } from 'react';
import type { MenuConfig, DishType, Difficulty, MealType, ConfigRule, CreateMenuConfigInput, UpdateMenuConfigInput } from '@mymenu/shared-types';
import { DISH_TYPE_LABELS, DIFFICULTY_LABELS, MEAL_TYPE_LABELS } from '@mymenu/shared-types';
import { menuConfigsApi } from '../lib/menu-configs.api';
```

- [ ] **Step 2: `MenuConfigsPage.tsx` 精简**

删除以下部分，改为导入：
- 删除 `import { useState } from 'react';`（仍需要，保留）
- 删除 `defaultRules()` 函数
- 删除 `ALL_DISH_TYPES`, `ALL_MEAL_TYPES`, `ALL_DIFFICULTIES` 常量
- 删除整个 `ConfigFormModal` 定义
- 删除 `DISH_TYPE_LABELS, DIFFICULTY_LABELS, MEAL_TYPE_LABELS` 的导入（由 ConfigFormModal.tsx 自行导入）

新增导入：
```typescript
import ConfigFormModal, { defaultRules } from '../components/ConfigFormModal';
```

- [ ] **Step 3: 提交**

```bash
git add apps/web/src/components/ConfigFormModal.tsx apps/web/src/pages/MenuConfigsPage.tsx
git commit -m "refactor: extract ConfigFormModal to shared component"
```

---

### Task 3: 创建 ConfigSelector 组件

**Files:**
- Create: `apps/web/src/components/ConfigSelector.tsx`

- [ ] **Step 1: 编写组件**

```typescript
import { useState } from 'react';
import type { MenuConfig, DishType, MealType } from '@mymenu/shared-types';
import { MEAL_TYPE_LABELS, DISH_TYPE_LABELS } from '@mymenu/shared-types';

interface ConfigSelectorProps {
  configs: MenuConfig[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onEdit: (config: MenuConfig) => void;
  onCreate: () => void;
  loading: boolean;
}

function groupRules(config: MenuConfig): string[] {
  const groups = new Map<string, string[]>();
  for (const r of config.rules) {
    const key = r.mealType ?? '通用';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(DISH_TYPE_LABELS[r.type as DishType]);
  }
  return Array.from(groups.entries()).map(([mealType, dishes]) => {
    const label = mealType === '通用' ? '通用' : (MEAL_TYPE_LABELS[mealType as MealType] || mealType);
    return `${label}：${dishes.join(' + ')}`;
  });
}

export default function ConfigSelector({ configs, selectedId, onSelect, onEdit, onCreate, loading }: ConfigSelectorProps) {
  const [open, setOpen] = useState(false);
  const selected = configs.find(c => c.id === selectedId) ?? configs.find(c => c.isDefault) ?? configs[0];

  return (
    <div className="w-full max-w-lg">
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <button
            type="button"
            onClick={() => setOpen(!open)}
            className="w-full flex items-center justify-between bg-primary-50 rounded-xl px-4 py-2.5 text-sm text-primary-800 outline-none focus:ring-2 focus:ring-[#0071e3]/30 transition-all"
          >
            <span>{loading ? '加载中...' : (selected?.name || '暂无配置')}</span>
            <svg className={`w-4 h-4 text-primary-400 transition-transform ${open ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
            </svg>
          </button>

          {open && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
              <div className="absolute z-20 mt-1 w-full bg-white rounded-xl shadow-lg border border-primary-100 py-1 max-h-60 overflow-y-auto">
                {configs.map(cfg => (
                  <button
                    key={cfg.id}
                    type="button"
                    onClick={() => { onSelect(cfg.id); setOpen(false); }}
                    className={`w-full text-left px-4 py-2.5 text-sm transition-colors hover:bg-primary-50 ${
                      cfg.id === selected?.id ? 'text-[#0071e3] font-medium bg-primary-50' : 'text-primary-800'
                    }`}
                  >
                    {cfg.name}
                    {cfg.isDefault && <span className="text-xs text-primary-400 ml-2">默认</span>}
                  </button>
                ))}
                <div className="border-t border-primary-100 mt-1 pt-1">
                  <button
                    type="button"
                    onClick={() => { onCreate(); setOpen(false); }}
                    className="w-full text-left px-4 py-2.5 text-sm text-[#0071e3] hover:bg-primary-50 transition-colors"
                  >
                    + 新建搭配
                  </button>
                </div>
              </div>
            </>
          )}
        </div>

        {selected && (
          <button
            type="button"
            onClick={() => onEdit(selected)}
            className="shrink-0 w-9 h-9 flex items-center justify-center rounded-lg text-primary-400 hover:text-[#0071e3] hover:bg-primary-50 transition-all"
            title="编辑此搭配"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" />
              <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" />
            </svg>
          </button>
        )}
      </div>

      {selected && (
        <div className="mt-1.5 text-xs text-primary-400 leading-relaxed px-1">
          {groupRules(selected).map((line, i) => <div key={i}>{line}</div>)}
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 2: 提交**

```bash
git add apps/web/src/components/ConfigSelector.tsx
git commit -m "feat: add ConfigSelector component for homepage"
```

---

### Task 4: 首页接入 ConfigSelector

**Files:**
- Modify: `apps/web/src/pages/HomePage.tsx`

- [ ] **Step 1: 新增导入**

```typescript
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Menu, MenuConfig, ShoppingList as ShoppingListType } from '@mymenu/shared-types';
import { menusApi } from '../lib/menus.api';
import { menuConfigsApi } from '../lib/menu-configs.api';
import { useUIStore } from '../stores/ui.store';
import ConfigSelector from '../components/ConfigSelector';
import ConfigFormModal from '../components/ConfigFormModal';
import HeroButton from '../components/HeroButton';
import TodayMenu from '../components/TodayMenu';
```

- [ ] **Step 2: HomePage 函数体内添加状态和逻辑**

```typescript
export default function HomePage() {
  const homeMenu = useUIStore((s) => s.homeMenu);
  const homeShoppingItems = useUIStore((s) => s.homeShoppingItems);
  const homeConfigId = useUIStore((s) => s.homeConfigId);
  const setHomeMenu = useUIStore((s) => s.setHomeMenu);
  const setHomeConfigId = useUIStore((s) => s.setHomeConfigId);

  const [state, setState] = useState<PageState>(homeMenu ? 'success' : 'initial');
  const [menu, setMenu] = useState<Menu | null>(homeMenu);
  const [shoppingItems, setShoppingItems] = useState<ShoppingListType['items']>(homeShoppingItems);
  const [configs, setConfigs] = useState<MenuConfig[]>([]);
  const [configsLoading, setConfigsLoading] = useState(true);
  const [configModal, setConfigModal] = useState<MenuConfig | null | 'new'>(null);
  const showToast = useUIStore((s) => s.showToast);
```

- [ ] **Step 3: useEffect 加载配置列表 + 初始化 homeConfigId**

```typescript
useEffect(() => {
  menuConfigsApi.list().then((items) => {
    setConfigs(items);
    setConfigsLoading(false);
    if (!homeConfigId) {
      const def = items.find((c) => c.isDefault) || items[0];
      if (def) setHomeConfigId(def.id);
    }
  }).catch(() => {
    setConfigsLoading(false);
  });
}, []);
```

注意：原来的 `useEffect`（加载今日菜单）保持不变。现在有两个 `useEffect`，各自独立。

- [ ] **Step 4: 修改 handleGenerate**

```typescript
async function handleGenerate() {
  setState('loading');
  try {
    if (!homeConfigId) {
      setState('error');
      return;
    }
    const res = await menusApi.generate({
      configId: homeConfigId,
      startDate: today(),
      endDate: today(),
    });
    const fullMenu = await menusApi.get(res.menu.id);
    const listData = await menusApi.shoppingList(res.menu.id);
    setMenu(fullMenu);
    setShoppingItems(listData.items);
    setHomeMenu(fullMenu, listData.items);
    setState('success');
    if (res.warnings && res.warnings.length > 0) {
      showToast(res.warnings.join('；'), 'info');
    }
  } catch {
    setState('empty');
    showToast('生成失败，请重试', 'error');
  }
}
```

- [ ] **Step 5: render 中添加 ConfigSelector（在标题和 HeroButton 之间）**

```typescript
return (
  <div className="flex flex-col items-center pt-16 md:pt-24 px-4">
    <h1 className="text-[40px] md:text-[48px] font-bold text-primary-800 leading-tight text-center">
      今天吃什么
    </h1>
    <p className="text-primary-400 mt-2 mb-6 text-center text-[17px]">
      让 MyMenu 帮你决定
    </p>

    <div className="mb-6 w-full max-w-lg">
      <ConfigSelector
        configs={configs}
        selectedId={homeConfigId}
        onSelect={setHomeConfigId}
        onEdit={(cfg) => setConfigModal(cfg)}
        onCreate={() => setConfigModal('new')}
        loading={configsLoading}
      />
    </div>

    {state === 'error' && (
      <p className="text-sm text-red-500 mb-4">
        还没有菜单配置，请先<Link to="/menu-configs" className="text-[#0071e3] hover:underline">创建一个</Link>
      </p>
    )}

    <HeroButton ... />
    ...
  </div>
);
```

- [ ] **Step 6: render 底部添加 ConfigFormModal**

```typescript
{configModal && (
  <ConfigFormModal
    initial={configModal === 'new' ? null : configModal}
    onClose={() => setConfigModal(null)}
    onSaved={async () => {
      const items = await menuConfigsApi.list();
      setConfigs(items);
      if (configModal === 'new') {
        const newest = items[0];
        if (newest) setHomeConfigId(newest.id);
      }
    }}
  />
)}
```

注意 `onSaved` 中，新创建的配置在列表最前面（API 返回按 createdAt desc 排序），取 `items[0]` 即可自动选中。

- [ ] **Step 7: 提交**

```bash
git add apps/web/src/pages/HomePage.tsx
git commit -m "feat: integrate ConfigSelector and config-aware generation on HomePage"
```

---

### Task 5: 验证构建

**Files:**
- Verify: 全项目构建

- [ ] **Step 1: 执行构建**

```bash
pnpm.cmd --filter @mymenu/web run build
```

预期：仅存在 RecipeFormPage.tsx 的预存 TS 警告（unused `Recipe` import、unused `idx`），无新增错误。

- [ ] **Step 2: 重启 Docker 验证**

```bash
docker compose restart web
```

- [ ] **Step 3: 验收**

访问首页确认：
1. 标题显示"今天吃什么"（无"？"）
2. 下拉选择器显示配置列表
3. 点击切换配置，底部规则摘要同步更新
4. ✎ 按钮弹出编辑弹窗
5. + 新建搭配弹出创建弹窗
6. 生成/换一批使用选中的配置
7. 刷新页面后选中配置保留
