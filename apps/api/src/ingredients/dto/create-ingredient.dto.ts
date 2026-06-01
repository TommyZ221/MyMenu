import { IsString, MinLength, MaxLength, IsIn } from 'class-validator';
import { INGREDIENT_CATEGORIES } from '@mymenu/shared-types';

export class CreateIngredientDto {
  @IsString()
  @MinLength(1)
  @MaxLength(20)
  name: string;

  @IsString()
  @IsIn(INGREDIENT_CATEGORIES as unknown as string[])
  category: string;

  @IsString()
  @MinLength(1)
  @MaxLength(10)
  defaultUnit: string;
}
