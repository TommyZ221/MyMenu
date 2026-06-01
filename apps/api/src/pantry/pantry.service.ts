import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AddPantryDto } from './dto/add-pantry.dto';

@Injectable()
export class PantryService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(userId: string) {
    const items = await this.prisma.pantryItem.findMany({
      where: { userId },
      include: { ingredient: true },
      orderBy: { createdAt: 'desc' },
    });
    return items.map(i => ({
      id: i.id,
      ingredientId: i.ingredientId,
      ingredient: i.ingredient,
      createdAt: i.createdAt,
    }));
  }

  async add(userId: string, dto: AddPantryDto) {
    const ing = await this.prisma.ingredient.findUnique({ where: { id: dto.ingredientId } });
    if (!ing) throw new BadRequestException(`Ingredient ${dto.ingredientId} does not exist`);
    return this.prisma.pantryItem.upsert({
      where: { userId_ingredientId: { userId, ingredientId: dto.ingredientId } },
      update: {},
      create: { userId, ingredientId: dto.ingredientId },
      include: { ingredient: true },
    });
  }

  async remove(userId: string, ingredientId: string) {
    const item = await this.prisma.pantryItem.findUnique({
      where: { userId_ingredientId: { userId, ingredientId } },
    });
    if (!item) throw new NotFoundException(`Pantry item not found`);
    await this.prisma.pantryItem.delete({ where: { id: item.id } });
  }
}
