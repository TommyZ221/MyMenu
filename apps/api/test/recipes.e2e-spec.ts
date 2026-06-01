import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { PrismaClient, DishType, Difficulty } from '@prisma/client';
import { createTestApp, cleanDatabase } from './test-utils';

describe('Recipes (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaClient;
  let token: string;
  let userId: string;
  let ingredientA: { id: string; name: string };
  let ingredientB: { id: string; name: string };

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
    const res = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({ username: 'chef', password: 'password123' })
      .expect(201);
    token = res.body.accessToken;
    userId = res.body.user.id;

    const seedIngredients = [
      { name: '番茄-' + Date.now(), category: '蔬菜', defaultUnit: '个' },
      { name: '鸡蛋-' + Date.now(), category: '其他', defaultUnit: '个' },
    ];
    ingredientA = await prisma.ingredient.create({ data: seedIngredients[0] });
    ingredientB = await prisma.ingredient.create({ data: seedIngredients[1] });
  });

  function authHeader() {
    return { Authorization: `Bearer ${token}` };
  }

  const sampleRecipe = () => ({
    name: '番茄炒蛋',
    dishType: DishType.SMALL_MEAT,
    cuisine: '家常',
    difficulty: Difficulty.EASY,
    durationMin: 15,
    description: '经典家常',
    ingredients: [
      { ingredientId: ingredientA.id, quantity: 2, unit: '个', order: 1 },
      { ingredientId: ingredientB.id, quantity: 3, unit: '个', order: 2 },
    ],
    steps: [
      { order: 1, description: '切番茄' },
      { order: 2, description: '打蛋' },
    ],
  });

  describe('POST /api/recipes', () => {
    it('creates a recipe when authenticated', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/recipes')
        .set(authHeader())
        .send(sampleRecipe())
        .expect(201);
      expect(res.body.name).toBe('番茄炒蛋');
      expect(res.body.ingredients).toHaveLength(2);
      expect(res.body.steps).toHaveLength(2);
    });

    it('rejects unauthenticated request with 401', async () => {
      await request(app.getHttpServer())
        .post('/api/recipes')
        .send(sampleRecipe())
        .expect(401);
    });

    it('rejects invalid dishType with 400', async () => {
      await request(app.getHttpServer())
        .post('/api/recipes')
        .set(authHeader())
        .send({ ...sampleRecipe(), dishType: 'INVALID' })
        .expect(400);
    });

    it('rejects unknown ingredientId with 400', async () => {
      await request(app.getHttpServer())
        .post('/api/recipes')
        .set(authHeader())
        .send({
          ...sampleRecipe(),
          ingredients: [{ ingredientId: 'does-not-exist', quantity: 1, unit: '个' }],
        })
        .expect(400);
    });

    it('rejects empty ingredients with 400', async () => {
      const { ingredients, ...rest } = sampleRecipe();
      await request(app.getHttpServer())
        .post('/api/recipes')
        .set(authHeader())
        .send({ ...rest, ingredients: [] })
        .expect(400);
    });
  });

  describe('GET /api/recipes', () => {
    beforeEach(async () => {
      await request(app.getHttpServer())
        .post('/api/recipes')
        .set(authHeader())
        .send(sampleRecipe())
        .expect(201);
    });

    it('returns paginated list of user recipes', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/recipes')
        .set(authHeader())
        .expect(200);
      expect(res.body.items).toHaveLength(1);
      expect(res.body.total).toBe(1);
      expect(res.body.page).toBe(1);
    });

    it('filters by search keyword', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/recipes?search=番茄')
        .set(authHeader())
        .expect(200);
      expect(res.body.items).toHaveLength(1);
    });

    it('filters by dishType', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/recipes?dishType=VEG')
        .set(authHeader())
        .expect(200);
      expect(res.body.items).toHaveLength(0);
    });

    it('isolates recipes by user (no other users recipes)', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({ username: 'other', password: 'password123' })
        .expect(201);
      const otherToken = res.body.accessToken;
      const other = await request(app.getHttpServer())
        .get('/api/recipes')
        .set({ Authorization: `Bearer ${otherToken}` })
        .expect(200);
      expect(other.body.items).toHaveLength(0);
    });
  });

  describe('GET /api/recipes/:id', () => {
    let recipeId: string;
    beforeEach(async () => {
      const res = await request(app.getHttpServer())
        .post('/api/recipes')
        .set(authHeader())
        .send(sampleRecipe())
        .expect(201);
      recipeId = res.body.id;
    });

    it('returns recipe with ingredients and steps', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/recipes/${recipeId}`)
        .set(authHeader())
        .expect(200);
      expect(res.body.id).toBe(recipeId);
      expect(res.body.ingredients).toHaveLength(2);
      expect(res.body.steps).toHaveLength(2);
    });

    it('returns 404 for non-existent recipe', async () => {
      await request(app.getHttpServer())
        .get('/api/recipes/does-not-exist')
        .set(authHeader())
        .expect(404);
    });

    it("returns 404 for other user's recipe", async () => {
      const res = await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({ username: 'other', password: 'password123' })
        .expect(201);
      await request(app.getHttpServer())
        .get(`/api/recipes/${recipeId}`)
        .set({ Authorization: `Bearer ${res.body.accessToken}` })
        .expect(404);
    });
  });

  describe('PATCH /api/recipes/:id', () => {
    let recipeId: string;
    beforeEach(async () => {
      const res = await request(app.getHttpServer())
        .post('/api/recipes')
        .set(authHeader())
        .send(sampleRecipe())
        .expect(201);
      recipeId = res.body.id;
    });

    it('updates the recipe name', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/api/recipes/${recipeId}`)
        .set(authHeader())
        .send({ name: '新名字' })
        .expect(200);
      expect(res.body.name).toBe('新名字');
    });

    it('returns 404 for non-existent recipe', async () => {
      await request(app.getHttpServer())
        .patch('/api/recipes/does-not-exist')
        .set(authHeader())
        .send({ name: 'x' })
        .expect(404);
    });
  });

  describe('DELETE /api/recipes/:id', () => {
    let recipeId: string;
    beforeEach(async () => {
      const res = await request(app.getHttpServer())
        .post('/api/recipes')
        .set(authHeader())
        .send(sampleRecipe())
        .expect(201);
      recipeId = res.body.id;
    });

    it('deletes the recipe', async () => {
      await request(app.getHttpServer())
        .delete(`/api/recipes/${recipeId}`)
        .set(authHeader())
        .expect(200);
      await request(app.getHttpServer())
        .get(`/api/recipes/${recipeId}`)
        .set(authHeader())
        .expect(404);
    });
  });
});
