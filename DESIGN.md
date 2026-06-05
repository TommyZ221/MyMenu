# 社区食谱功能 — 设计文档

## 概述
为 MyMenu 添加社区食谱功能，支持官方食谱（由 admin 维护）、用户上传社区食谱、Fork 到个人收藏、点赞和收藏互动。

## 数据模型

### Recipe 新增字段
| 字段 | 类型 | 说明 |
|------|------|------|
| `source` | `Source?` (enum) | `SYSTEM` / `COMMUNITY` / `USER`，默认 `USER` |
| `originalRecipeId` | `String?` | Fork 来源菜谱 ID |
| `isDefault` | `Boolean` | 标记为「精选官方食谱」，注册时自动分配 |
| `contributedById` | `String?` | 社区上传者的 userId |
| `contributedBy` | `User?` | 关联 User（显示贡献者昵称） |

### 新增 Source 枚举
```prisma
enum Source {
  SYSTEM
  COMMUNITY
  USER
}
```

### 新增 RecipeLike 模型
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
```

### 新增 RecipeBookmark 模型
```prisma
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

## API 端点

| 方法 | 路径 | 鉴权 | 说明 |
|------|------|------|------|
| `GET` | `/recipes/community` | JWT | 列出 `source=SYSTEM\|COMMUNITY` 菜谱，含 `_count.likes`、`_count.bookmarks`、`isLiked`、`isBookmarked` |
| `POST` | `/recipes/community` | JWT | 上传到社区（`source=COMMUNITY`，记录 `contributedById`） |
| `POST` | `/recipes/:id/fork` | JWT | Fork 到个人（深度复制，设 `originalRecipeId`） |
| `POST` | `/recipes/:id/like` | JWT | 点赞 toggle |
| `POST` | `/recipes/:id/bookmark` | JWT | 收藏 toggle |
| `GET` | `/recipes/community/bookmarked` | JWT | 当前用户收藏的社区菜谱 |

## Like / Bookmark 规则
- 仅对 `source=SYSTEM` 和 `source=COMMUNITY` 的菜谱生效
- toggle 模式：点击点赞/收藏，再点击取消
- 每人每菜最多一条点赞/收藏记录

## Fork 行为
- 深度复制：Recipe + RecipeIngredient + RecipeStep
- 新记录：`userId=当前用户`, `source=USER`, `originalRecipeId=源ID`
- 原菜谱不受影响
- 前端自动跳转到个人菜谱详情页

## 注册预置
- `default-data.ts` 中 `isDefault=true` 的 SYSTEM 菜谱在注册时复制到新用户
- `seedDefaults()` 只复制 `isDefault=true` 的 SYSTEM 食谱
- 所有 SYSTEM 食谱（含非精选）通过社区页面展示

## 前端变更

### 新增页面
- `CommunityRecipesPage.tsx` — 社区菜谱浏览（卡片网格 + 搜索 + 筛选）
- 扩展 `RecipeCard` — 显示点赞/收藏按钮 + 计数 + 贡献者
- 扩展 `RecipeDetailPage` — 社区详情显示 fork 按钮 + 点赞/收藏

### 路由
- `/community` → CommunityRecipesPage（ProtectedRoute）
- App.tsx 添加 lazy load 路由

### 导航
- Layout 组件添加「社区」入口
