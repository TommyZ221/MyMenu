import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { Prisma, DishType, MenuStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { GenerateMenuDto } from './dto/generate-menu.dto';
import { UpdateMenuDto } from './dto/update-menu.dto';
import { generateMenu } from './menu-generator';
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
    const config = await this.prisma.menuConfig.findFirst({
      where: { id: dto.configId, userId },
    });
    if (!config) throw new NotFoundException(`Menu config ${dto.configId} not found`);

    return this._generateMenuFromConfig(userId, config, {
      startDate: dto.startDate,
      endDate: dto.endDate,
      name: dto.name,
    });
  }

  private async _generateMenuFromConfig(
    userId: string,
    config: { id: string; rules: unknown },
    opts: { startDate: string; endDate?: string; name?: string },
  ) {
    const startDate = new Date(opts.startDate);
    startDate.setUTCHours(0, 0, 0, 0);

    const endDateStr = opts.endDate ?? opts.startDate;
    const endDate = new Date(endDateStr);
    endDate.setUTCHours(0, 0, 0, 0);
    if (endDate < startDate) {
      throw new BadRequestException('endDate must be >= startDate');
    }
    const dayCount = Math.floor((endDate.getTime() - startDate.getTime()) / (24 * 60 * 60 * 1000)) + 1;
    if (dayCount > 14) {
      throw new BadRequestException('Date range too long (max 14 days)');
    }

    const rules = config.rules as { type: string; mealType?: string | null; difficultyMax?: string; durationMax?: number }[];
    if (!Array.isArray(rules) || rules.length === 0) {
      throw new BadRequestException('Menu config has no rules');
    }

    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const recentMenuItems = await this.prisma.menuItem.findMany({
      where: {
        recipe: { userId },
        date: { gte: sevenDaysAgo },
      },
      select: { recipeId: true, date: true },
    });

    const lastUsedMap = new Map<string, number>();
    const now = Date.now();
    for (const it of recentMenuItems) {
      const daysAgo = Math.floor((now - it.date.getTime()) / (24 * 60 * 60 * 1000));
      const prev = lastUsedMap.get(it.recipeId);
      if (prev === undefined || daysAgo < prev) lastUsedMap.set(it.recipeId, daysAgo);
    }

    const recipes = await this.prisma.recipe.findMany({
      where: { userId },
      select: { id: true, dishType: true, difficulty: true, durationMin: true },
    });

    if (recipes.length === 0) {
      throw new BadRequestException('No recipes found. Please create some recipes first.');
    }

    const generatorRecipes = recipes.map(r => ({
      id: r.id,
      dishType: r.dishType,
      difficulty: r.difficulty,
      durationMin: r.durationMin,
      lastUsedDaysAgo: lastUsedMap.has(r.id) ? lastUsedMap.get(r.id)! : null,
    }));

    const { days, warnings } = generateMenu({
      recipes: generatorRecipes,
      rules: rules as any,
      startDate: opts.startDate,
      endDate: endDateStr,
    });

    const name = opts.name || `菜单 ${opts.startDate}${dayCount > 1 ? ` ~ ${endDateStr}` : ''}`;

    const menu = await this.prisma.menu.create({
      data: {
        userId,
        name,
        startDate,
        endDate,
        configId: config.id,
        status: MenuStatus.ACTIVE,
        items: {
          create: days.flatMap(day =>
            day.items.map((item, idx) => ({
              date: new Date(`${day.date}T00:00:00Z`),
              mealType: (item.mealType ?? null) as any,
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

  async regenerate(userId: string, menuId: string) {
    const oldMenu = await this.prisma.menu.findFirst({ where: { id: menuId, userId } });
    if (!oldMenu) throw new NotFoundException(`Menu ${menuId} not found`);

    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    if (oldMenu.endDate < today) {
      throw new BadRequestException('Cannot regenerate a completed menu (endDate is in the past)');
    }

    if (!oldMenu.configId) {
      throw new BadRequestException('Menu has no config to regenerate from');
    }

    const config = await this.prisma.menuConfig.findFirst({ where: { id: oldMenu.configId, userId } });
    if (!config) throw new NotFoundException(`Menu config ${oldMenu.configId} not found`);

    const startDateStr = oldMenu.startDate.toISOString().slice(0, 10);
    const endDateStr = oldMenu.endDate.toISOString().slice(0, 10);

    return this.prisma.$transaction(async (tx) => {
      await tx.menu.delete({ where: { id: oldMenu.id } });
      const result = await this._generateMenuFromConfigTx(tx, userId, config, {
        startDate: startDateStr,
        endDate: endDateStr,
        name: oldMenu.name,
      });
      return result.menu;
    });
  }

  private async _generateMenuFromConfigTx(
    tx: Prisma.TransactionClient,
    userId: string,
    config: { id: string; rules: unknown },
    opts: { startDate: string; endDate?: string; name?: string },
  ) {
    const startDate = new Date(opts.startDate);
    startDate.setUTCHours(0, 0, 0, 0);

    const endDateStr = opts.endDate ?? opts.startDate;
    const endDate = new Date(endDateStr);
    endDate.setUTCHours(0, 0, 0, 0);
    const dayCount = Math.floor((endDate.getTime() - startDate.getTime()) / (24 * 60 * 60 * 1000)) + 1;

    const rules = config.rules as { type: string; mealType?: string | null; difficultyMax?: string; durationMax?: number }[];
    if (!Array.isArray(rules) || rules.length === 0) {
      throw new BadRequestException('Menu config has no rules');
    }

    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const recentMenuItems = await tx.menuItem.findMany({
      where: { recipe: { userId }, date: { gte: sevenDaysAgo } },
      select: { recipeId: true, date: true },
    });

    const lastUsedMap = new Map<string, number>();
    const now = Date.now();
    for (const it of recentMenuItems) {
      const daysAgo = Math.floor((now - it.date.getTime()) / (24 * 60 * 60 * 1000));
      const prev = lastUsedMap.get(it.recipeId);
      if (prev === undefined || daysAgo < prev) lastUsedMap.set(it.recipeId, daysAgo);
    }

    const recipes = await tx.recipe.findMany({
      where: { userId },
      select: { id: true, dishType: true, difficulty: true, durationMin: true },
    });

    if (recipes.length === 0) {
      throw new BadRequestException('No recipes found. Please create some recipes first.');
    }

    const generatorRecipes = recipes.map(r => ({
      id: r.id,
      dishType: r.dishType,
      difficulty: r.difficulty,
      durationMin: r.durationMin,
      lastUsedDaysAgo: lastUsedMap.has(r.id) ? lastUsedMap.get(r.id)! : null,
    }));

    const { days } = generateMenu({
      recipes: generatorRecipes,
      rules: rules as any,
      startDate: opts.startDate,
      endDate: endDateStr,
    });

    const name = opts.name || `菜单 ${opts.startDate}${dayCount > 1 ? ` ~ ${endDateStr}` : ''}`;

    const menu = await tx.menu.create({
      data: {
        userId,
        name,
        startDate,
        endDate,
        configId: config.id,
        status: MenuStatus.ACTIVE,
        items: {
          create: days.flatMap(day =>
            day.items.map((item, idx) => ({
              date: new Date(`${day.date}T00:00:00Z`),
              mealType: (item.mealType ?? null) as any,
              dishType: item.dishType,
              position: idx,
              recipeId: item.recipeId,
            })),
          ),
        },
      },
      include: { items: true },
    });

    return { menu };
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
    const dayMs = 24 * 60 * 60 * 1000;
    const startStr = menu.startDate.toISOString().slice(0, 10);
    const endStr = menu.endDate.toISOString().slice(0, 10);
    const dayCount = Math.floor((menu.endDate.getTime() - menu.startDate.getTime()) / dayMs) + 1;

    return {
      menuId: menu.id,
      dateRange: dayCount === 1 ? startStr : `${startStr} ~ ${endStr}`,
      dayCount,
      mealCount: menu.items.length,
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

  async regenerateItem(userId: string, menuId: string, itemId: string) {
    const menu = await this.prisma.menu.findFirst({
      where: { id: menuId, userId },
    });
    if (!menu) throw new NotFoundException(`Menu ${menuId} not found`);

    const item = await this.prisma.menuItem.findFirst({ where: { id: itemId, menuId } });
    if (!item) throw new NotFoundException(`MenuItem ${itemId} not found`);

    const allItems = await this.prisma.menuItem.findMany({
      where: { menuId },
      select: { recipeId: true },
    });
    const usedRecipeIds = new Set(allItems.map(i => i.recipeId));
    usedRecipeIds.delete(item.recipeId);

    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const recentMenuItems = await this.prisma.menuItem.findMany({
      where: { recipe: { userId }, date: { gte: sevenDaysAgo } },
      select: { recipeId: true, date: true },
    });
    const lastUsedMap = new Map<string, number>();
    const now = Date.now();
    for (const it of recentMenuItems) {
      const daysAgo = Math.floor((now - it.date.getTime()) / (24 * 60 * 60 * 1000));
      const prev = lastUsedMap.get(it.recipeId);
      if (prev === undefined || daysAgo < prev) lastUsedMap.set(it.recipeId, daysAgo);
    }

    const candidates = await this.prisma.recipe.findMany({
      where: {
        userId,
        dishType: item.dishType,
        id: { notIn: Array.from(usedRecipeIds) },
      },
      select: { id: true, dishType: true, difficulty: true, durationMin: true },
    });

    let picked: { id: string };

    if (candidates.length > 0) {
      const sorted = candidates.sort((a, b) => {
        const la = lastUsedMap.get(a.id) ?? 9999;
        const lb = lastUsedMap.get(b.id) ?? 9999;
        return lb - la;
      });
      picked = sorted[0];
    } else {
      const fallback = await this.prisma.recipe.findMany({
        where: { userId, dishType: item.dishType },
        select: { id: true },
      });
      if (fallback.length === 0) {
        throw new BadRequestException(`No recipes of type ${item.dishType} found`);
      }
      picked = fallback[Math.floor(Math.random() * fallback.length)];
    }

    return this.prisma.menuItem.update({
      where: { id: itemId },
      data: { recipeId: picked.id },
    });
  }

  async remove(userId: string, id: string) {
    await this.findOne(userId, id);
    await this.prisma.menu.delete({ where: { id } });
  }
}
