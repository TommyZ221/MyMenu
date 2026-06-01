import { IsString, IsNotEmpty, IsIn, IsInt, IsOptional, Min, Max, MaxLength, ValidateNested, ArrayMinSize } from 'class-validator';
import { Type } from 'class-transformer';
import { RecipeIngredientDto } from './recipe-ingredient.dto';
import { RecipeStepDto } from './recipe-step.dto';

const DISH_TYPES = ['MEAT', 'SMALL_MEAT', 'VEG', 'SOUP', 'COLD'] as const;
const DIFFICULTIES = ['EASY', 'MEDIUM', 'HARD'] as const;

export class UpdateRecipeDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  name?: string;

  @IsOptional()
  @IsIn(DISH_TYPES as unknown as string[])
  dishType?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  cuisine?: string;

  @IsOptional()
  @IsIn(DIFFICULTIES as unknown as string[])
  difficulty?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(600)
  durationMin?: number;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  coverImage?: string;

  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => RecipeIngredientDto)
  @ArrayMinSize(1)
  ingredients?: RecipeIngredientDto[];

  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => RecipeStepDto)
  @ArrayMinSize(1)
  steps?: RecipeStepDto[];
}
