import { Injectable, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateIngredientDto } from './dto/create-ingredient.dto';
import { UpdateIngredientDto } from './dto/update-ingredient.dto';

@Injectable()
export class IngredientsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query?: { search?: string; category?: string }) {
    const where: { name?: { contains: string }; category?: string } = {};
    if (query?.search) where.name = { contains: query.search };
    if (query?.category) where.category = query.category;
    return this.prisma.ingredient.findMany({
      where,
      orderBy: [{ category: 'asc' }, { name: 'asc' }],
    });
  }

  async findOne(id: string) {
    const ing = await this.prisma.ingredient.findUnique({ where: { id } });
    if (!ing) throw new NotFoundException(`Ingredient ${id} not found`);
    return ing;
  }

  async create(dto: CreateIngredientDto) {
    const existing = await this.prisma.ingredient.findUnique({ where: { name: dto.name } });
    if (existing) throw new ConflictException(`Ingredient '${dto.name}' already exists`);
    return this.prisma.ingredient.create({ data: dto });
  }

  async update(id: string, dto: UpdateIngredientDto) {
    await this.findOne(id);
    return this.prisma.ingredient.update({ where: { id }, data: dto });
  }

  async remove(id: string) {
    await this.findOne(id);
    const refs = await this.prisma.recipeIngredient.count({ where: { ingredientId: id } });
    if (refs > 0) {
      throw new BadRequestException(`该食材被 ${refs} 个菜谱引用，无法删除`);
    }
    await this.prisma.ingredient.delete({ where: { id } });
  }
}
