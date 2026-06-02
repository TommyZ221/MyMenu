import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { PrismaClient, DishType, Difficulty } from '@prisma/client';
import { createTestApp, cleanDatabase } from './test-utils';

describe('Menus (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaClient;
  let token: string;
  let configId: string;
  let recipeMeat: { id: string };
  let recipeVeg: { id: string };
  let ingMeat: { id: string };
  let ingVeg: { id: string };

  beforeAll(async () => {
    prisma = new PrismaClient();
    app = await createTestApp();
  });

  afterAll(async () => {
    await cleanDatabase(prisma);
    await prisma.$disconnect();
    await app.close();
  });

  beforeEach(async () => {
    await cleanDatabase(prisma);
    const reg = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({ username: 'menuuser', password: 'password123' })
      .expect(201);
    token = reg.body.accessToken;

    ingMeat = await prisma.ingredient.create({ data: { name: '肉-' + Date.now(), category: '肉禽', defaultUnit: 'g' } });
    ingVeg = await prisma.ingredient.create({ data: { name: '菜-' + Date.now(), category: '蔬菜', defaultUnit: '个' } });

    const meatRes = await request(app.getHttpServer())
      .post('/api/recipes')
      .set({ Authorization: `Bearer ${token}` })
      .send({
        name: '红烧肉',
        dishType: DishType.MEAT,
        difficulty: Difficulty.EASY,
        durationMin: 30,
        ingredients: [{ ingredientId: ingMeat.id, quantity: 200, unit: 'g' }],
        steps: [{ order: 1, description: '切肉' }],
      })
      .expect(201);
    recipeMeat = { id: meatRes.body.id };

    const vegRes = await request(app.getHttpServer())
      .post('/api/recipes')
      .set({ Authorization: `Bearer ${token}` })
      .send({
        name: '炒青菜',
        dishType: DishType.VEG,
        difficulty: Difficulty.EASY,
        durationMin: 10,
        ingredients: [{ ingredientId: ingVeg.id, quantity: 2, unit: '个' }],
        steps: [{ order: 1, description: '炒菜' }],
      })
      .expect(201);
    recipeVeg = { id: vegRes.body.id };

    const cfgRes = await request(app.getHttpServer())
      .post('/api/menu-configs')
      .set({ Authorization: `Bearer ${token}` })
      .send({
        name: '2 菜 1 荤 1 素',
        rules: [{ type: DishType.MEAT }, { type: DishType.VEG }],
      })
      .expect(201);
    configId = cfgRes.body.id;
  });

  function authHeader() {
    return { Authorization: `Bearer ${token}` };
  }

  describe('POST /api/menus/generate', () => {
    it('generates a menu matching the config', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/menus/generate')
        .set(authHeader())
        .send({ configId, startDate: '2026-06-01' })
        .expect(201);
      expect(res.body.menu.items).toHaveLength(2);
      expect(res.body.menu.items[0].dishType).toBe(DishType.MEAT);
      expect(res.body.menu.items[1].dishType).toBe(DishType.VEG);
      // 新模型：1 menuConfig = 1 天, startDate === endDate
      expect(res.body.menu.startDate).toBe('2026-06-01');
      expect(res.body.menu.endDate).toBe('2026-06-01');
    });

    it('returns 404 for unknown config', async () => {
      await request(app.getHttpServer())
        .post('/api/menus/generate')
        .set(authHeader())
        .send({ configId: 'does-not-exist', startDate: '2026-06-01' })
        .expect(404);
    });

    it('returns 400 when no recipes exist', async () => {
      await cleanDatabase(prisma);
      const reg = await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({ username: 'nor', password: 'password123' })
        .expect(201);
      const t = reg.body.accessToken;
      const cfg = await request(app.getHttpServer())
        .post('/api/menu-configs')
        .set({ Authorization: `Bearer ${t}` })
        .send({ name: '空', rules: [{ type: DishType.MEAT }] })
        .expect(201);
      await request(app.getHttpServer())
        .post('/api/menus/generate')
        .set({ Authorization: `Bearer ${t}` })
        .send({ configId: cfg.body.id, startDate: '2026-06-01' })
        .expect(400);
    });
  });

  describe('GET /api/menus', () => {
    it('returns empty list when no menus exist', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/menus')
        .set(authHeader())
        .expect(200);
      expect(Array.isArray(res.body)).toBe(true);
    });

    it('lists generated menus', async () => {
      await request(app.getHttpServer())
        .post('/api/menus/generate')
        .set(authHeader())
        .send({ configId, startDate: '2026-06-01' })
        .expect(201);
      const res = await request(app.getHttpServer())
        .get('/api/menus')
        .set(authHeader())
        .expect(200);
      expect(res.body).toHaveLength(1);
    });
  });

  describe('GET /api/menus/:id', () => {
    let menuId: string;
    beforeEach(async () => {
      const res = await request(app.getHttpServer())
        .post('/api/menus/generate')
        .set(authHeader())
        .send({ configId, startDate: '2026-06-01' })
        .expect(201);
      menuId = res.body.menu.id;
    });

    it('returns menu with items and recipe details', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/menus/${menuId}`)
        .set(authHeader())
        .expect(200);
      expect(res.body.items).toHaveLength(2);
      expect(res.body.items[0].recipe).toBeDefined();
      expect(res.body.items[0].recipe.ingredients).toBeDefined();
    });

    it('returns 404 for unknown menu', async () => {
      await request(app.getHttpServer())
        .get('/api/menus/does-not-exist')
        .set(authHeader())
        .expect(404);
    });
  });

  describe('GET /api/menus/:id/shopping-list', () => {
    it('aggregates ingredients from all recipes in menu', async () => {
      const gen = await request(app.getHttpServer())
        .post('/api/menus/generate')
        .set(authHeader())
        .send({ configId, startDate: '2026-06-01' })
        .expect(201);
      const res = await request(app.getHttpServer())
        .get(`/api/menus/${gen.body.menu.id}/shopping-list`)
        .set(authHeader())
        .expect(200);
      expect(res.body.items.length).toBe(2);
      expect(res.body.items.find((i: { name: string }) => i.name.startsWith('肉-'))).toBeDefined();
      expect(res.body.items.find((i: { name: string }) => i.name.startsWith('菜-'))).toBeDefined();
      expect(res.body.recipeCount).toBe(2);
    });
  });

  describe('DELETE /api/menus/:id', () => {
    it('deletes the menu and returns 204', async () => {
      const gen = await request(app.getHttpServer())
        .post('/api/menus/generate')
        .set(authHeader())
        .send({ configId, startDate: '2026-06-01' })
        .expect(201);
      await request(app.getHttpServer())
        .delete(`/api/menus/${gen.body.menu.id}`)
        .set(authHeader())
        .expect(204);
      await request(app.getHttpServer())
        .get(`/api/menus/${gen.body.menu.id}`)
        .set(authHeader())
        .expect(404);
    });
  });
});
