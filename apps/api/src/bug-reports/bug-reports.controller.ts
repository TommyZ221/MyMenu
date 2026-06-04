import { Body, Controller, Get, Param, Patch, Post, UploadedFile, UseGuards, UseInterceptors, Query } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { extname, join } from 'path';
import { writeFileSync, existsSync, mkdirSync } from 'fs';
import { BugReportsService } from './bug-reports.service';
import { CreateBugReportDto } from './dto/create-bug-report.dto';
import { UpdateStatusDto } from './dto/update-status.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Admin } from '../auth/decorators/roles.decorator';
import { CurrentUser, CurrentUserPayload } from '../auth/decorators/current-user.decorator';

@UseGuards(JwtAuthGuard)
@Controller('bug-reports')
export class BugReportsController {
  constructor(private readonly service: BugReportsService) {}

  @Post()
  @UseInterceptors(FileInterceptor('screenshot', { limits: { fileSize: 5 * 1024 * 1024 } }))
  create(
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: CreateBugReportDto,
    @UploadedFile() file?: any,
  ) {
    let screenshotPath: string | undefined;
    if (file) {
      const uploadDir = join(__dirname, '..', '..', 'uploads', 'bug-reports');
      if (!existsSync(uploadDir)) mkdirSync(uploadDir, { recursive: true });
      const filename = Date.now() + '-' + Math.round(Math.random() * 1e9) + extname(file.originalname);
      writeFileSync(join(uploadDir, filename), file.buffer);
      screenshotPath = `uploads/bug-reports/${filename}`;
    }
    return this.service.create(user.id, dto, screenshotPath);
  }

  @UseGuards(RolesGuard)
  @Admin()
  @Get('admin')
  findAllForAdmin(@Query('status') status?: string) {
    return this.service.findAllForAdmin(status);
  }

  @UseGuards(RolesGuard)
  @Admin()
  @Patch(':id/status')
  updateStatus(@Param('id') id: string, @Body() dto: UpdateStatusDto) {
    return this.service.updateStatus(id, dto);
  }
}
