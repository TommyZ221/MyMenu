import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { Prisma, DishType, Difficulty } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateRecipeDto } from './dto/create-recipe.dto';
import { UpdateRecipeDto } from './dto/update-recipe.dto';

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
import { FilterRecipeDto } from './dto/filter-recipe.dto';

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
      where: { id, userId },
      include: {
        ingredients: { include: { ingredient: true }, orderBy: { order: 'asc' } },
        steps: { orderBy: { order: 'asc' } },
      },
    });
    if (!recipe) throw new NotFoundException(`Recipe ${id} not found`);
    return flattenIngredients(recipe);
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

  async update(userId: string, id: string, dto: UpdateRecipeDto) {
    await this.findOne(userId, id);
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
    await this.findOne(userId, id);
    await this.prisma.recipe.delete({ where: { id } });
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
