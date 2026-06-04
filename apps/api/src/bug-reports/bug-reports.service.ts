import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateBugReportDto } from './dto/create-bug-report.dto';
import { UpdateStatusDto } from './dto/update-status.dto';

@Injectable()
export class BugReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: string, dto: CreateBugReportDto, screenshot?: string) {
    return this.prisma.bugReport.create({
      data: { userId, title: dto.title, description: dto.description, screenshot },
    });
  }

  async findAllForAdmin(status?: string) {
    const where = status ? { status: status as any } : {};
    return this.prisma.bugReport.findMany({
      where,
      include: { user: { select: { id: true, username: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async updateStatus(id: string, dto: UpdateStatusDto) {
    const existing = await this.prisma.bugReport.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Bug report not found');
    return this.prisma.bugReport.update({
      where: { id },
      data: { status: dto.status },
    });
  }
}
