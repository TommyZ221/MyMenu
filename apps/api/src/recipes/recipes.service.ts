import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { Prisma, DishType, Difficulty } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateRecipeDto } from './dto/create-recipe.dto';
import { UpdateRecipeDto } from './dto/update-recipe.dto';
import { FilterRecipeDto } from './dto/filter-recipe.dto';

type RecipeWithRels = Prisma.RecipeGetPayload<{
  include: { ingredients: { include: { ingredient: true } }; steps: true };
}>;

function flattenIngredients(recipe: RecipeWithRels) {
  return {
    ...recipe,
    ingredients: recipe.ingredients.map(ri => ({
      id: ri.id,
      ingredientId: ri.ingredientId,
      ingredientName: ri.ingredient.name,
      category: ri.ingredient.category,
      quantity: ri.quantity,
      unit: ri.unit,
      note: ri.note,
    })),
  };
}

@Injectable()
export class RecipesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(userId: string, filter: FilterRecipeDto) {
    const page = filter.page ?? 1;
    const pageSize = filter.pageSize ?? 20;
    const where: Prisma.RecipeWhereInput = { userId };
    if (filter.dishType) where.dishType = filter.dishType as DishType;
    if (filter.cuisine) where.cuisine = filter.cuisine;
    if (filter.difficulty) where.difficulty = filter.difficulty as Difficulty;
    if (filter.search) where.name = { contains: filter.search };

    const [items, total] = await Promise.all([
      this.prisma.recipe.findMany({
        where,
        orderBy: { updatedAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: { ingredients: { include: { ingredient: true }, orderBy: { order: 'asc' } } },
      }),
      this.prisma.recipe.count({ where }),
    ]);
    return { items: items.map(flattenIngredients), total, page, pageSize };
  }

  async findOne(userId: string, id: string) {
    const recipe = await this.prisma.recipe.findFirst({
      where: {
        id,
        OR: [
          { userId },
          { source: { in: ['SYSTEM', 'COMMUNITY'] } },
        ],
      },
      include: {
        ingredients: { include: { ingredient: true }, orderBy: { order: 'asc' } },
        steps: { orderBy: { order: 'asc' } },
        contributedBy: { select: { username: true } },
        _count: { select: { likes: true, bookmarks: true } },
      },
    });
    if (!recipe) throw new NotFoundException(`Recipe ${id} not found`);

    const [userLike, userBookmark] = await Promise.all([
      this.prisma.recipeLike.findUnique({
        where: { userId_recipeId: { userId, recipeId: id } },
        select: { id: true },
      }).then(Boolean),
      this.prisma.recipeBookmark.findUnique({
        where: { userId_recipeId: { userId, recipeId: id } },
        select: { id: true },
      }).then(Boolean),
    ]);

    return {
      ...flattenIngredients(recipe as any),
      contributedByName: (recipe as any).contributedBy?.username ?? null,
      likeCount: (recipe as any)._count.likes,
      bookmarkCount: (recipe as any)._count.bookmarks,
      isLiked: userLike,
      isBookmarked: userBookmark,
    };
  }

  async create(userId: string, dto: CreateRecipeDto) {
    await this.validateIngredients(dto.ingredients.map(i => i.ingredientId));
    const recipe = await this.prisma.recipe.create({
      data: {
        userId,
        name: dto.name,
        dishType: dto.dishType as DishType,
        cuisine: dto.cuisine,
        difficulty: dto.difficulty as Difficulty,
        durationMin: dto.durationMin,
        description: dto.description,
        coverImage: dto.coverImage,
        ingredients: {
          create: dto.ingredients.map((ing, idx) => ({
            ingredientId: ing.ingredientId,
            quantity: new Prisma.Decimal(ing.quantity),
            unit: ing.unit,
            note: ing.note,
            order: ing.order ?? idx + 1,
          })),
        },
        steps: {
          create: dto.steps.map(s => ({ order: s.order, description: s.description })),
        },
      },
      include: {
        ingredients: { include: { ingredient: true } },
        steps: { orderBy: { order: 'asc' } },
      },
    });
    return flattenIngredients(recipe);
  }

  private async assertOwnership(userId: string, id: string) {
    const recipe = await this.prisma.recipe.findFirst({ where: { id, userId }, select: { id: true } });
    if (!recipe) throw new NotFoundException(`Recipe ${id} not found`);
  }

  async update(userId: string, id: string, dto: UpdateRecipeDto) {
    await this.assertOwnership(userId, id);
    if (dto.ingredients) {
      await this.validateIngredients(dto.ingredients.map(i => i.ingredientId));
    }
    const { ingredients, steps, ...rest } = dto;
    return this.prisma.$transaction(async (tx) => {
      if (ingredients) {
        await tx.recipeIngredient.deleteMany({ where: { recipeId: id } });
      }
      if (steps) {
        await tx.recipeStep.deleteMany({ where: { recipeId: id } });
      }
      const updated = await tx.recipe.update({
        where: { id },
        data: {
          ...rest,
          dishType: rest.dishType as DishType | undefined,
          difficulty: rest.difficulty as Difficulty | undefined,
          ...(ingredients && {
            ingredients: {
              create: ingredients.map((ing, idx) => ({
                ingredientId: ing.ingredientId,
                quantity: new Prisma.Decimal(ing.quantity),
                unit: ing.unit,
                note: ing.note,
                order: ing.order ?? idx + 1,
              })),
            },
          }),
          ...(steps && { steps: { create: steps.map(s => ({ order: s.order, description: s.description })) } }),
        },
        include: {
          ingredients: { include: { ingredient: true } },
          steps: { orderBy: { order: 'asc' } },
        },
      });
      return flattenIngredients(updated);
    });
  }

  async remove(userId: string, id: string) {
    await this.assertOwnership(userId, id);
    await this.prisma.recipe.delete({ where: { id } });
  }

  async findCommunity(userId: string, filter: FilterRecipeDto) {
    const page = filter.page ?? 1;
    const pageSize = filter.pageSize ?? 20;
    const where: Prisma.RecipeWhereInput = {
      source: { in: ['SYSTEM', 'COMMUNITY'] as const },
    };
    if (filter.dishType) where.dishType = filter.dishType as DishType;
    if (filter.cuisine) where.cuisine = filter.cuisine;
    if (filter.difficulty) where.difficulty = filter.difficulty as Difficulty;
    if (filter.search) where.name = { contains: filter.search };

    const [items, total] = await Promise.all([
      this.prisma.recipe.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          ingredients: { include: { ingredient: true }, orderBy: { order: 'asc' } },
          contributedBy: { select: { username: true } },
          _count: { select: { likes: true, bookmarks: true } },
        },
      }),
      this.prisma.recipe.count({ where }),
    ]);

    const likeMap = new Map<string, boolean>();
    const bookmarkMap = new Map<string, boolean>();
    if (userId) {
      const [userLikes, userBookmarks] = await Promise.all([
        this.prisma.recipeLike.findMany({
          where: { userId, recipeId: { in: items.map(r => r.id) } },
          select: { recipeId: true },
        }),
        this.prisma.recipeBookmark.findMany({
          where: { userId, recipeId: { in: items.map(r => r.id) } },
          select: { recipeId: true },
        }),
      ]);
      userLikes.forEach(l => likeMap.set(l.recipeId, true));
      userBookmarks.forEach(b => bookmarkMap.set(b.recipeId, true));
    }

    return {
      items: items.map(r => ({
        ...flattenIngredients(r as any),
        contributedByName: (r as any).contributedBy?.username ?? null,
        likeCount: (r as any)._count.likes,
        bookmarkCount: (r as any)._count.bookmarks,
        isLiked: likeMap.has(r.id),
        isBookmarked: bookmarkMap.has(r.id),
      })),
      total, page, pageSize,
    };
  }

  async createCommunity(userId: string, dto: CreateRecipeDto) {
    await this.validateIngredients(dto.ingredients.map(i => i.ingredientId));
    const recipe = await this.prisma.recipe.create({
      data: {
        userId,
        name: dto.name,
        dishType: dto.dishType as DishType,
        cuisine: dto.cuisine,
        difficulty: dto.difficulty as Difficulty,
        durationMin: dto.durationMin,
        description: dto.description,
        coverImage: dto.coverImage,
        source: 'COMMUNITY',
        contributedById: userId,
        ingredients: {
          create: dto.ingredients.map((ing, idx) => ({
            ingredientId: ing.ingredientId,
            quantity: new Prisma.Decimal(ing.quantity),
            unit: ing.unit,
            note: ing.note,
            order: ing.order ?? idx + 1,
          })),
        },
        steps: {
          create: dto.steps.map(s => ({ order: s.order, description: s.description })),
        },
      },
      include: {
        ingredients: { include: { ingredient: true } },
        steps: { orderBy: { order: 'asc' } },
      },
    });
    return flattenIngredients(recipe);
  }

  async shareToCommunity(userId: string, recipeId: string) {
    const recipe = await this.prisma.recipe.findFirst({
      where: { id: recipeId, userId, source: 'USER' },
      select: { id: true },
    });
    if (!recipe) throw new NotFoundException(`Recipe ${recipeId} not found or already shared`);

    await this.prisma.recipe.update({
      where: { id: recipeId },
      data: { source: 'COMMUNITY', contributedById: userId },
    });
    return { shared: true };
  }

  async forkRecipe(userId: string, recipeId: string) {
    const original = await this.prisma.recipe.findFirst({
      where: { id: recipeId, source: { in: ['SYSTEM', 'COMMUNITY'] } },
      include: {
        ingredients: { include: { ingredient: true } },
        steps: { orderBy: { order: 'asc' } },
      },
    });
    if (!original) throw new NotFoundException(`Recipe ${recipeId} not found`);

    const existing = await this.prisma.recipe.findFirst({
      where: { userId, originalRecipeId: recipeId },
      select: { id: true },
    });
    if (existing) throw new BadRequestException('You have already forked this recipe');

    const fork = await this.prisma.recipe.create({
      data: {
        userId,
        name: original.name,
        dishType: original.dishType,
        cuisine: original.cuisine,
        difficulty: original.difficulty,
        durationMin: original.durationMin,
        description: original.description,
        coverImage: original.coverImage,
        source: 'USER',
        originalRecipeId: recipeId,
        ingredients: {
          create: original.ingredients.map(ing => ({
            ingredientId: ing.ingredientId,
            quantity: ing.quantity,
            unit: ing.unit,
            note: ing.note,
            order: ing.order,
          })),
        },
        steps: {
          create: original.steps.map(s => ({ order: s.order, description: s.description })),
        },
      },
      include: {
        ingredients: { include: { ingredient: true } },
        steps: { orderBy: { order: 'asc' } },
      },
    });
    return flattenIngredients(fork);
  }

  async toggleLike(userId: string, recipeId: string) {
    const recipe = await this.prisma.recipe.findFirst({
      where: { id: recipeId, source: { in: ['SYSTEM', 'COMMUNITY'] } },
      select: { id: true },
    });
    if (!recipe) throw new NotFoundException(`Recipe ${recipeId} not found`);

    const existing = await this.prisma.recipeLike.findUnique({
      where: { userId_recipeId: { userId, recipeId } },
    });

    if (existing) {
      await this.prisma.recipeLike.delete({ where: { id: existing.id } });
      return { liked: false };
    } else {
      await this.prisma.recipeLike.create({ data: { userId, recipeId } });
      return { liked: true };
    }
  }

  async toggleBookmark(userId: string, recipeId: string) {
    const recipe = await this.prisma.recipe.findFirst({
      where: { id: recipeId, source: { in: ['SYSTEM', 'COMMUNITY'] } },
      select: { id: true },
    });
    if (!recipe) throw new NotFoundException(`Recipe ${recipeId} not found`);

    const existing = await this.prisma.recipeBookmark.findUnique({
      where: { userId_recipeId: { userId, recipeId } },
    });

    if (existing) {
      await this.prisma.recipeBookmark.delete({ where: { id: existing.id } });
      return { bookmarked: false };
    } else {
      await this.prisma.recipeBookmark.create({ data: { userId, recipeId } });
      return { bookmarked: true };
    }
  }

  async findBookmarked(userId: string) {
    const bookmarks = await this.prisma.recipeBookmark.findMany({
      where: { userId },
      include: {
        recipe: {
          include: {
            ingredients: { include: { ingredient: true }, orderBy: { order: 'asc' } },
            contributedBy: { select: { username: true } },
            _count: { select: { likes: true, bookmarks: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return bookmarks.map(b => ({
      ...flattenIngredients(b.recipe as any),
      contributedByName: (b.recipe as any).contributedBy?.username ?? null,
      likeCount: (b.recipe as any)._count.likes,
      bookmarkCount: (b.recipe as any)._count.bookmarks,
      isLiked: false,
      isBookmarked: true,
      bookmarkedAt: b.createdAt,
    }));
  }

  private async validateIngredients(ingredientIds: string[]) {
    const unique = [...new Set(ingredientIds)];
    if (unique.length === 0) return;
    const found = await this.prisma.ingredient.findMany({
      where: { id: { in: unique } },
      select: { id: true },
    });
    const foundIds = new Set(found.map(i => i.id));
    const missing = unique.filter(id => !foundIds.has(id));
    if (missing.length > 0) {
      throw new BadRequestException(`Unknown ingredient IDs: ${missing.join(', ')}`);
    }
  }
}
