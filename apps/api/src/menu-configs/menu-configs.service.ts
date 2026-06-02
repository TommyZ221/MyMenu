import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateMenuConfigDto } from './dto/create-menu-config.dto';
import { UpdateMenuConfigDto } from './dto/update-menu-config.dto';

@Injectable()
export class MenuConfigsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(userId: string) {
    return this.prisma.menuConfig.findMany({
      where: { userId },
      orderBy: { createdAt: 'asc' },
    });
  }

  async findOne(userId: string, id: string) {
    const cfg = await this.prisma.menuConfig.findFirst({ where: { id, userId } });
    if (!cfg) throw new NotFoundException(`Menu config ${id} not found`);
    return cfg;
  }

  async create(userId: string, dto: CreateMenuConfigDto) {
    return this.prisma.$transaction(async (tx) => {
      if (dto.isDefault) {
        await tx.menuConfig.updateMany({ where: { userId, isDefault: true }, data: { isDefault: false } });
      }
      return tx.menuConfig.create({
        data: {
          userId,
          name: dto.name,
          rules: dto.rules as unknown as Prisma.InputJsonValue,
          isDefault: dto.isDefault ?? false,
        },
      });
    });
  }

  async update(userId: string, id: string, dto: UpdateMenuConfigDto) {
    await this.findOne(userId, id);
    return this.prisma.$transaction(async (tx) => {
      if (dto.isDefault === true) {
        await tx.menuConfig.updateMany({ where: { userId, isDefault: true, NOT: { id } }, data: { isDefault: false } });
      }
      const { rules, ...rest } = dto;
      return tx.menuConfig.update({
        where: { id },
        data: { ...rest, ...(rules !== undefined && { rules: rules as unknown as Prisma.InputJsonValue }) },
      });
    });
  }

  async remove(userId: string, id: string) {
    const cfg = await this.findOne(userId, id);
    const usedByMenu = await this.prisma.menu.findFirst({ where: { configId: id } });
    if (usedByMenu) {
      throw new BadRequestException('Cannot delete a config that is in use by a menu');
    }
    await this.prisma.menuConfig.delete({ where: { id: cfg.id } });
  }
}
