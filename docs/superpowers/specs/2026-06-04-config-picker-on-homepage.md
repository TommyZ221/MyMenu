# 首页菜单配置选择器

## 概述

在首页添加菜单配置选择器，让用户在不离开首页的情况下查看、切换、编辑当前使用的菜单配置，替代目前始终使用默认配置生成菜单的行为。

## 布局

```
┌─────────────────────────────────┐
│         今天吃什么                │
│                                 │
│  [ 一餐三道菜              ▼ ] [✎]│
│    午餐：荤 + 小荤 + 素           │
│                                 │
│     [    帮我决定 / 换一批    ]    │
│                                 │
│  ┌───────────────────────────┐  │
│  │ 今日菜单（已生成内容）      │  │
│  │ ...                       │  │
│  └───────────────────────────┘  │
│         查看完整周菜单 →         │
└─────────────────────────────────┘
```

- 配置选择区位于标题和按钮之间
- 左侧下拉选择器（配置名 + ▼ 箭头）
- 右侧 ✎ 编辑按钮
- 选择器下方两行小字展示当前配置的规则摘要

## 交互行为

| 操作 | 行为 |
|------|------|
| 点击下拉 ▼ | 展开配置列表，列出所有配置，点击选中 |
| 选择其他配置 | 仅改变选中状态，已生成的菜单保留不变 |
| 点击 ✎ 编辑按钮 | 弹窗编辑当前选中的配置（复用 ConfigFormModal） |
| 点击「+ 新建搭配」 | 弹窗创建新配置，创建后自动选中 |
| 点击「帮我决定」 | 用当前选中配置生成菜单 |
| 点击「换一批」 | 用当前选中配置重新生成菜单 |
| 刷新页面 | 选中的配置 ID 和已生成的菜单都持久化保留 |

## 状态管理

### homeConfigId

在 `useUIStore` 的 `persist` 中新增 `homeConfigId` 字段，与 `homeMenu` 一同持久化到 localStorage。

### 选中配置加载

- 首页加载时，如果 `homeConfigId` 有值，用该配置
- 如果 `homeConfigId` 无值（首次使用），取默认配置（`isDefault === true`）
- 如果 `homeConfigId` 对应的配置已被删除，降级到默认配置

## 组件与数据流

```
HomePage
  ├─ ConfigSelector ── selects from ── menuConfigsApi.list()
  │    ├─ <select> 下拉显示配置名，切换调用 setHomeConfigId
  │    ├─ ✎ 按钮 → 弹出 ConfigFormModal（编辑模式）
  │    └─ + 新建 → 弹出 ConfigFormModal（创建模式）
  ├─ HeroButton（帮我决定 / 换一批）
  │    └─ handleGenerate 使用 homeConfigId 作为 configId
  └─ TodayMenu（已生成菜单）
```

### handleGenerate 修改

当前代码：
```ts
const configs = await menuConfigsApi.list();
const defaultCfg = configs.find((c) => c.isDefault) || configs[0];
const res = await menusApi.generate({ configId: defaultCfg.id, ... });
```

改为：
```ts
const configs = await menuConfigsApi.list();
const cfg = configs.find(c => c.id === homeConfigId) || configs.find(c => c.isDefault) || configs[0];
const res = await menusApi.generate({ configId: cfg.id, ... });
```

## 持久化

- `homeConfigId: string | null` — 加到 `useUIStore` 的 `persist` 白名单
- 刷新页面后恢复选中的配置
- 首页 `useEffect` 的 store 恢复逻辑也读取 `homeConfigId`

## 规则摘要格式

两条摘要行：
```
午餐：荤 + 小荤 + 素
晚餐：素 + 汤
```

每行格式：`{mealType}：{dishType} + {dishType} + ...`

- 按 `mealType` 分组，同餐型合并为一行
- 不使用 `mealType` 的规则显示为「通用」
- 每行超过 3 项时省略显示（`...`）

## 未竟事项

### 加载态
首页加载配置列表时，如果尚未加载完成，选择器显示骨架屏或「加载中...」。

### 错误处理
- 如果 `menuConfigsApi.list()` 失败，选择器显示「加载失败」，按钮仍可用默认配置生成
- 如果当前 `homeConfigId` 已被删除，自动 fallback 到默认配置，并静默清除无效的 `homeConfigId`

### 空状态
- 用户没有任何配置时，选择器显示灰色「暂无配置，请先创建」，点击菜单配置页链接
- 按钮「帮我决定」也禁用，提示先创建配置
