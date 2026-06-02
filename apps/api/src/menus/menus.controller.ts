import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { MenusService } from './menus.service';
import { GenerateMenuDto } from './dto/generate-menu.dto';
import { UpdateMenuDto } from './dto/update-menu.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser, CurrentUserPayload } from '../auth/decorators/current-user.decorator';

@UseGuards(JwtAuthGuard)
@Controller('menus')
export class MenusController {
  constructor(private readonly service: MenusService) {}

  @Get()
  findAll(@CurrentUser() user: CurrentUserPayload) {
    return this.service.findAll(user.id);
  }

  @Get(':id')
  findOne(@CurrentUser() user: CurrentUserPayload, @Param('id') id: string) {
    return this.service.findOne(user.id, id);
  }

  @Post('generate')
  generate(@CurrentUser() user: CurrentUserPayload, @Body() dto: GenerateMenuDto) {
    return this.service.generate(user.id, dto);
  }

  @Get(':id/shopping-list')
  getShoppingList(@CurrentUser() user: CurrentUserPayload, @Param('id') id: string) {
    return this.service.getShoppingList(user.id, id);
  }

  @Patch(':id')
  update(@CurrentUser() user: CurrentUserPayload, @Param('id') id: string, @Body() dto: UpdateMenuDto) {
    return this.service.update(user.id, id, dto);
  }

  @Patch(':menuId/items/:itemId')
  regenerateItem(
    @CurrentUser() user: CurrentUserPayload,
    @Param('menuId') menuId: string,
    @Param('itemId') itemId: string,
  ) {
    return this.service.regenerateItem(user.id, menuId, itemId);
  }

  @Post(':id/regenerate')
  regenerate(@CurrentUser() user: CurrentUserPayload, @Param('id') id: string) {
    return this.service.regenerate(user.id, id);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@CurrentUser() user: CurrentUserPayload, @Param('id') id: string) {
    return this.service.remove(user.id, id);
  }
}
