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

interface RecipeDef {
  name: string; dishType: DishType; difficulty: Difficulty; durationMin: number;
  isDefault: boolean;
  ingredientNames: string[];
  ingredientQuantities: number[];
  ingredientUnits: string[];
  steps: string[];
}

const OFFICIAL_RECIPES: RecipeDef[] = [
  {
    name: '番茄炒蛋', dishType: 'VEG', difficulty: 'EASY', durationMin: 10, isDefault: true,
    ingredientNames: ['番茄', '鸡蛋', '葱', '盐', '食用油'],
    ingredientQuantities: [2, 3, 1, 1, 1],
    ingredientUnits: ['个', '个', '根', 'g', '勺'],
    steps: ['鸡蛋打散，加少许盐', '番茄切块', '热锅凉油，先炒鸡蛋至凝固盛出', '锅中加油炒番茄至出汁', '倒入鸡蛋翻炒均匀，撒葱花出锅'],
  },
  {
    name: '鱼香肉丝', dishType: 'SMALL_MEAT', difficulty: 'MEDIUM', durationMin: 20, isDefault: true,
    ingredientNames: ['猪肉', '胡萝卜', '木耳', '酱油', '醋', '糖', '食用油'],
    ingredientQuantities: [200, 1, 50, 2, 1, 1, 2],
    ingredientUnits: ['g', '根', 'g', '勺', '勺', 'g', '勺'],
    steps: ['猪肉切丝，用少许酱油腌制', '胡萝卜、木耳切丝', '调鱼香汁：酱油、醋、糖、水淀粉搅匀', '热锅凉油炒肉丝至变色盛出', '锅中炒胡萝卜丝和木耳丝', '倒入肉丝和鱼香汁翻炒收汁即可'],
  },
  {
    name: '糖醋排骨', dishType: 'MEAT', difficulty: 'MEDIUM', durationMin: 30, isDefault: true,
    ingredientNames: ['排骨', '酱油', '醋', '糖', '姜', '食用油'],
    ingredientQuantities: [500, 2, 1, 1, 1, 2],
    ingredientUnits: ['g', '勺', '勺', 'g', '片', '勺'],
    steps: ['排骨焯水去血沫', '姜切片', '锅中加油炒糖色', '放入排骨翻炒上色', '加酱油、醋和没过排骨的热水', '小火焖煮20分钟，大火收汁即可'],
  },
  {
    name: '水煮青菜', dishType: 'VEG', difficulty: 'EASY', durationMin: 10, isDefault: true,
    ingredientNames: ['青菜', '蒜', '盐', '食用油'],
    ingredientQuantities: [300, 1, 1, 1],
    ingredientUnits: ['g', '瓣', 'g', '勺'],
    steps: ['青菜洗净备用', '蒜切末', '烧一锅水，水开后放入青菜焯1分钟捞出', '热锅凉油爆香蒜末', '放入青菜快速翻炒，加盐调味即可'],
  },
  {
    name: '红烧肉', dishType: 'MEAT', difficulty: 'MEDIUM', durationMin: 60, isDefault: false,
    ingredientNames: ['猪肉', '酱油', '糖', '姜', '葱', '食用油'],
    ingredientQuantities: [500, 3, 2, 2, 1, 2],
    ingredientUnits: ['g', '勺', 'g', '片', '根', '勺'],
    steps: ['猪肉切块焯水', '锅中加油炒糖色', '放入肉块翻炒上色', '加酱油、姜片和没过肉的热水', '小火炖40分钟', '大火收汁，撒葱花即可'],
  },
  {
    name: '凉拌黄瓜', dishType: 'COLD', difficulty: 'EASY', durationMin: 10, isDefault: false,
    ingredientNames: ['蒜', '醋', '酱油', '糖', '食用油'],
    ingredientQuantities: [2, 2, 1, 1, 1],
    ingredientUnits: ['瓣', '勺', '勺', 'g', '勺'],
    steps: ['蒜切末', '调汁：醋、酱油、糖、蒜末拌匀', '黄瓜拍碎切段', '淋上料汁拌匀即可'],
  },
  {
    name: '西红柿蛋汤', dishType: 'SOUP', difficulty: 'EASY', durationMin: 15, isDefault: false,
    ingredientNames: ['番茄', '鸡蛋', '葱', '盐', '食用油'],
    ingredientQuantities: [2, 2, 1, 1, 1],
    ingredientUnits: ['个', '个', '根', 'g', '勺'],
    steps: ['番茄切块', '鸡蛋打散', '锅中加油炒番茄至出汁', '加适量水烧开', '淋入蛋液搅拌', '加盐调味，撒葱花出锅'],
  },
  {
    name: '葱爆肉片', dishType: 'SMALL_MEAT', difficulty: 'MEDIUM', durationMin: 15, isDefault: false,
    ingredientNames: ['猪肉', '葱', '酱油', '食用油'],
    ingredientQuantities: [250, 3, 2, 2],
    ingredientUnits: ['g', '根', '勺', '勺'],
    steps: ['猪肉切薄片', '葱切段', '热锅凉油大火爆炒肉片至变色', '加入葱段翻炒', '加酱油调味快速出锅'],
  },
];

export const DEFAULT_CONFIG_RULES = [
  { type: 'MEAT', mealType: 'LUNCH' },
  { type: 'SMALL_MEAT', mealType: 'LUNCH' },
  { type: 'VEG', mealType: 'LUNCH' },
];

async function ensureIngredients(prisma: PrismaService | any) {
  const map = new Map<string, string>();
  for (const ing of DEFAULT_INGREDIENTS) {
    const existing = await prisma.ingredient.findUnique({ where: { name: ing.name } });
    const record = existing ?? await prisma.ingredient.create({ data: ing });
    map.set(ing.name, record.id);
  }
  return map;
}

export async function seedOfficialRecipes(prisma: PrismaService) {
  const admin = await prisma.user.findUnique({ where: { username: 'admin' } });
  if (!admin) return;

  const ingredientMap = await ensureIngredients(prisma);

  for (const recipe of OFFICIAL_RECIPES) {
    const existing = await prisma.recipe.findFirst({
      where: { userId: admin.id, name: recipe.name, source: 'SYSTEM' },
    });
    if (existing) continue;

    const newRecipe = await prisma.recipe.create({
      data: {
        userId: admin.id,
        name: recipe.name,
        dishType: recipe.dishType,
        difficulty: recipe.difficulty,
        durationMin: recipe.durationMin,
        source: 'SYSTEM',
        isDefault: recipe.isDefault,
      },
    });

    for (let i = 0; i < recipe.ingredientNames.length; i++) {
      const ingId = ingredientMap.get(recipe.ingredientNames[i]);
      if (!ingId) continue;
      await prisma.recipeIngredient.create({
        data: { recipeId: newRecipe.id, ingredientId: ingId, quantity: recipe.ingredientQuantities[i], unit: recipe.ingredientUnits[i], order: i },
      });
    }
    for (let i = 0; i < recipe.steps.length; i++) {
      await prisma.recipeStep.create({
        data: { recipeId: newRecipe.id, order: i + 1, description: recipe.steps[i] },
      });
    }
  }
}

export async function seedDefaults(prisma: PrismaService, userId: string) {
  await prisma.$transaction(async (tx) => {
    await ensureIngredients(tx);

    const admin = await tx.user.findUnique({ where: { username: 'admin' } });
    if (admin) {
      const defaultRecipes = await tx.recipe.findMany({
        where: { userId: admin.id, source: 'SYSTEM', isDefault: true },
        include: { ingredients: true, steps: { orderBy: { order: 'asc' } } },
      });

      for (const src of defaultRecipes) {
        const existing = await tx.recipe.findFirst({ where: { userId, name: src.name } });
        if (existing) continue;

        const newRecipe = await tx.recipe.create({
          data: {
            userId,
            name: src.name,
            dishType: src.dishType,
            difficulty: src.difficulty,
            durationMin: src.durationMin,
            description: src.description,
            source: 'USER',
            originalRecipeId: src.id,
          },
        });

        for (const ri of src.ingredients) {
          await tx.recipeIngredient.create({
            data: { recipeId: newRecipe.id, ingredientId: ri.ingredientId, quantity: ri.quantity, unit: ri.unit, note: ri.note, order: ri.order },
          });
        }
        for (const rs of src.steps) {
          await tx.recipeStep.create({
            data: { recipeId: newRecipe.id, order: rs.order, description: rs.description },
          });
        }
      }
    }

    const existingConfig = await tx.menuConfig.findFirst({ where: { userId, isDefault: true } });
    if (!existingConfig) {
      await tx.menuConfig.create({
        data: { userId, name: '一餐三道菜', rules: DEFAULT_CONFIG_RULES, isDefault: true },
      });
    }
  });
}

export async function ensureAdminUser(prisma: PrismaService) {
  const admin = await prisma.user.findUnique({ where: { username: 'admin' } });
  if (admin) {
    await seedOfficialRecipes(prisma);
    return admin;
  }
  const hash = await bcrypt.hash('changeme', 10);
  const user = await prisma.user.create({
    data: { username: 'admin', passwordHash: hash, role: 'ADMIN' },
  });
  await seedOfficialRecipes(prisma);
  return user;
}
