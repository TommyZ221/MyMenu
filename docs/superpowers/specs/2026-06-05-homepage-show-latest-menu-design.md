# 首页展示最新菜单设计

## 问题

用户可多次对同一日期范围生成菜单（如换配置重试），DB 中同 `userId + startDate + endDate` 存在多条 `Menu` 记录。首页 `useEffect` 调用 `menusApi.list()` 后取 `todayMenus[0]`，但 `list()` 仅按 `startDate desc` 排序，同一天多条记录顺序未定义，可能展示非最新菜单。

## 方案

### 后端：`findAll()` 加二级排序

`apps/api/src/menus/menus.service.ts` 中 `findAll` 方法：

```
orderBy: [{ startDate: 'desc' }, { createdAt: 'desc' }]
```

同一天多条菜单时，`createdAt` 最新的排在最前，`todayMenus[0]` 自然取到最新记录。

### Schema：去掉 `@@unique`

`apps/api/prisma/schema.prisma` 移除之前加的 `@@unique([userId, startDate, endDate])` 约束，DB 层允许同日期范围多条记录。

### 前端：无变化

`HomePage.tsx` 已通过 `todayMenus[0]` 取第一条，排序修正后自然取到最新。

## 不做的

- 不在 `generate()` 中加重复检测 — 用户可自由重试生成
- 不修改前端排序逻辑 — 后端排序已足够
