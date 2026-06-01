import { Body, Controller, Delete, Get, Param, Post, UseGuards } from '@nestjs/common';
import { PantryService } from './pantry.service';
import { AddPantryDto } from './dto/add-pantry.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser, CurrentUserPayload } from '../auth/decorators/current-user.decorator';

@UseGuards(JwtAuthGuard)
@Controller('pantry')
export class PantryController {
  constructor(private readonly service: PantryService) {}

  @Get()
  findAll(@CurrentUser() user: CurrentUserPayload) {
    return this.service.findAll(user.id);
  }

  @Post()
  add(@CurrentUser() user: CurrentUserPayload, @Body() dto: AddPantryDto) {
    return this.service.add(user.id, dto);
  }

  @Delete(':ingredientId')
  remove(@CurrentUser() user: CurrentUserPayload, @Param('ingredientId') ingredientId: string) {
    return this.service.remove(user.id, ingredientId);
  }
}
