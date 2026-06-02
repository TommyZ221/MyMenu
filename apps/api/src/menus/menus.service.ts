import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { Prisma, DishType, MenuStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { GenerateMenuDto } from './dto/generate-menu.dto';
import { UpdateMenuDto } from './dto/update-menu.dto';
import { generateMenu, GeneratorRecipe } from './menu-generator';
import { buildShoppingList, ShoppingRecipe } from './shopping-list-builder';

@Injectable()
export class MenusService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(userId: string) {
    return this.prisma.menu.findMany({
      where: { userId },
      orderBy: { startDate: 'desc' },
      include: { _count: { select: { items: true } } },
    });
  }

  async findOne(userId: string, id: string) {
    const menu = await this.prisma.menu.findFirst({
      where: { id, userId },
      include: {
        config: true,
        items: {
          include: {
            recipe: {
              include: {
                ingredients: { include: { ingredient: true }, orderBy: { order: 'asc' } },
                steps: { orderBy: { order: 'asc' } },
              },
            },
          },
          orderBy: [{ date: 'asc' }, { position: 'asc' }],
        },
      },
    });
    if (!menu) throw new NotFoundException(`Menu ${id} not found`);
    return menu;
  }

  async generate(userId: string, dto: GenerateMenuDto) {
    const config = await this.prisma.menuConfig.findFirst({ where: { id: dto.configId, userId } });
    if (!config) throw new NotFoundException(`Menu config ${dto.configId} not found`);

    const recipes = await this.prisma.recipe.findMany({
      where: { userId },
      include: { ingredients: { include: { ingredient: true } } },
    });
    if (recipes.length === 0) {
      throw new BadRequestException('No recipes found. Please create some recipes first.');
    }

    const startDate = new Date(dto.startDate);
    startDate.setUTCHours(0, 0, 0, 0);

    const rules = config.rules as { type: string; difficultyMax?: string; durationMax?: number }[];
    if (!Array.isArray(rules) || rules.length === 0) {
      throw new BadRequestException('Menu config has no rules');
    }

    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const recentMenuItems = await this.prisma.menuItem.findMany({
      where: {
        menu: { userId, status: MenuStatus.ACTIVE },
        date: { gte: sevenDaysAgo },
      },
      include: { recipe: true },
    });
    const lastUsedMap = new Map<string, number>();
    for (const item of recentMenuItems) {
      const daysAgo = Math.floor((Date.now() - item.date.getTime()) / (1000 * 60 * 60 * 24));
      const existing = lastUsedMap.get(item.recipeId);
      if (existing === undefined || daysAgo < existing) {
        lastUsedMap.set(item.recipeId, daysAgo);
      }
    }

    const generatorRecipes: GeneratorRecipe[] = recipes.map(r => ({
      id: r.id,
      name: r.name,
      dishType: r.dishType,
      difficulty: r.difficulty,
      durationMin: r.durationMin,
      lastUsedDaysAgo: lastUsedMap.has(r.id) ? lastUsedMap.get(r.id)! : null,
    }));

    const startDateStr = dto.startDate;
    const { days, warnings } = generateMenu({
      recipes: generatorRecipes,
      rules: rules as any,
      startDate: startDateStr,
    });

    const endDate = new Date(startDate);

    const name = dto.name || `菜单 ${dto.startDate}`;

    const menu = await this.prisma.menu.create({
      data: {
        userId,
        name,
        startDate,
        endDate,
        configId: config.id,
        status: MenuStatus.ACTIVE,
        items: {
          create: days.flatMap((day) =>
            day.items.map((item, idx) => ({
              date: new Date(startDate.getTime()),
              dishType: item.dishType,
              position: idx,
              recipeId: item.recipeId,
            })),
          ),
        },
      },
      include: { items: true },
    });

    return { menu, warnings };
  }

  async getShoppingList(userId: string, menuId: string) {
    const menu = await this.findOne(userId, menuId);
    const pantry = await this.prisma.pantryItem.findMany({ where: { userId }, select: { ingredientId: true } });
    const pantrySet = new Set(pantry.map(p => p.ingredientId));

    const seen = new Set<string>();
    const recipes: ShoppingRecipe[] = [];
    for (const item of menu.items) {
      if (seen.has(item.recipeId)) continue;
      seen.add(item.recipeId);
      recipes.push({
        id: item.recipe.id,
        name: item.recipe.name,
        ingredients: item.recipe.ingredients.map(i => ({
          ingredientId: i.ingredientId,
          ingredientName: i.ingredient.name,
          category: i.ingredient.category,
          quantity: Number(i.quantity),
          unit: i.unit,
        })),
      });
    }

    const shopping = buildShoppingList(recipes, pantrySet);
    return {
      menuId: menu.id,
      dateRange: menu.startDate.toISOString().slice(0, 10),
      items: shopping.items,
      summary: {
        totalItems: shopping.totalItems,
        filteredPantryItems: shopping.filteredPantryCount,
        recipeCount: shopping.recipeCount,
      },
    };
  }

  async update(userId: string, id: string, dto: UpdateMenuDto) {
    await this.findOne(userId, id);
    return this.prisma.menu.update({ where: { id }, data: dto });
  }

  async remove(userId: string, id: string) {
    await this.findOne(userId, id);
    await this.prisma.menu.delete({ where: { id } });
  }
}
