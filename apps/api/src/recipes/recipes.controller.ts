import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { RecipesService } from './recipes.service';
import { CreateRecipeDto } from './dto/create-recipe.dto';
import { UpdateRecipeDto } from './dto/update-recipe.dto';
import { FilterRecipeDto } from './dto/filter-recipe.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser, CurrentUserPayload } from '../auth/decorators/current-user.decorator';

@UseGuards(JwtAuthGuard)
@Controller('recipes')
export class RecipesController {
  constructor(private readonly service: RecipesService) {}

  @Get('community/bookmarked')
  findBookmarked(@CurrentUser() user: CurrentUserPayload) {
    return this.service.findBookmarked(user.id);
  }

  @Get('community')
  findCommunity(@CurrentUser() user: CurrentUserPayload, @Query() filter: FilterRecipeDto) {
    return this.service.findCommunity(user.id, filter);
  }

  @Post('community')
  createCommunity(@CurrentUser() user: CurrentUserPayload, @Body() dto: CreateRecipeDto) {
    return this.service.createCommunity(user.id, dto);
  }

  @Get()
  findAll(@CurrentUser() user: CurrentUserPayload, @Query() filter: FilterRecipeDto) {
    return this.service.findAll(user.id, filter);
  }

  @Get(':id')
  findOne(@CurrentUser() user: CurrentUserPayload, @Param('id') id: string) {
    return this.service.findOne(user.id, id);
  }

  @Post(':id/fork')
  fork(@CurrentUser() user: CurrentUserPayload, @Param('id') id: string) {
    return this.service.forkRecipe(user.id, id);
  }

  @Post(':id/share-to-community')
  shareToCommunity(@CurrentUser() user: CurrentUserPayload, @Param('id') id: string) {
    return this.service.shareToCommunity(user.id, id);
  }

  @Post(':id/like')
  toggleLike(@CurrentUser() user: CurrentUserPayload, @Param('id') id: string) {
    return this.service.toggleLike(user.id, id);
  }

  @Post(':id/bookmark')
  toggleBookmark(@CurrentUser() user: CurrentUserPayload, @Param('id') id: string) {
    return this.service.toggleBookmark(user.id, id);
  }

  @Post()
  create(@CurrentUser() user: CurrentUserPayload, @Body() dto: CreateRecipeDto) {
    return this.service.create(user.id, dto);
  }

  @Patch(':id')
  update(@CurrentUser() user: CurrentUserPayload, @Param('id') id: string, @Body() dto: UpdateRecipeDto) {
    return this.service.update(user.id, id, dto);
  }

  @Delete(':id')
  remove(@CurrentUser() user: CurrentUserPayload, @Param('id') id: string) {
    return this.service.remove(user.id, id);
  }
}
