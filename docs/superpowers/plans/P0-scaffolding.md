# P0：脚手架（3-4 天）

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task.

**目标：** 搭建可运行的 monorepo + Docker 环境 + 用户注册登录

**阶段验证：** 注册新用户 → 登录 → 看到首页 → 登出

---

## Task P0.1: 仓库根目录初始化

**Files:**
- Create: `package.json`, `pnpm-workspace.yaml`, `.gitignore`, `.editorconfig`, `.gitattributes`, `.nvmrc`, `.npmrc`, `.env.example`

- [ ] **Step 1: 创建根 package.json**

`package.json`:
```json
{
  "name": "mymenu",
  "version": "0.1.0",
  "private": true,
  "engines": { "node": ">=20.0.0", "pnpm": ">=9.0.0" },
  "scripts": {
    "dev": "docker compose -f docker-compose.dev.yml up",
    "dev:build": "docker compose -f docker-compose.dev.yml up --build",
    "dev:down": "docker compose -f docker-compose.dev.yml down",
    "dev:logs": "docker compose -f docker-compose.dev.yml logs -f",
    "migrate": "docker compose -f docker-compose.dev.yml exec api pnpm prisma migrate dev",
    "migrate:deploy": "docker compose -f docker-compose.dev.yml exec api pnpm prisma migrate deploy",
    "seed": "docker compose -f docker-compose.dev.yml exec api pnpm prisma db seed",
    "studio": "docker compose -f docker-compose.dev.yml exec api pnpm prisma studio",
    "test:api": "docker compose -f docker-compose.dev.yml exec api pnpm test",
    "test:e2e": "docker compose -f docker-compose.dev.yml run --rm api pnpm test:e2e"
  }
}
```

- [ ] **Step 2: 创建 pnpm-workspace.yaml**

```yaml
packages:
  - 'apps/*'
  - 'packages/*'
```

- [ ] **Step 3: 创建 .gitignore**

```
node_modules/
.pnpm-store/
dist/
build/
.env
.env.local
!.env.example
!.env.dev
*.log
.vscode/
.idea/
.DS_Store
postgres-data/
coverage/
apps/api/prisma/migrations/dev.db*
```

- [ ] **Step 4: 创建 .editorconfig、.gitattributes、.nvmrc、.npmrc**

`.editorconfig`:
```
root = true
[*]
charset = utf-8
end_of_line = lf
indent_size = 2
indent_style = space
insert_final_newline = true
trim_trailing_whitespace = true
[*.md]
trim_trailing_whitespace = false
```

`.gitattributes`:
```
* text=auto eol=lf
*.png binary *.jpg binary *.jpeg binary *.gif binary *.ico binary
```

`.nvmrc`:
```
20
```

`.npmrc`:
```
auto-install-peers=true
shamefully-hoist=false
strict-peer-dependencies=false
```

- [ ] **Step 5: 创建 .env.example**

```env
NODE_ENV=development
POSTGRES_USER=postgres
POSTGRES_PASSWORD=postgres_dev_pwd
POSTGRES_DB=mymenu
DATABASE_URL=postgresql://postgres:postgres_dev_pwd@postgres:5432/mymenu?schema=public
JWT_SECRET=dev-jwt-secret-change-in-production-min-32-chars
JWT_EXPIRES_IN=7d
PORT=3000
VITE_API_BASE_URL=http://localhost:3000/api
```

- [ ] **Step 6: 提交**

```bash
git add .
git commit -m "chore: initialize monorepo with pnpm workspaces"
```

---

## Task P0.2: 共享类型包

**Files:**
- Create: `packages/shared-types/{package.json,tsconfig.json,src/{index,common,recipe,ingredient,menu}.ts}`

- [ ] **Step 1: 创建 packages/shared-types/package.json**

```json
{
  "name": "@mymenu/shared-types",
  "version": "0.1.0",
  "private": true,
  "main": "./src/index.ts",
  "types": "./src/index.ts",
  "scripts": { "build": "tsc", "lint": "tsc --noEmit" },
  "devDependencies": { "typescript": "^5.3.0" }
}
```

- [ ] **Step 2: 创建 tsconfig.json**

```json
{
  "compilerOptions": {
    "target": "ES2022", "module": "ESNext", "moduleResolution": "Bundler",
    "lib": ["ES2022"], "strict": true, "esModuleInterop": true,
    "skipLibCheck": true, "declaration": true, "outDir": "./dist", "rootDir": "./src"
  },
  "include": ["src/**/*"]
}
```

- [ ] **Step 3: 创建 src/common.ts**

```typescript
export type ID = string;
export type ISODateString = string;
```

- [ ] **Step 4: 创建 src/recipe.ts**

```typescript
import type { ID, ISODateString } from './common';

export type DishType = 'MEAT' | 'SMALL_MEAT' | 'VEG' | 'SOUP' | 'COLD';
export type Difficulty = 'EASY' | 'MEDIUM' | 'HARD';

export const DISH_TYPE_LABELS: Record<DishType, string> = {
  MEAT: '荤', SMALL_MEAT: '小荤', VEG: '素', SOUP: '汤', COLD: '凉菜',
};
export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  EASY: '简单', MEDIUM: '中等', HARD: '困难',
};

export interface RecipeIngredient {
  id: ID;
  ingredientId: ID;
  ingredientName: string;
  category: string;
  quantity: number;
  unit: string;
  note: string | null;
}

export interface Step { id: ID; order: number; description: string; }

export interface Recipe {
  id: ID; name: string; dishType: DishType; cuisine: string | null;
  difficulty: Difficulty; durationMin: number; description: string | null;
  coverImage: string | null; createdAt: ISODateString; updatedAt: ISODateString;
  ingredients?: RecipeIngredient[]; steps?: Step[];
}

export interface RecipeFilter {
  dishType?: DishType; cuisine?: string; difficulty?: Difficulty;
  search?: string; page?: number; pageSize?: number;
}
```

- [ ] **Step 5: 创建 src/ingredient.ts**

```typescript
import type { ID } from './common';

export interface Ingredient {
  id: ID; name: string; category: string; defaultUnit: string;
}

export const INGREDIENT_CATEGORIES = ['肉禽', '水产', '蔬菜', '豆制品', '调料', '其他'] as const;
export type IngredientCategory = typeof INGREDIENT_CATEGORIES[number];
```

- [ ] **Step 6: 创建 src/menu.ts**

```typescript
import type { ID, ISODateString } from './common';
import type { DishType, Difficulty, Recipe } from './recipe';

export interface ConfigRule {
  type: DishType; difficultyMax?: Difficulty; durationMax?: number;
}

export interface MenuConfig {
  id: ID; name: string; rules: ConfigRule[]; isDefault: boolean; createdAt: ISODateString;
}

export interface MenuItem {
  id: ID; date: ISODateString; dishType: DishType; position: number; recipe: Recipe;
}

export interface Menu {
  id: ID; name: string; startDate: ISODateString; endDate: ISODateString;
  configId: ID | null; status: 'ACTIVE' | 'ARCHIVED'; createdAt: ISODateString;
  items: MenuItem[];
}

export interface ShoppingListItem {
  ingredientId: ID; name: string; category: string; totalQuantity: number;
  unit: string; fromRecipes: string[];
}

export interface ShoppingList {
  menuId: ID; dateRange: string; items: ShoppingListItem[];
  summary: { totalItems: number; filteredPantryItems: number; recipeCount: number };
}
```

- [ ] **Step 7: 创建 src/index.ts**

```typescript
export * from './common';
export * from './recipe';
export * from './ingredient';
export * from './menu';
```

- [ ] **Step 8: 提交**

```bash
git add packages/shared-types/
git commit -m "feat(shared-types): add cross-package TypeScript type definitions"
```

---

## Task P0.3: Docker Compose 开发环境

**Files:**
- Create: `docker/{api.dev.Dockerfile,web.dev.Dockerfile,postgres-init/01-extensions.sql}`, `docker-compose.dev.yml`

- [ ] **Step 1: 创建 docker/api.dev.Dockerfile**

```dockerfile
FROM node:20-alpine
RUN apk add --no-cache openssl
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate
COPY pnpm-workspace.yaml package.json .npmrc ./
COPY packages/shared-types/package.json ./packages/shared-types/
COPY apps/api/package.json ./apps/api/
RUN pnpm install --frozen-lockfile
COPY packages/shared-types ./packages/shared-types
COPY apps/api ./apps/api
WORKDIR /app/apps/api
RUN pnpm prisma generate
EXPOSE 3000
CMD ["pnpm", "run", "start:dev"]
```

- [ ] **Step 2: 创建 docker/web.dev.Dockerfile**

```dockerfile
FROM node:20-alpine
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate
COPY pnpm-workspace.yaml package.json .npmrc ./
COPY packages/shared-types/package.json ./packages/shared-types/
COPY apps/web/package.json ./apps/web/
RUN pnpm install --frozen-lockfile
COPY packages/shared-types ./packages/shared-types
COPY apps/web ./apps/web
WORKDIR /app/apps/web
EXPOSE 5173
CMD ["pnpm", "run", "dev", "--", "--host", "0.0.0.0"]
```

- [ ] **Step 3: 创建 docker/postgres-init/01-extensions.sql**

```sql
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
```

- [ ] **Step 4: 创建 docker-compose.dev.yml**

```yaml
version: '3.8'
services:
  postgres:
    image: postgres:15-alpine
    container_name: mymenu-postgres
    environment:
      POSTGRES_USER: ${POSTGRES_USER:-postgres}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:-postgres_dev_pwd}
      POSTGRES_DB: ${POSTGRES_DB:-mymenu}
    ports: ["5432:5432"]
    volumes:
      - postgres-data:/var/lib/postgresql/data
      - ./docker/postgres-init:/docker-entrypoint-initdb.d
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${POSTGRES_USER:-postgres}"]
      interval: 5s
      timeout: 5s
      retries: 5
  api:
    build: { context: ., dockerfile: docker/api.dev.Dockerfile }
    container_name: mymenu-api
    environment:
      NODE_ENV: development
      DATABASE_URL: postgresql://${POSTGRES_USER:-postgres}:${POSTGRES_PASSWORD:-postgres_dev_pwd}@postgres:5432/${POSTGRES_DB:-mymenu}?schema=public
      JWT_SECRET: ${JWT_SECRET:-dev-jwt-secret-change-in-production-min-32-chars}
      JWT_EXPIRES_IN: ${JWT_EXPIRES_IN:-7d}
      PORT: 3000
    ports: ["3000:3000"]
    volumes:
      - ./apps/api/src:/app/apps/api/src
      - ./apps/api/prisma:/app/apps/api/prisma
      - ./packages/shared-types/src:/app/packages/shared-types/src
    depends_on:
      postgres: { condition: service_healthy }
    command: sh -c "pnpm prisma generate && pnpm run start:dev"
  web:
    build: { context: ., dockerfile: docker/web.dev.Dockerfile }
    container_name: mymenu-web
    environment:
      VITE_API_BASE_URL: ${VITE_API_BASE_URL:-http://localhost:3000/api}
    ports: ["5173:5173"]
    volumes:
      - ./apps/web/src:/app/apps/web/src
      - ./apps/web/index.html:/app/apps/web/index.html
      - ./apps/web/vite.config.ts:/app/apps/web/vite.config.ts
      - ./apps/web/tailwind.config.ts:/app/apps/web/tailwind.config.ts
      - ./packages/shared-types/src:/app/packages/shared-types/src
    depends_on: [api]
volumes:
  postgres-data:
    driver: local
```

- [ ] **Step 5: 提交**

```bash
git add docker/ docker-compose.dev.yml
git commit -m "chore: add Docker Compose dev environment"
```

---

## Task P0.4: 后端 NestJS 脚手架

**Files:**
- Create: `apps/api/{package.json,tsconfig.json,tsconfig.build.json,nest-cli.json,src/{main.ts,app.module.ts,prisma/{prisma.module,prisma.service}.ts,common/{filters/http-exception.filter.ts,exceptions/business.exception.ts},health/{health.module.ts,health.controller.ts}}}`

- [ ] **Step 1: 创建 apps/api/package.json**

完整依赖：NestJS 10、Prisma 5、class-validator、passport-jwt、bcrypt、Swagger 等。

```json
{
  "name": "@mymenu/api",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "build": "nest build",
    "start:dev": "nest start --watch",
    "start:prod": "node dist/main",
    "test": "vitest run",
    "test:watch": "vitest",
    "test:e2e": "vitest run --config vitest.e2e.config.ts",
    "prisma": "prisma"
  },
  "dependencies": {
    "@nestjs/common": "^10.3.0", "@nestjs/core": "^10.3.0",
    "@nestjs/platform-express": "^10.3.0", "@nestjs/config": "^3.1.0",
    "@nestjs/jwt": "^10.2.0", "@nestjs/passport": "^10.0.0",
    "@nestjs/swagger": "^7.3.0", "@prisma/client": "^5.10.0",
    "@mymenu/shared-types": "workspace:*",
    "bcrypt": "^5.1.1", "class-transformer": "^0.5.1",
    "class-validator": "^0.14.1",
    "passport": "^0.7.0", "passport-jwt": "^4.0.1",
    "reflect-metadata": "^0.2.0", "rxjs": "^7.8.1"
  },
  "devDependencies": {
    "@nestjs/cli": "^10.3.0", "@nestjs/schematics": "^10.1.0",
    "@nestjs/testing": "^10.3.0",
    "@types/bcrypt": "^5.0.2", "@types/express": "^4.17.21",
    "@types/jest": "^29.5.11", "@types/node": "^20.11.0",
    "@types/passport-jwt": "^4.0.0", "@types/supertest": "^6.0.2",
    "prisma": "^5.10.0", "supertest": "^6.3.4",
    "ts-node": "^10.9.2", "typescript": "^5.3.3",
    "vitest": "^1.2.0"
  }
}
```

- [ ] **Step 2: 创建 tsconfig.json / tsconfig.build.json / nest-cli.json**

`apps/api/tsconfig.json`:
```json
{
  "compilerOptions": {
    "module": "commonjs", "declaration": true, "removeComments": true,
    "emitDecoratorMetadata": true, "experimentalDecorators": true,
    "allowSyntheticDefaultImports": true, "target": "ES2022",
    "sourceMap": true, "outDir": "./dist", "baseUrl": "./",
    "incremental": true, "skipLibCheck": true,
    "strictNullChecks": true, "noImplicitAny": true,
    "strictBindCallApply": true, "forceConsistentCasingInFileNames": true,
    "noFallthroughCasesInSwitch": true, "esModuleInterop": true,
    "resolveJsonModule": true,
    "paths": { "@mymenu/shared-types": ["../../packages/shared-types/src"] }
  },
  "include": ["src/**/*", "test/**/*"]
}
```

`apps/api/tsconfig.build.json`:
```json
{ "extends": "./tsconfig.json", "exclude": ["node_modules", "test", "dist", "**/*spec.ts"] }
```

`apps/api/nest-cli.json`:
```json
{
  "$schema": "https://json.schemastore.org/nest-cli",
  "collection": "@nestjs/schematics",
  "sourceRoot": "src",
  "compilerOptions": { "deleteOutDir": true }
}
```

- [ ] **Step 3: 创建 src/main.ts**

```typescript
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('api');
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.useGlobalFilters(new HttpExceptionFilter());
  app.enableCors({ origin: true, credentials: true });

  const config = new DocumentBuilder()
    .setTitle('MyMenu API').setDescription('MyMenu REST API').setVersion('1.0')
    .addBearerAuth().build();
  SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, config));

  const port = process.env.PORT || 3000;
  await app.listen(port, '0.0.0.0');
  console.log(`MyMenu API: http://localhost:${port}`);
  console.log(`Swagger:    http://localhost:${port}/api/docs`);
}
bootstrap();
```

- [ ] **Step 4: 创建 src/app.module.ts**

```typescript
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module';
import { HealthModule } from './health/health.module';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule, HealthModule, AuthModule, UsersModule,
  ],
})
export class AppModule {}
```

- [ ] **Step 5: 创建 PrismaService 和 PrismaModule**

`apps/api/src/prisma/prisma.service.ts`:
```typescript
import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  async onModuleInit() { await this.$connect(); }
  async onModuleDestroy() { await this.$disconnect(); }
}
```

`apps/api/src/prisma/prisma.module.ts`:
```typescript
import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';

@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
```

- [ ] **Step 6: 创建异常过滤器和业务异常类**

`apps/api/src/common/exceptions/business.exception.ts`:
```typescript
import { HttpException, HttpStatus } from '@nestjs/common';

export class BusinessException extends HttpException {
  constructor(message: string, code = 'BUSINESS_ERROR', status: HttpStatus = HttpStatus.BAD_REQUEST) {
    super({ message, code }, status);
  }
}
```

`apps/api/src/common/filters/http-exception.filter.ts`:
```typescript
import { ExceptionFilter, Catch, ArgumentsHost, HttpException, HttpStatus } from '@nestjs/common';
import { Response } from 'express';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();
    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message: string | object = 'Internal server error';
    let code = 'INTERNAL_ERROR';
    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const res = exception.getResponse();
      if (typeof res === 'string') message = res;
      else if (typeof res === 'object' && res !== null) {
        message = (res as any).message || res;
        code = (res as any).code || code;
      }
    } else if (exception instanceof Error) message = exception.message;
    response.status(status).json({ statusCode: status, code, message, timestamp: new Date().toISOString() });
  }
}
```

- [ ] **Step 7: 创建 Health 模块**

`apps/api/src/health/health.module.ts`:
```typescript
import { Module } from '@nestjs/common';
import { HealthController } from './health.controller';
import { PrismaService } from '../prisma/prisma.service';

@Module({ controllers: [HealthController], providers: [PrismaService] })
export class HealthModule {}
```

`apps/api/src/health/health.controller.ts`:
```typescript
import { Controller, Get } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Controller('health')
export class HealthController {
  constructor(private prisma: PrismaService) {}
  @Get()
  async check() {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return { status: 'ok', database: 'up' };
    } catch (e) {
      return { status: 'degraded', database: 'down', error: (e as Error).message };
    }
  }
}
```

- [ ] **Step 8: 提交**

```bash
git add apps/api/
git commit -m "feat(api): scaffold NestJS backend with health check"
```

---

## Task P0.5: Prisma Schema + 初始迁移

**Files:**
- Create: `apps/api/prisma/schema.prisma`

> 📋 **完整 schema 见设计文档** `docs/superpowers/specs/2026-06-01-mymenu-design.md` § 4。直接复制该节的 Prisma Schema 代码到 `apps/api/prisma/schema.prisma`。

- [ ] **Step 1: 复制设计文档 § 4 的 Prisma Schema 到 schema.prisma**

- [ ] **Step 2: 启动容器并应用迁移**

```bash
docker compose -f docker-compose.dev.yml up -d postgres
# 等待 postgres 健康（约 5-10 秒）
docker compose -f docker-compose.dev.yml up -d --build api
# 在 api 容器内执行
docker compose -f docker-compose.dev.yml exec api pnpm prisma migrate dev --name init
```

预期：生成 `apps/api/prisma/migrations/<timestamp>_init/migration.sql`，无错误。

- [ ] **Step 3: 提交**

```bash
git add apps/api/prisma/
git commit -m "feat(api): add Prisma schema with initial migration"
```

---

## Task P0.6: Auth 模块（DTO + Service）

**Files:**
- Create: `apps/api/src/auth/dto/{register,login}.dto.ts`, `apps/api/src/auth/auth.service.ts`, `apps/api/src/auth/auth.module.ts`

- [ ] **Step 1: 创建 DTOs**

`apps/api/src/auth/dto/register.dto.ts`:
```typescript
import { IsEmail, IsString, MinLength, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class RegisterDto {
  @ApiProperty() @IsEmail() email!: string;
  @ApiProperty({ minLength: 6, maxLength: 64 }) @IsString() @MinLength(6) @MaxLength(64) password!: string;
  @ApiProperty({ minLength: 1, maxLength: 50 }) @IsString() @MinLength(1) @MaxLength(50) name!: string;
}
```

`apps/api/src/auth/dto/login.dto.ts`:
```typescript
import { IsEmail, IsString, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class LoginDto {
  @ApiProperty() @IsEmail() email!: string;
  @ApiProperty() @IsString() @MinLength(6) password!: string;
}
```

- [ ] **Step 2: 创建 auth.service.ts**

```typescript
import { Injectable, UnauthorizedException, ConflictException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import * as bcrypt from 'bcrypt';

@Injectable()
export class AuthService {
  constructor(private prisma: PrismaService, private jwt: JwtService) {}

  async register(dto: RegisterDto) {
    const existing = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (existing) throw new ConflictException('该邮箱已被注册');
    const passwordHash = await bcrypt.hash(dto.password, 10);
    const user = await this.prisma.user.create({
      data: { email: dto.email, passwordHash, name: dto.name },
      select: { id: true, email: true, name: true, createdAt: true },
    });
    return this.signToken(user);
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (!user) throw new UnauthorizedException('邮箱或密码错误');
    const ok = await bcrypt.compare(dto.password, user.passwordHash);
    if (!ok) throw new UnauthorizedException('邮箱或密码错误');
    return this.signToken({ id: user.id, email: user.email, name: user.name, createdAt: user.createdAt });
  }

  async getProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, name: true, createdAt: true },
    });
    if (!user) throw new UnauthorizedException('用户不存在');
    return user;
  }

  private signToken(user: { id: string; email: string; name: string }) {
    const token = this.jwt.sign({ sub: user.id, email: user.email });
    return { token, user: { id: user.id, email: user.email, name: user.name } };
  }
}
```

- [ ] **Step 3: 创建 auth.module.ts**

```typescript
import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ConfigService } from '@nestjs/config';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtStrategy } from './jwt.strategy';

@Module({
  imports: [
    PassportModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get<string>('JWT_SECRET'),
        signOptions: { expiresIn: config.get<string>('JWT_EXPIRES_IN', '7d') },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtStrategy],
  exports: [AuthService],
})
export class AuthModule {}
```

- [ ] **Step 4: 提交**

```bash
git add apps/api/src/auth/
git commit -m "feat(auth): add DTOs and service for register/login/profile"
```

---

## Task P0.7: Auth Controller + JWT Strategy + Guard

**Files:**
- Create: `apps/api/src/auth/{auth.controller.ts,jwt.strategy.ts}`, `apps/api/src/common/{decorators/current-user.decorator.ts,guards/jwt-auth.guard.ts}`, `apps/api/src/users/{users.module.ts,users.controller.ts,users.service.ts}`

- [ ] **Step 1: 创建 jwt.strategy.ts**

```typescript
import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';

export interface JwtPayload { sub: string; email: string; }

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(config: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.get<string>('JWT_SECRET')!,
    });
  }
  async validate(payload: JwtPayload) { return { userId: payload.sub, email: payload.email }; }
}
```

- [ ] **Step 2: 创建 auth.controller.ts**

```typescript
import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private auth: AuthService) {}
  @Post('register') register(@Body() dto: RegisterDto) { return this.auth.register(dto); }
  @Post('login') login(@Body() dto: LoginDto) { return this.auth.login(dto); }
  @Get('me') @UseGuards(JwtAuthGuard) @ApiBearerAuth()
  me(@CurrentUser() user: { userId: string }) { return this.auth.getProfile(user.userId); }
}
```

- [ ] **Step 3: 创建 common/decorators/current-user.decorator.ts**

```typescript
import { createParamDecorator, ExecutionContext } from '@nestjs/common';
export const CurrentUser = createParamDecorator(
  (data: unknown, ctx: ExecutionContext) => ctx.switchToHttp().getRequest().user,
);
```

- [ ] **Step 4: 创建 common/guards/jwt-auth.guard.ts**

```typescript
import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
@Injectable() export class JwtAuthGuard extends AuthGuard('jwt') {}
```

- [ ] **Step 5: 创建 Users 模块**

`apps/api/src/users/users.service.ts`:
```typescript
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}
  async findById(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id }, select: { id: true, email: true, name: true, createdAt: true },
    });
    if (!user) throw new NotFoundException('用户不存在');
    return user;
  }
}
```

`apps/api/src/users/users.controller.ts`:
```typescript
import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { UsersService } from './users.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@ApiTags('users') @ApiBearerAuth() @UseGuards(JwtAuthGuard)
@Controller('users')
export class UsersController {
  constructor(private users: UsersService) {}
  @Get('me') me(@CurrentUser() user: { userId: string }) { return this.users.findById(user.userId); }
}
```

`apps/api/src/users/users.module.ts`:
```typescript
import { Module } from '@nestjs/common';
import { UsersService } from './users.service';
import { UsersController } from './users.controller';
@Module({ controllers: [UsersController], providers: [UsersService], exports: [UsersService] })
export class UsersModule {}
```

- [ ] **Step 6: 启动验证**

```bash
docker compose -f docker-compose.dev.yml up -d --build api
curl http://localhost:3000/api/health
```

预期：`{"status":"ok","database":"up"}`

- [ ] **Step 7: 提交**

```bash
git add apps/api/src/
git commit -m "feat(auth): add JWT strategy, controller, guard, users module"
```

---

## Task P0.8: Auth e2e 测试

**Files:**
- Create: `apps/api/vitest.config.ts`, `apps/api/vitest.e2e.config.ts`, `apps/api/test/auth.e2e-spec.ts`

- [ ] **Step 1: 创建 vitest 配置**

`apps/api/vitest.config.ts`:
```typescript
import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: {
    globals: true, environment: 'node',
    include: ['src/**/*.spec.ts', 'test/**/*.spec.ts'],
    exclude: ['node_modules', 'dist', 'test/**/*.e2e-spec.ts'],
  },
});
```

`apps/api/vitest.e2e.config.ts`:
```typescript
import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: { globals: true, include: ['test/**/*.e2e-spec.ts'], testTimeout: 30000, hookTimeout: 30000 },
});
```

- [ ] **Step 2: 创建 test/auth.e2e-spec.ts**

```typescript
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';

describe('Auth (e2e)', () => {
  let app: INestApplication;
  const testUser = { email: `test-${Date.now()}@example.com`, password: 'password123', name: '测试' };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();
  });
  afterAll(async () => { await app.close(); });

  it('POST /api/auth/register - 成功', async () => {
    const res = await request(app.getHttpServer()).post('/api/auth/register').send(testUser).expect(201);
    expect(res.body.token).toBeDefined();
    expect(res.body.user.email).toBe(testUser.email);
  });
  it('POST /api/auth/register - 重复邮箱', async () => {
    await request(app.getHttpServer()).post('/api/auth/register').send(testUser).expect(409);
  });
  it('POST /api/auth/login - 成功', async () => {
    const res = await request(app.getHttpServer()).post('/api/auth/login')
      .send({ email: testUser.email, password: testUser.password }).expect(201);
    expect(res.body.token).toBeDefined();
  });
  it('POST /api/auth/login - 错误密码', async () => {
    await request(app.getHttpServer()).post('/api/auth/login')
      .send({ email: testUser.email, password: 'wrong-pwd' }).expect(401);
  });
  it('GET /api/auth/me - 无 token', async () => {
    await request(app.getHttpServer()).get('/api/auth/me').expect(401);
  });
  it('GET /api/auth/me - 有效 token', async () => {
    const login = await request(app.getHttpServer()).post('/api/auth/login')
      .send({ email: testUser.email, password: testUser.password });
    const res = await request(app.getHttpServer()).get('/api/auth/me')
      .set('Authorization', `Bearer ${login.body.token}`).expect(200);
    expect(res.body.email).toBe(testUser.email);
  });
});
```

- [ ] **Step 3: 运行 e2e 测试**

```bash
docker compose -f docker-compose.dev.yml up -d postgres
docker compose -f docker-compose.dev.yml run --rm api pnpm prisma migrate deploy
docker compose -f docker-compose.dev.yml run --rm api pnpm test:e2e
```

预期：6 个测试全绿

- [ ] **Step 4: 提交**

```bash
git add apps/api/test/ apps/api/vitest.config.ts apps/api/vitest.e2e.config.ts
git commit -m "test(auth): add e2e tests for register/login/profile"
```

---

## Task P0.9: 前端 Vite + React + Tailwind 脚手架

**Files:**
- Create: `apps/web/{package.json,tsconfig.json,tsconfig.node.json,vite.config.ts,tailwind.config.ts,postcss.config.js,index.html,src/{main.tsx,App.tsx,index.css}}`

- [ ] **Step 1: 创建 apps/web/package.json**

```json
{
  "name": "@mymenu/web",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite", "build": "tsc && vite build", "preview": "vite preview",
    "test": "vitest run", "test:watch": "vitest"
  },
  "dependencies": {
    "@mymenu/shared-types": "workspace:*",
    "axios": "^1.6.7", "class-variance-authority": "^0.7.0", "clsx": "^2.1.0",
    "lucide-react": "^0.344.0",
    "react": "^18.2.0", "react-dom": "^18.2.0",
    "react-hook-form": "^7.50.1", "react-router-dom": "^6.22.0",
    "tailwind-merge": "^2.2.1", "tailwindcss-animate": "^1.0.7", "zustand": "^4.5.0"
  },
  "devDependencies": {
    "@testing-library/jest-dom": "^6.4.0", "@testing-library/react": "^14.2.1",
    "@types/react": "^18.2.55", "@types/react-dom": "^18.2.19",
    "@vitejs/plugin-react": "^4.2.1", "autoprefixer": "^10.4.17",
    "jsdom": "^24.0.0", "postcss": "^8.4.35",
    "tailwindcss": "^3.4.1", "typescript": "^5.3.3", "vite": "^5.1.0", "vitest": "^1.2.0"
  }
}
```

- [ ] **Step 2: 创建 tsconfig.json / tsconfig.node.json**

`apps/web/tsconfig.json`:
```json
{
  "compilerOptions": {
    "target": "ES2022", "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "module": "ESNext", "moduleResolution": "Bundler",
    "skipLibCheck": true, "esModuleInterop": true, "allowSyntheticDefaultImports": true,
    "strict": true, "noUnusedLocals": false, "noUnusedParameters": false,
    "noFallthroughCasesInSwitch": true, "resolveJsonModule": true,
    "isolatedModules": true, "noEmit": true, "jsx": "react-jsx",
    "paths": { "@/*": ["./src/*"], "@mymenu/shared-types": ["../../packages/shared-types/src"] }
  },
  "include": ["src"], "references": [{ "path": "./tsconfig.node.json" }]
}
```

`apps/web/tsconfig.node.json`:
```json
{
  "compilerOptions": {
    "composite": true, "skipLibCheck": true, "module": "ESNext",
    "moduleResolution": "Bundler", "allowSyntheticDefaultImports": true, "strict": true
  },
  "include": ["vite.config.ts"]
}
```

- [ ] **Step 3: 创建 vite.config.ts**

```typescript
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      '@mymenu/shared-types': path.resolve(__dirname, '../../packages/shared-types/src'),
    },
  },
  server: { port: 5173, host: '0.0.0.0', proxy: { '/api': { target: 'http://localhost:3000', changeOrigin: true } } },
});
```

- [ ] **Step 4: 创建 tailwind.config.ts**

```typescript
import type { Config } from 'tailwindcss';
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        border: 'hsl(var(--border))', input: 'hsl(var(--input))', ring: 'hsl(var(--ring))',
        background: 'hsl(var(--background))', foreground: 'hsl(var(--foreground))',
        primary: { DEFAULT: 'hsl(var(--primary))', foreground: 'hsl(var(--primary-foreground))' },
        secondary: { DEFAULT: 'hsl(var(--secondary))', foreground: 'hsl(var(--secondary-foreground))' },
        destructive: { DEFAULT: 'hsl(var(--destructive))', foreground: 'hsl(var(--destructive-foreground))' },
        muted: { DEFAULT: 'hsl(var(--muted))', foreground: 'hsl(var(--muted-foreground))' },
        accent: { DEFAULT: 'hsl(var(--accent))', foreground: 'hsl(var(--accent-foreground))' },
        card: { DEFAULT: 'hsl(var(--card))', foreground: 'hsl(var(--card-foreground))' },
      },
      borderRadius: { lg: 'var(--radius)', md: 'calc(var(--radius) - 2px)', sm: 'calc(var(--radius) - 4px)' },
    },
  },
  plugins: [require('tailwindcss-animate')],
} satisfies Config;
```

- [ ] **Step 5: 创建 postcss.config.js**

```javascript
export default { plugins: { tailwindcss: {}, autoprefixer: {} } };
```

- [ ] **Step 6: 创建 index.html**

```html
<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>MyMenu</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

- [ ] **Step 7: 创建 src/index.css（含 shadcn CSS 变量）**

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

@layer base {
  :root {
    --background: 0 0% 100%;
    --foreground: 222.2 84% 4.9%;
    --card: 0 0% 100%;
    --card-foreground: 222.2 84% 4.9%;
    --primary: 24 95% 53%;
    --primary-foreground: 0 0% 100%;
    --secondary: 210 40% 96.1%;
    --secondary-foreground: 222.2 47.4% 11.2%;
    --muted: 210 40% 96.1%;
    --muted-foreground: 215.4 16.3% 46.9%;
    --accent: 210 40% 96.1%;
    --accent-foreground: 222.2 47.4% 11.2%;
    --destructive: 0 84.2% 60.2%;
    --destructive-foreground: 210 40% 98%;
    --border: 214.3 31.8% 91.4%;
    --input: 214.3 31.8% 91.4%;
    --ring: 24 95% 53%;
    --radius: 0.5rem;
  }
  * { @apply border-border; }
  body { @apply bg-background text-foreground; }
}
```

- [ ] **Step 8: 创建 src/main.tsx**

```typescript
import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>,
);
```

- [ ] **Step 9: 创建 src/App.tsx（占位）**

```typescript
function App() {
  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="text-center">
        <h1 className="text-4xl font-bold text-primary">🍳 MyMenu</h1>
        <p className="text-muted-foreground mt-2">脚手架已就绪</p>
      </div>
    </div>
  );
}
export default App;
```

- [ ] **Step 10: 启动验证**

```bash
docker compose -f docker-compose.dev.yml up -d --build web
# 浏览器访问 http://localhost:5173
```

预期：看到 "🍳 MyMenu" 标题

- [ ] **Step 11: 提交**

```bash
git add apps/web/
git commit -m "feat(web): scaffold Vite + React + TailwindCSS"
```

---

## Task P0.10: 前端 API 客户端 + Auth Store + 登录注册页

**Files:**
- Create: `apps/web/src/lib/{api.ts,utils.ts}`, `apps/web/src/stores/authStore.ts`, `apps/web/src/components/ui/{button,input,label,card}.tsx`, `apps/web/src/components/layout/{AppShell.tsx,ProtectedRoute.tsx}`, `apps/web/src/pages/{LoginPage.tsx,RegisterPage.tsx,HomePage.tsx}`, `apps/web/src/router.tsx`, 修改 `apps/web/src/App.tsx`

- [ ] **Step 1: 创建 src/lib/utils.ts**

```typescript
import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
export function cn(...inputs: ClassValue[]) { return twMerge(clsx(inputs)); }
```

- [ ] **Step 2: 创建 src/lib/api.ts**

```typescript
import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import { useAuthStore } from '@/stores/authStore';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

export const api = axios.create({ baseURL: API_BASE, timeout: 10000 });

api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = useAuthStore.getState().token;
  if (token) config.headers.set('Authorization', `Bearer ${token}`);
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (error: AxiosError) => {
    if (error.response?.status === 401) {
      useAuthStore.getState().logout();
      if (window.location.pathname !== '/login') window.location.href = '/login';
    }
    return Promise.reject(error);
  },
);

export function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { message?: string | string[] } | undefined;
    if (data?.message) return Array.isArray(data.message) ? data.message.join('; ') : data.message;
  }
  return (error as Error).message || '未知错误';
}
```

- [ ] **Step 3: 创建 src/stores/authStore.ts**

```typescript
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface AuthUser { id: string; email: string; name: string; }
interface AuthState {
  token: string | null; user: AuthUser | null;
  setAuth: (token: string, user: AuthUser) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist((set) => ({
    token: null, user: null,
    setAuth: (token, user) => set({ token, user }),
    logout: () => set({ token: null, user: null }),
  }), { name: 'mymenu-auth' }),
);
```

- [ ] **Step 4: 创建 shadcn/ui 基础组件（button、input、label、card）**

按 shadcn/ui 官方模式手写四个组件（Class Variance Authority + forwardRef + cn util）。

`apps/web/src/components/ui/button.tsx`:
```typescript
import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground hover:bg-primary/90',
        destructive: 'bg-destructive text-destructive-foreground hover:bg-destructive/90',
        outline: 'border border-input bg-background hover:bg-accent hover:text-accent-foreground',
        secondary: 'bg-secondary text-secondary-foreground hover:bg-secondary/80',
        ghost: 'hover:bg-accent hover:text-accent-foreground',
        link: 'text-primary underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-10 px-4 py-2', sm: 'h-9 rounded-md px-3',
        lg: 'h-11 rounded-md px-8', icon: 'h-10 w-10',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
);

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {}
export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />
  ),
);
Button.displayName = 'Button';
```

`apps/web/src/components/ui/input.tsx`:
```typescript
import * as React from 'react';
import { cn } from '@/lib/utils';
export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, type, ...props }, ref) => (
    <input type={type}
      className={cn('flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50', className)}
      ref={ref} {...props}
    />
  ),
);
Input.displayName = 'Input';
```

`apps/web/src/components/ui/label.tsx`:
```typescript
import * as React from 'react';
import { cn } from '@/lib/utils';
export const Label = React.forwardRef<HTMLLabelElement, React.LabelHTMLAttributes<HTMLLabelElement>>(
  ({ className, ...props }, ref) => (
    <label ref={ref} className={cn('text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70', className)} {...props} />
  ),
);
Label.displayName = 'Label';
```

`apps/web/src/components/ui/card.tsx`:
```typescript
import * as React from 'react';
import { cn } from '@/lib/utils';
export const Card = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => <div ref={ref} className={cn('rounded-lg border bg-card text-card-foreground shadow-sm', className)} {...props} />
);
Card.displayName = 'Card';
export const CardHeader = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => <div ref={ref} className={cn('flex flex-col space-y-1.5 p-6', className)} {...props} />
);
CardHeader.displayName = 'CardHeader';
export const CardTitle = React.forwardRef<HTMLParagraphElement, React.HTMLAttributes<HTMLHeadingElement>>(
  ({ className, ...props }, ref) => <h3 ref={ref} className={cn('text-2xl font-semibold leading-none tracking-tight', className)} {...props} />
);
CardTitle.displayName = 'CardTitle';
export const CardContent = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => <div ref={ref} className={cn('p-6 pt-0', className)} {...props} />
);
CardContent.displayName = 'CardContent';
```

- [ ] **Step 5: 创建 LoginPage 和 RegisterPage**

`apps/web/src/pages/LoginPage.tsx`:
```typescript
import { useState, FormEvent } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { api, getErrorMessage } from '@/lib/api';
import { useAuthStore } from '@/stores/authStore';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default function LoginPage() {
  const navigate = useNavigate();
  const setAuth = useAuthStore((s) => s.setAuth);
  const [email, setEmail] = useState(''); const [password, setPassword] = useState('');
  const [error, setError] = useState(''); const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault(); setError(''); setLoading(true);
    try {
      const res = await api.post('/auth/login', { email, password });
      setAuth(res.data.token, res.data.user);
      navigate('/');
    } catch (err) { setError(getErrorMessage(err)); } finally { setLoading(false); }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/40 p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <CardTitle className="text-3xl">🍳 MyMenu</CardTitle>
          <p className="text-sm text-muted-foreground mt-2">不再为"今天吃什么"发愁</p>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">邮箱</Label>
              <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">密码</Label>
              <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            </div>
            {error && <p className="text-sm text-destructive">{error}</p>}
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? '登录中...' : '登 录'}
            </Button>
            <p className="text-center text-sm text-muted-foreground">
              还没有账号？<Link to="/register" className="text-primary hover:underline">立即注册</Link>
            </p>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
```

`apps/web/src/pages/RegisterPage.tsx`（结构同 LoginPage，调用 `/auth/register`，多一个 name 字段）：
```typescript
import { useState, FormEvent } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { api, getErrorMessage } from '@/lib/api';
import { useAuthStore } from '@/stores/authStore';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default function RegisterPage() {
  const navigate = useNavigate();
  const setAuth = useAuthStore((s) => s.setAuth);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState(''); const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault(); setError(''); setLoading(true);
    try {
      const res = await api.post('/auth/register', { email, password, name });
      setAuth(res.data.token, res.data.user);
      navigate('/');
    } catch (err) { setError(getErrorMessage(err)); } finally { setLoading(false); }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/40 p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <CardTitle className="text-3xl">🍳 MyMenu</CardTitle>
          <p className="text-sm text-muted-foreground mt-2">创建账号，开始规划你的菜单</p>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} className="space-y-4">
            <div className="space-y-2"><Label>邮箱</Label><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
            <div className="space-y-2"><Label>昵称</Label><Input value={name} onChange={(e) => setName(e.target.value)} required /></div>
            <div className="space-y-2"><Label>密码（≥6 位）</Label><Input type="password" minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} required /></div>
            {error && <p className="text-sm text-destructive">{error}</p>}
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? '注册中...' : '注 册'}
            </Button>
            <p className="text-center text-sm text-muted-foreground">
              已有账号？<Link to="/login" className="text-primary hover:underline">立即登录</Link>
            </p>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
```

- [ ] **Step 6: 创建 ProtectedRoute**

`apps/web/src/components/layout/ProtectedRoute.tsx`:
```typescript
import { Navigate } from 'react-router-dom';
import { useAuthStore } from '@/stores/authStore';
export default function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const token = useAuthStore((s) => s.token);
  if (!token) return <Navigate to="/login" replace />;
  return <>{children}</>;
}
```

- [ ] **Step 7: 创建 AppShell**

`apps/web/src/components/layout/AppShell.tsx`:
```typescript
import { Link, Outlet, useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/stores/authStore';
import { Button } from '@/components/ui/button';

export default function AppShell() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);

  return (
    <div className="min-h-screen bg-muted/40">
      <header className="border-b bg-card">
        <div className="container mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-6">
            <Link to="/" className="text-xl font-bold text-primary">🍳 MyMenu</Link>
            <nav className="flex gap-4 text-sm">
              <Link to="/recipes" className="text-muted-foreground hover:text-foreground">菜谱库</Link>
              <Link to="/menus" className="text-muted-foreground hover:text-foreground">菜单</Link>
              <Link to="/settings/menu-configs" className="text-muted-foreground hover:text-foreground">设置</Link>
            </nav>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm text-muted-foreground">{user?.name}</span>
            <Button variant="ghost" size="sm" onClick={() => { logout(); navigate('/login'); }}>登出</Button>
          </div>
        </div>
      </header>
      <main className="container mx-auto px-4 py-6"><Outlet /></main>
    </div>
  );
}
```

- [ ] **Step 8: 创建 HomePage**

`apps/web/src/pages/HomePage.tsx`:
```typescript
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default function HomePage() {
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">欢迎使用 MyMenu</h1>
      <div className="grid gap-4 md:grid-cols-3">
        <Card><CardHeader><CardTitle>📖 菜谱库</CardTitle></CardHeader>
          <CardContent><p className="text-sm text-muted-foreground mb-4">管理你学会的所有菜谱</p>
            <Button asChild><Link to="/recipes">查看菜谱</Link></Button></CardContent></Card>
        <Card><CardHeader><CardTitle>📅 菜单生成</CardTitle></CardHeader>
          <CardContent><p className="text-sm text-muted-foreground mb-4">一键生成可配置的菜单</p>
            <Button asChild><Link to="/menus/new">生成菜单</Link></Button></CardContent></Card>
        <Card><CardHeader><CardTitle>🛒 采购清单</CardTitle></CardHeader>
          <CardContent><p className="text-sm text-muted-foreground mb-4">自动汇总采购食材</p>
            <Button asChild variant="outline"><Link to="/menus">查看菜单历史</Link></Button></CardContent></Card>
      </div>
    </div>
  );
}
```

- [ ] **Step 9: 创建 router.tsx**

`apps/web/src/router.tsx`:
```typescript
import { createBrowserRouter, Navigate } from 'react-router-dom';
import AppShell from './components/layout/AppShell';
import ProtectedRoute from './components/layout/ProtectedRoute';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import HomePage from './pages/HomePage';

export const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  { path: '/register', element: <RegisterPage /> },
  {
    path: '/',
    element: <ProtectedRoute><AppShell /></ProtectedRoute>,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'recipes', element: <div className="text-muted-foreground">菜谱库（待 P1 实现）</div> },
      { path: 'menus', element: <div className="text-muted-foreground">菜单（待 P2 实现）</div> },
      { path: 'settings/menu-configs', element: <div className="text-muted-foreground">设置（待 P1/P2 实现）</div> },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
]);
```

- [ ] **Step 10: 修改 App.tsx**

```typescript
import { RouterProvider } from 'react-router-dom';
import { router } from './router';
export default function App() { return <RouterProvider router={router} />; }
```

- [ ] **Step 11: 验证**

```bash
# 浏览器访问 http://localhost:5173
# 测试：注册 → 登录 → 首页 → 登出
```

- [ ] **Step 12: 提交**

```bash
git add apps/web/src/
git commit -m "feat(web): add auth flow, login/register pages, app shell"
```

---

## ✅ P0 阶段完成检查

- [ ] `docker compose -f docker-compose.dev.yml up` 一键启动
- [ ] `curl http://localhost:3000/api/health` → `{"status":"ok"}`
- [ ] `http://localhost:3000/api/docs` Swagger 可见
- [ ] `http://localhost:5173` 显示登录页
- [ ] 注册 → 登录 → 首页 → 登出 完整流程
- [ ] `pnpm test:e2e` 6 个测试全绿
