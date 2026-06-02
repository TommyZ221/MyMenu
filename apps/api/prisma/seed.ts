import { PrismaClient, DishType, Difficulty } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const INGREDIENTS = [
  { name: '猪里脊', category: '肉禽', defaultUnit: 'g' },
  { name: '五花肉', category: '肉禽', defaultUnit: 'g' },
  { name: '排骨', category: '肉禽', defaultUnit: 'g' },
  { name: '鸡腿肉', category: '肉禽', defaultUnit: 'g' },
  { name: '鸡胸肉', category: '肉禽', defaultUnit: 'g' },
  { name: '牛肉', category: '肉禽', defaultUnit: 'g' },
  { name: '虾仁', category: '水产', defaultUnit: 'g' },
  { name: '草鱼', category: '水产', defaultUnit: '条' },
  { name: '带鱼', category: '水产', defaultUnit: '条' },
  { name: '豆腐', category: '豆制品', defaultUnit: '块' },
  { name: '豆腐皮', category: '豆制品', defaultUnit: '张' },
  { name: '西红柿', category: '蔬菜', defaultUnit: '个' },
  { name: '土豆', category: '蔬菜', defaultUnit: '个' },
  { name: '青椒', category: '蔬菜', defaultUnit: '个' },
  { name: '红椒', category: '蔬菜', defaultUnit: '个' },
  { name: '胡萝卜', category: '蔬菜', defaultUnit: '根' },
  { name: '黄瓜', category: '蔬菜', defaultUnit: '根' },
  { name: '白菜', category: '蔬菜', defaultUnit: '颗' },
  { name: '生菜', category: '蔬菜', defaultUnit: '颗' },
  { name: '菠菜', category: '蔬菜', defaultUnit: '把' },
  { name: '芹菜', category: '蔬菜', defaultUnit: '把' },
  { name: '茄子', category: '蔬菜', defaultUnit: '根' },
  { name: '豆角', category: '蔬菜', defaultUnit: '把' },
  { name: '冬瓜', category: '蔬菜', defaultUnit: '块' },
  { name: '鸡蛋', category: '其他', defaultUnit: '个' },
  { name: '大葱', category: '调料', defaultUnit: '根' },
  { name: '生姜', category: '调料', defaultUnit: '块' },
  { name: '大蒜', category: '调料', defaultUnit: '头' },
  { name: '生抽', category: '调料', defaultUnit: 'ml' },
  { name: '老抽', category: '调料', defaultUnit: 'ml' },
  { name: '料酒', category: '调料', defaultUnit: 'ml' },
  { name: '盐', category: '调料', defaultUnit: 'g' },
  { name: '糖', category: '调料', defaultUnit: 'g' },
  { name: '醋', category: '调料', defaultUnit: 'ml' },
  { name: '蚝油', category: '调料', defaultUnit: 'ml' },
  { name: '花椒', category: '调料', defaultUnit: 'g' },
  { name: '干辣椒', category: '调料', defaultUnit: '个' },
  { name: '花生', category: '其他', defaultUnit: 'g' },
];

const PANTRY_DEFAULT = ['盐', '糖', '料酒', '生抽', '老抽'];

interface RecipeSpec {
  id: string;
  name: string;
  dishType: DishType;
  cuisine: string;
  difficulty: Difficulty;
  durationMin: number;
  description: string;
  ingredients: { name: string; quantity: number; unit: string }[];
  steps: string[];
}

const RECIPES: RecipeSpec[] = [
  {
    id: 'seed-tomato-egg',
    name: '西红柿炒蛋',
    dishType: DishType.SMALL_MEAT,
    cuisine: '家常',
    difficulty: Difficulty.EASY,
    durationMin: 15,
    description: '经典家常菜，酸甜可口',
    ingredients: [
      { name: '鸡蛋', quantity: 3, unit: '个' },
      { name: '西红柿', quantity: 2, unit: '个' },
      { name: '大葱', quantity: 1, unit: '根' },
      { name: '盐', quantity: 3, unit: 'g' },
      { name: '糖', quantity: 5, unit: 'g' },
    ],
    steps: ['鸡蛋打散，西红柿切块', '热油下蛋液炒至凝固盛出', '下西红柿炒出汁，加糖', '倒入鸡蛋翻炒，加盐调味'],
  },
  {
    id: 'seed-braised-pork',
    name: '红烧肉',
    dishType: DishType.MEAT,
    cuisine: '家常',
    difficulty: Difficulty.MEDIUM,
    durationMin: 60,
    description: '肥而不腻，入口即化',
    ingredients: [
      { name: '五花肉', quantity: 500, unit: 'g' },
      { name: '生姜', quantity: 3, unit: '块' },
      { name: '大葱', quantity: 1, unit: '根' },
      { name: '生抽', quantity: 30, unit: 'ml' },
      { name: '老抽', quantity: 15, unit: 'ml' },
      { name: '糖', quantity: 30, unit: 'g' },
      { name: '料酒', quantity: 20, unit: 'ml' },
    ],
    steps: ['五花肉切块，冷水下锅焯水', '锅中放少许油，加糖炒糖色', '下肉块翻炒上色', '加生抽、老抽、料酒', '加热水没过肉，大火烧开转小火炖 50 分钟', '大火收汁'],
  },
  {
    id: 'seed-stir-fry-shredded-pork',
    name: '青椒肉丝',
    dishType: DishType.MEAT,
    cuisine: '川菜',
    difficulty: Difficulty.EASY,
    durationMin: 20,
    description: '简单快手下饭菜',
    ingredients: [
      { name: '猪里脊', quantity: 200, unit: 'g' },
      { name: '青椒', quantity: 2, unit: '个' },
      { name: '生姜', quantity: 2, unit: '块' },
      { name: '大蒜', quantity: 2, unit: '头' },
      { name: '生抽', quantity: 15, unit: 'ml' },
      { name: '料酒', quantity: 10, unit: 'ml' },
      { name: '盐', quantity: 2, unit: 'g' },
    ],
    steps: ['里脊切丝，加生抽、料酒腌制 10 分钟', '青椒切丝，姜蒜切末', '热油下肉丝滑散盛出', '下姜蒜末爆香，加青椒丝翻炒', '倒入肉丝，加盐调味'],
  },
  {
    id: 'seed-tomato-tofu-soup',
    name: '西红柿豆腐汤',
    dishType: DishType.SOUP,
    cuisine: '家常',
    difficulty: Difficulty.EASY,
    durationMin: 15,
    description: '清淡开胃汤',
    ingredients: [
      { name: '西红柿', quantity: 1, unit: '个' },
      { name: '豆腐', quantity: 1, unit: '块' },
      { name: '大葱', quantity: 1, unit: '根' },
      { name: '盐', quantity: 3, unit: 'g' },
      { name: '生抽', quantity: 5, unit: 'ml' },
    ],
    steps: ['西红柿切块，豆腐切小块', '热油下西红柿炒出汁', '加水烧开，下豆腐煮 5 分钟', '加盐、生抽调味，撒葱花'],
  },
  {
    id: 'seed-cold-cucumber',
    name: '拍黄瓜',
    dishType: DishType.COLD,
    cuisine: '家常',
    difficulty: Difficulty.EASY,
    durationMin: 10,
    description: '夏日清爽凉菜',
    ingredients: [
      { name: '黄瓜', quantity: 2, unit: '根' },
      { name: '大蒜', quantity: 3, unit: '头' },
      { name: '醋', quantity: 15, unit: 'ml' },
      { name: '生抽', quantity: 10, unit: 'ml' },
      { name: '糖', quantity: 5, unit: 'g' },
      { name: '盐', quantity: 2, unit: 'g' },
    ],
    steps: ['黄瓜洗净，用刀背拍碎切段', '蒜切末', '调汁：醋、生抽、糖、盐、蒜末', '浇在黄瓜上拌匀，腌制 5 分钟'],
  },
  {
    id: 'seed-stir-fry-potato',
    name: '醋溜土豆丝',
    dishType: DishType.VEG,
    cuisine: '家常',
    difficulty: Difficulty.EASY,
    durationMin: 15,
    description: '酸脆爽口',
    ingredients: [
      { name: '土豆', quantity: 2, unit: '个' },
      { name: '干辣椒', quantity: 3, unit: '个' },
      { name: '大蒜', quantity: 2, unit: '头' },
      { name: '醋', quantity: 15, unit: 'ml' },
      { name: '盐', quantity: 3, unit: 'g' },
    ],
    steps: ['土豆切细丝，泡水去淀粉', '干辣椒切段，蒜切片', '热油下干辣椒、蒜片爆香', '下土豆丝翻炒', '加醋、盐快速翻炒出锅'],
  },
  {
    id: 'seed-kung-pao-chicken',
    name: '宫保鸡丁',
    dishType: DishType.MEAT,
    cuisine: '川菜',
    difficulty: Difficulty.MEDIUM,
    durationMin: 25,
    description: '经典川菜，酸甜微辣',
    ingredients: [
      { name: '鸡胸肉', quantity: 300, unit: 'g' },
      { name: '花生', quantity: 50, unit: 'g' },
      { name: '黄瓜', quantity: 1, unit: '根' },
      { name: '干辣椒', quantity: 5, unit: '个' },
      { name: '花椒', quantity: 10, unit: 'g' },
      { name: '大蒜', quantity: 3, unit: '头' },
      { name: '生抽', quantity: 20, unit: 'ml' },
      { name: '醋', quantity: 15, unit: 'ml' },
      { name: '糖', quantity: 15, unit: 'g' },
      { name: '料酒', quantity: 10, unit: 'ml' },
    ],
    steps: ['鸡胸肉切丁，加料酒、生抽腌制', '调汁：生抽、醋、糖、料酒', '热油下花椒、干辣椒爆香', '下鸡丁翻炒至变色', '加黄瓜丁、蒜末', '倒入调味汁，收汁后加花生'],
  },
  {
    id: 'seed-spinach-tofu',
    name: '菠菜拌豆腐',
    dishType: DishType.COLD,
    cuisine: '家常',
    difficulty: Difficulty.EASY,
    durationMin: 10,
    description: '清爽凉拌',
    ingredients: [
      { name: '菠菜', quantity: 1, unit: '把' },
      { name: '豆腐', quantity: 1, unit: '块' },
      { name: '生抽', quantity: 10, unit: 'ml' },
      { name: '盐', quantity: 2, unit: 'g' },
      { name: '大蒜', quantity: 2, unit: '头' },
    ],
    steps: ['菠菜焯水切段，豆腐切块焯水', '蒜切末', '菠菜、豆腐摆盘', '浇上生抽、盐、蒜末拌匀'],
  },
  {
    id: 'seed-shrimp-tofu',
    name: '虾仁豆腐',
    dishType: DishType.SMALL_MEAT,
    cuisine: '家常',
    difficulty: Difficulty.EASY,
    durationMin: 20,
    description: '鲜嫩爽滑',
    ingredients: [
      { name: '虾仁', quantity: 200, unit: 'g' },
      { name: '豆腐', quantity: 1, unit: '块' },
      { name: '大葱', quantity: 1, unit: '根' },
      { name: '生姜', quantity: 2, unit: '块' },
      { name: '生抽', quantity: 10, unit: 'ml' },
      { name: '盐', quantity: 3, unit: 'g' },
      { name: '料酒', quantity: 10, unit: 'ml' },
    ],
    steps: ['虾仁去虾线，加料酒腌制', '豆腐切块焯水', '热油下葱姜爆香', '下虾仁翻炒至变色', '加豆腐、清水煮 5 分钟', '加盐、生抽调味'],
  },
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

  for (const r of RECIPES) {
    await prisma.recipe.upsert({
      where: { id: r.id },
      update: {},
      create: {
        id: r.id,
        userId: user.id,
        name: r.name,
        dishType: r.dishType,
        cuisine: r.cuisine,
        difficulty: r.difficulty,
        durationMin: r.durationMin,
        description: r.description,
        ingredients: {
          create: r.ingredients.map((ing, idx) => ({
            ingredientId: ingMap.get(ing.name)!.id,
            quantity: ing.quantity,
            unit: ing.unit,
            order: idx + 1,
          })),
        },
        steps: {
          create: r.steps.map((desc, idx) => ({ order: idx + 1, description: desc })),
        },
      },
    });
  }
  console.log(`Seeded ${RECIPES.length} recipes`);

  await prisma.menuConfig.upsert({
    where: { id: 'seed-config-meal' },
    update: {
      name: '中饭 2 菜 + 晚饭 2 菜',
      rules: [
        { type: 'MEAT', mealType: 'LUNCH' },
        { type: 'VEG', mealType: 'LUNCH' },
        { type: 'SMALL_MEAT', mealType: 'DINNER' },
        { type: 'SOUP', mealType: 'DINNER' },
      ],
      isDefault: true,
    },
    create: {
      id: 'seed-config-meal',
      userId: user.id,
      name: '中饭 2 菜 + 晚饭 2 菜',
      isDefault: true,
      rules: [
        { type: 'MEAT', mealType: 'LUNCH' },
        { type: 'VEG', mealType: 'LUNCH' },
        { type: 'SMALL_MEAT', mealType: 'DINNER' },
        { type: 'SOUP', mealType: 'DINNER' },
      ],
    },
  });
  console.log('Seeded 1 default menu config (meal-type)');

  for (const name of PANTRY_DEFAULT) {
    const ing = ingMap.get(name);
    if (!ing) continue;
    await prisma.pantryItem.upsert({
      where: { userId_ingredientId: { userId: user.id, ingredientId: ing.id } },
      update: {},
      create: { userId: user.id, ingredientId: ing.id },
    });
  }
  console.log(`Seeded ${PANTRY_DEFAULT.length} pantry items for demo user`);

  console.log('Seeding complete.');
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(async () => { await prisma.$disconnect(); });
