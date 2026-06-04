# 首页日期选择器 实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 首页标题中的"今天"改为可交互日期选择器，支持点击弹出日历浮层、选单日或日期范围

**Architecture:** 新增 `DatePicker` 内联日历组件；`useUIStore` 新增持久化 `homeDateRange`；`HomePage` 标题文案实时反映选中日期，`handleGenerate` 将日期范围传入 API

**Tech Stack:** React + TailwindCSS + Zustand (persist middleware)

---

### Task 1: ui.store.ts — 添加 homeDateRange

**Files:**
- Modify: `apps/web/src/stores/ui.store.ts`

- [ ] **Step 1: 在 UIState 接口中添加 homeDateRange**

```typescript
interface HomeDateRange {
  start: string;
  end: string;
}

interface UIState {
  // ... existing fields
  homeMenu: Menu | null;
  homeShoppingItems: ShoppingListType['items'];
  homeConfigId: string | null;
  homeDateRange: HomeDateRange;          // ← 新增
  // ... existing actions
  setHomeMenu: (menu: Menu | null, items: ShoppingListType['items']) => void;
  setHomeConfigId: (id: string | null) => void;
  setHomeDateRange: (range: HomeDateRange) => void;  // ← 新增
  clearHomeMenu: () => void;
}
```

- [ ] **Step 2: 初始化值 + action**

`packages/shared-types` 中的 `MenuConfig` 导入旁不需要加新导入（HomeDateRange 是本地类型）。

初始值：
```typescript
const today = new Date().toISOString().slice(0, 10);

// In the store's (set) => ({ ... }) section:
homeDateRange: { start: today, end: today },
```

新增 action：
```typescript
setHomeDateRange: (range) => set({ homeDateRange: range }),
```

- [ ] **Step 3: 更新 partialize 白名单**

```typescript
partialize: (state) => ({
  homeConfigId: state.homeConfigId,
  homeMenu: state.homeMenu,
  homeShoppingItems: state.homeShoppingItems,
  homeDateRange: state.homeDateRange,   // ← 新增
}),
```

- [ ] **Step 4: 更新 clearHomeMenu**

```typescript
clearHomeMenu: () => set({
  homeMenu: null,
  homeShoppingItems: [],
  homeConfigId: null,
  homeDateRange: { start: today, end: today },
}),
```

- [ ] **Step 5: 提交**

```bash
git add apps/web/src/stores/ui.store.ts
git commit -m "feat: add homeDateRange to persisted UI store"
```

---

### Task 2: 创建 DatePicker 组件

**Files:**
- Create: `apps/web/src/components/DatePicker.tsx`

- [ ] **Step 1: 创建 DatePicker 组件**

```typescript
import { useState } from 'react';

interface DatePickerProps {
  value: { start: string; end: string };
  onChange: (range: { start: string; end: string }) => void;
}

const WEEKDAYS = ['一', '二', '三', '四', '五', '六', '日'];
const MONTHS = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'];

function parseDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function formatISO(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function daysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

function firstDayOfMonth(year: number, month: number): number {
  const d = new Date(year, month, 1);
  return (d.getDay() + 6) % 7; // 周一 = 0
}

export default function DatePicker({ value, onChange }: DatePickerProps) {
  const today = formatISO(new Date().getFullYear(), new Date().getMonth(), new Date().getDate());
  const [viewDate, setViewDate] = useState(() => {
    if (value.start === value.end && value.start === today) {
      return { year: new Date().getFullYear(), month: new Date().getMonth() };
    }
    const d = parseDate(value.start);
    return { year: d.getFullYear(), month: d.getMonth() };
  });
  const [selecting, setSelecting] = useState<'start' | 'end'>('start');

  const { year, month } = viewDate;
  const totalDays = daysInMonth(year, month);
  const startDow = firstDayOfMonth(year, month);

  const inRange = (day: number): boolean => {
    const d = formatISO(year, month, day);
    if (value.start === value.end) return d === value.start;
    return d >= value.start && d <= value.end;
  };

  const isStart = (day: number): boolean => {
    return formatISO(year, month, day) === value.start;
  };

  const isEnd = (day: number): boolean => {
    return formatISO(year, month, day) === value.end;
  };

  function handleDayClick(day: number) {
    const clicked = formatISO(year, month, day);
    if (value.start === value.end && clicked === value.start) {
      // Click same selected day — deselect to today
      onChange({ start: today, end: today });
      return;
    }
    if (selecting === 'start' || clicked < value.start) {
      onChange({ start: clicked, end: clicked });
      setSelecting('end');
    } else {
      onChange({ start: value.start, end: clicked });
      setSelecting('start');
    }
  }

  function prevMonth() {
    if (month === 0) setViewDate({ year: year - 1, month: 11 });
    else setViewDate({ year, month: month - 1 });
  }

  function nextMonth() {
    if (month === 11) setViewDate({ year: year + 1, month: 0 });
    else setViewDate({ year, month: month + 1 });
  }

  function formatTitle(): string {
    const s = parseDate(value.start);
    const e = parseDate(value.end);
    if (value.start === value.end) {
      return `${s.getMonth() + 1}月${s.getDate()}日`;
    }
    return `${s.getMonth() + 1}月${s.getDate()}日 → ${e.getMonth() + 1}月${e.getDate()}日`;
  }

  const isCurrentMonth = (d: Date) => d.getMonth() === month && d.getFullYear() === year;
  const parsedToday = parseDate(today);

  return (
    <div className="bg-white rounded-xl shadow-lg border border-primary-100 p-4 w-[280px]">
      <div className="flex items-center justify-between mb-3">
        <button
          type="button"
          onClick={prevMonth}
          className="w-7 h-7 flex items-center justify-center rounded-full text-primary-400 hover:text-[#0071e3] hover:bg-primary-50 transition-all"
        >
          ‹
        </button>
        <span className="text-sm font-semibold text-primary-800">{year}年{MONTHS[month]}</span>
        <button
          type="button"
          onClick={nextMonth}
          className="w-7 h-7 flex items-center justify-center rounded-full text-primary-400 hover:text-[#0071e3] hover:bg-primary-50 transition-all"
        >
          ›
        </button>
      </div>

      <div className="grid grid-cols-7 gap-0 mb-1">
        {WEEKDAYS.map((w) => (
          <div key={w} className="text-center text-xs text-primary-400 py-1">{w}</div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-0">
        {Array.from({ length: startDow }).map((_, i) => (
          <div key={`empty-${i}`} />
        ))}
        {Array.from({ length: totalDays }).map((_, i) => {
          const day = i + 1;
          const selected = inRange(day);
          const isRangeStart = isStart(day);
          const isRangeEnd = isEnd(day);
          const isSingle = value.start === value.end;
          const isToday = year === parsedToday.getFullYear() && month === parsedToday.getMonth() && day === parsedToday.getDate();

          return (
            <button
              key={day}
              type="button"
              onClick={() => handleDayClick(day)}
              className={`
                w-full aspect-square flex items-center justify-center text-sm rounded-full transition-all
                ${selected && !isRangeStart && !isRangeEnd && !isSingle ? 'bg-[rgba(0,113,227,0.1)]' : ''}
                ${isRangeStart || isRangeEnd ? 'bg-[#0071e3] text-white font-medium' : ''}
                ${!selected ? 'text-primary-800 hover:bg-primary-50' : ''}
                ${isToday && !selected ? 'text-[#0071e3] font-medium' : ''}
              `}
            >
              {day}
            </button>
          );
        })}
      </div>

      <div className="mt-3 pt-3 border-t border-primary-100 text-center text-xs text-primary-400">
        {formatTitle()}
        {value.start !== value.end && <span className="ml-1">共{Math.floor((parseDate(value.end).getTime() - parseDate(value.start).getTime()) / 86400000) + 1}天</span>}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: 提交**

```bash
git add apps/web/src/components/DatePicker.tsx
git commit -m "feat: add DatePicker component with range selection"
```

---

### Task 3: HomePage 集成日期选择

**Files:**
- Modify: `apps/web/src/pages/HomePage.tsx`

- [ ] **Step 1: 新增导入**

```typescript
import DatePicker from '../components/DatePicker';
```

- [ ] **Step 2: 从 store 读取 homeDateRange**

```typescript
const homeDateRange = useUIStore((s) => s.homeDateRange);
const setHomeDateRange = useUIStore((s) => s.setHomeDateRange);
```

- [ ] **Step 3: 添加浮层开关状态**

```typescript
const [datePickerOpen, setDatePickerOpen] = useState(false);
```

- [ ] **Step 4: 修改 handleGenerate — 使用 homeDateRange**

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
      startDate: homeDateRange.start,
      endDate: homeDateRange.end,
    });
    // rest unchanged...
  }
}
```

- [ ] **Step 5: 修改标题区域**

将原来的：
```tsx
<h1 className="text-[40px] md:text-[48px] font-bold text-primary-800 leading-tight text-center">
  今天吃什么
</h1>
```

替换为：
```tsx
<div className="relative text-center">
  <h1 className="text-[40px] md:text-[48px] font-bold text-primary-800 leading-tight">
    <button
      type="button"
      onClick={() => setDatePickerOpen(!datePickerOpen)}
      className="text-[#0071e3] hover:underline underline-offset-4 decoration-2 transition-all"
    >
      {formatDateTitle(homeDateRange)}
    </button>
    <span className="text-primary-800"> 吃什么</span>
  </h1>

  {datePickerOpen && (
    <>
      <div className="fixed inset-0 z-40" onClick={() => setDatePickerOpen(false)} />
      <div className="absolute z-50 left-1/2 -translate-x-1/2 mt-2" style={{ top: '100%' }}>
        <DatePicker
          value={homeDateRange}
          onChange={(range) => {
            setHomeDateRange(range);
            setDatePickerOpen(false);
          }}
        />
      </div>
    </>
  )}
</div>
```

在函数体外或组件内添加辅助函数（用于标题文案）：

```typescript
function formatDateTitle(range: { start: string; end: string }): string {
  const fmt = (iso: string) => {
    const d = new Date(parseInt(iso.slice(0, 4)), parseInt(iso.slice(5, 7)) - 1, parseInt(iso.slice(8, 10)));
    return `${d.getMonth() + 1}月${d.getDate()}日`;
  };
  if (range.start === range.end) return fmt(range.start);
  return `${fmt(range.start)} → ${fmt(range.end)}`;
}
```

使用今天日期判断是否显示"今天"：
- 如果 `range.start === today && range.end === today` → 显示"今天"
- 否则用 `formatDateTitle`

```typescript
function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

function dateLabel(range: { start: string; end: string }): string {
  const today = todayISO();
  if (range.start === today && range.end === today) return '今天';
  return formatDateTitle(range);
}
```

标题按钮改为 `{dateLabel(homeDateRange)}`.

- [ ] **Step 6: 调整布局间距**

标题到下面的 `<p>` 间距可能需要微调。保持现有结构不变。

- [ ] **Step 7: 提交**

```bash
git add apps/web/src/pages/HomePage.tsx
git commit -m "feat: integrate DatePicker into HomePage title"
```

---

### Task 4: 验证构建

- [ ] **Step 1: 执行构建**

```bash
pnpm.cmd --filter @mymenu/web run build
```

预期：仅 RecipeFormPage.tsx 的预存错误。

- [ ] **Step 2: 重启 Docker**

```bash
docker compose restart web
```

- [ ] **Step 3: 验收**

访问首页确认：
1. 标题显示"今天 吃什么"（"今天"蓝色可点击）
2. 点击"今天"弹出日历浮层
3. 点击某日 → 浮层关闭，标题变为"6月4日 吃什么"
4. 点击两天范围 → 标题变为"6月4日 → 6月6日 吃什么"
5. 点击同一日两次 → 回到"今天"
6. 点击浮层外部 → 收起
7. 生成菜单使用所选日期范围
8. 刷新页面日期范围保留
