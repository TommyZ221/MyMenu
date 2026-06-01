import { IsString, MinLength, MaxLength, IsIn, IsOptional } from 'class-validator';
import { INGREDIENT_CATEGORIES } from '@mymenu/shared-types';

export class UpdateIngredientDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(20)
  name?: string;

  @IsOptional()
  @IsString()
  @IsIn(INGREDIENT_CATEGORIES as unknown as string[])
  category?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(10)
  defaultUnit?: string;
}
