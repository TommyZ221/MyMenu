import { PrismaService } from '../prisma/prisma.service';
import { DishType, Difficulty } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const DEFAULT_INGREDIENTS = [
  { name: '鸡蛋', category: '其他', defaultUnit: '个' },
  { name: '番茄', category: '蔬菜', defaultUnit: '个' },
  { name: '排骨', category: '肉禽', defaultUnit: 'g' },
  { name: '青菜', category: '蔬菜', defaultUnit: 'g' },
  { name: '葱', category: '蔬菜', defaultUnit: '根' },
  { name: '姜', category: '蔬菜', defaultUnit: '片' },
  { name: '蒜', category: '蔬菜', defaultUnit: '瓣' },
  { name: '酱油', category: '调料', defaultUnit: '勺' },
  { name: '醋', category: '调料', defaultUnit: '勺' },
  { name: '糖', category: '调料', defaultUnit: 'g' },
  { name: '食用油', category: '调料', defaultUnit: '勺' },
  { name: '盐', category: '调料', defaultUnit: 'g' },
  { name: '猪肉', category: '肉禽', defaultUnit: 'g' },
  { name: '胡萝卜', category: '蔬菜', defaultUnit: '根' },
  { name: '木耳', category: '蔬菜', defaultUnit: 'g' },
];

const DEFAULT_RECIPES: Array<{
  name: string; dishType: DishType; difficulty: Difficulty; durationMin: number;
  ingredientNames: string[];
  ingredientQuantities: number[];
  ingredientUnits: string[];
  steps: string[];
}> = [
  {
    name: '番茄炒蛋',
    dishType: 'VEG',
    difficulty: 'EASY',
    durationMin: 10,
    ingredientNames: ['番茄', '鸡蛋', '葱', '盐', '食用油'],
    ingredientQuantities: [2, 3, 1, 1, 1],
    ingredientUnits: ['个', '个', '根', 'g', '勺'],
    steps: ['鸡蛋打散，加少许盐', '番茄切块', '热锅凉油，先炒鸡蛋至凝固盛出', '锅中加油炒番茄至出汁', '倒入鸡蛋翻炒均匀，撒葱花出锅'],
  },
  {
    name: '鱼香肉丝',
    dishType: 'SMALL_MEAT',
    difficulty: 'MEDIUM',
    durationMin: 20,
    ingredientNames: ['猪肉', '胡萝卜', '木耳', '酱油', '醋', '糖', '食用油'],
    ingredientQuantities: [200, 1, 50, 2, 1, 1, 2],
    ingredientUnits: ['g', '根', 'g', '勺', '勺', 'g', '勺'],
    steps: ['猪肉切丝，用少许酱油腌制', '胡萝卜、木耳切丝', '调鱼香汁：酱油、醋、糖、水淀粉搅匀', '热锅凉油炒肉丝至变色盛出', '锅中炒胡萝卜丝和木耳丝', '倒入肉丝和鱼香汁翻炒收汁即可'],
  },
  {
    name: '糖醋排骨',
    dishType: 'MEAT',
    difficulty: 'MEDIUM',
    durationMin: 30,
    ingredientNames: ['排骨', '酱油', '醋', '糖', '姜', '食用油'],
    ingredientQuantities: [500, 2, 1, 1, 1, 2],
    ingredientUnits: ['g', '勺', '勺', 'g', '片', '勺'],
    steps: ['排骨焯水去血沫', '姜切片', '锅中加油炒糖色', '放入排骨翻炒上色', '加酱油、醋和没过排骨的热水', '小火焖煮20分钟，大火收汁即可'],
  },
  {
    name: '水煮青菜',
    dishType: 'VEG',
    difficulty: 'EASY',
    durationMin: 10,
    ingredientNames: ['青菜', '蒜', '盐', '食用油'],
    ingredientQuantities: [300, 1, 1, 1],
    ingredientUnits: ['g', '瓣', 'g', '勺'],
    steps: ['青菜洗净备用', '蒜切末', '烧一锅水，水开后放入青菜焯1分钟捞出', '热锅凉油爆香蒜末', '放入青菜快速翻炒，加盐调味即可'],
  },
];

export const DEFAULT_CONFIG_RULES = [
  { type: 'MEAT', mealType: 'LUNCH' },
  { type: 'SMALL_MEAT', mealType: 'LUNCH' },
  { type: 'VEG', mealType: 'LUNCH' },
];

export async function seedDefaults(prisma: PrismaService, userId: string) {
  await prisma.$transaction(async (tx) => {
    const ingredientMap = new Map<string, string>();

    for (const ing of DEFAULT_INGREDIENTS) {
      const existing = await tx.ingredient.findUnique({ where: { name: ing.name } });
      const record = existing ?? await tx.ingredient.create({ data: ing });
      ingredientMap.set(ing.name, record.id);
    }

    for (const recipe of DEFAULT_RECIPES) {
      const existingRecipe = await tx.recipe.findFirst({ where: { userId, name: recipe.name } });
      if (existingRecipe) continue;

      const newRecipe = await tx.recipe.create({
        data: {
          userId,
          name: recipe.name,
          dishType: recipe.dishType,
          difficulty: recipe.difficulty,
          durationMin: recipe.durationMin,
        },
      });

      for (let i = 0; i < recipe.ingredientNames.length; i++) {
        const ingId = ingredientMap.get(recipe.ingredientNames[i]);
        if (!ingId) continue;
        await tx.recipeIngredient.create({
          data: {
            recipeId: newRecipe.id,
            ingredientId: ingId,
            quantity: recipe.ingredientQuantities[i],
            unit: recipe.ingredientUnits[i],
            order: i,
          },
        });
      }

      for (let i = 0; i < recipe.steps.length; i++) {
        await tx.recipeStep.create({
          data: {
            recipeId: newRecipe.id,
            order: i + 1,
            description: recipe.steps[i],
          },
        });
      }
    }

    const existingConfig = await tx.menuConfig.findFirst({ where: { userId, isDefault: true } });
    if (!existingConfig) {
      await tx.menuConfig.create({
        data: {
          userId,
          name: '一餐三道菜',
          rules: DEFAULT_CONFIG_RULES,
          isDefault: true,
        },
      });
    }
  });

  const adminUser = await prisma.user.findUnique({ where: { username: 'admin' } });
  if (!adminUser) {
    const hash = await bcrypt.hash('changeme', 10);
    await prisma.user.create({
      data: { username: 'admin', passwordHash: hash, role: 'ADMIN' },
    });
  }
}
