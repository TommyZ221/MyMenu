import { PrismaClient, DishType, Difficulty } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const INGREDIENTS = [
  { name: '猪里脊', category: '肉禽', defaultUnit: 'g' },
  { name: '五花肉', category: '肉禽', defaultUnit: 'g' },
  { name: '鸡腿肉', category: '肉禽', defaultUnit: 'g' },
  { name: '鸡蛋', category: '其他', defaultUnit: '个' },
  { name: '豆腐', category: '豆制品', defaultUnit: '块' },
  { name: '西红柿', category: '蔬菜', defaultUnit: '个' },
  { name: '土豆', category: '蔬菜', defaultUnit: '个' },
  { name: '青椒', category: '蔬菜', defaultUnit: '个' },
  { name: '胡萝卜', category: '蔬菜', defaultUnit: '根' },
  { name: '大葱', category: '调料', defaultUnit: '根' },
  { name: '生姜', category: '调料', defaultUnit: '块' },
  { name: '大蒜', category: '调料', defaultUnit: '头' },
  { name: '生抽', category: '调料', defaultUnit: 'ml' },
  { name: '老抽', category: '调料', defaultUnit: 'ml' },
  { name: '料酒', category: '调料', defaultUnit: 'ml' },
  { name: '盐', category: '调料', defaultUnit: 'g' },
  { name: '糖', category: '调料', defaultUnit: 'g' },
];

async function main() {
  console.log('Start seeding...');

  for (const ing of INGREDIENTS) {
    await prisma.ingredient.upsert({
      where: { name: ing.name },
      update: {},
      create: ing,
    });
  }
  console.log(`Seeded ${INGREDIENTS.length} ingredients`);

  const passwordHash = await bcrypt.hash('changeme123', 10);
  const user = await prisma.user.upsert({
    where: { username: 'demo' },
    update: {},
    create: { username: 'demo', passwordHash },
  });
  console.log(`Seeded demo user: ${user.username} (password: changeme123)`);

  const ingMap = new Map(
    (await prisma.ingredient.findMany()).map(i => [i.name, i]),
  );

  await prisma.recipe.upsert({
    where: { id: 'seed-tomato-egg' },
    update: {},
    create: {
      id: 'seed-tomato-egg',
      userId: user.id,
      name: '西红柿炒蛋',
      dishType: DishType.SMALL_MEAT,
      cuisine: '家常',
      difficulty: Difficulty.EASY,
      durationMin: 15,
      description: '经典家常菜，酸甜可口',
      ingredients: {
        create: [
          { ingredientId: ingMap.get('鸡蛋')!.id, quantity: 3, unit: '个', order: 1 },
          { ingredientId: ingMap.get('西红柿')!.id, quantity: 2, unit: '个', order: 2 },
          { ingredientId: ingMap.get('大葱')!.id, quantity: 1, unit: '根', order: 3 },
          { ingredientId: ingMap.get('盐')!.id, quantity: 3, unit: 'g', order: 4 },
          { ingredientId: ingMap.get('糖')!.id, quantity: 5, unit: 'g', order: 5 },
        ],
      },
      steps: {
        create: [
          { order: 1, description: '鸡蛋打散，西红柿切块' },
          { order: 2, description: '热油下蛋液炒至凝固盛出' },
          { order: 3, description: '下西红柿炒出汁，加糖' },
          { order: 4, description: '倒入鸡蛋翻炒，加盐调味' },
        ],
      },
    },
  });
  console.log('Seeded 1 demo recipe');

  console.log('Seeding complete.');
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(async () => { await prisma.$disconnect(); });
