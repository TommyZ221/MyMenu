import { IsEnum } from 'class-validator';
import { BugReportStatus } from '@prisma/client';

export class UpdateStatusDto {
  @IsEnum(BugReportStatus)
  status: BugReportStatus;
}
