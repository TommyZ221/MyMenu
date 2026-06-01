import { Module } from '@nestjs/common';
import { MenuConfigsService } from './menu-configs.service';
import { MenuConfigsController } from './menu-configs.controller';

@Module({
  providers: [MenuConfigsService],
  controllers: [MenuConfigsController],
  exports: [MenuConfigsService],
})
export class MenuConfigsModule {}
