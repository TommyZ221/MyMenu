import { Module } from '@nestjs/common';
import { BugReportsService } from './bug-reports.service';
import { BugReportsController } from './bug-reports.controller';

@Module({
  providers: [BugReportsService],
  controllers: [BugReportsController],
})
export class BugReportsModule {}
