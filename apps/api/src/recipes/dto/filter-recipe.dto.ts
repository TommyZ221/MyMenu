import { IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';

const DISH_TYPES = ['MEAT', 'SMALL_MEAT', 'VEG', 'SOUP', 'COLD'] as const;
const DIFFICULTIES = ['EASY', 'MEDIUM', 'HARD'] as const;

export class FilterRecipeDto {
  @IsOptional()
  @IsIn(DISH_TYPES as unknown as string[])
  dishType?: string;

  @IsOptional()
  @IsString()
  cuisine?: string;

  @IsOptional()
  @IsIn(DIFFICULTIES as unknown as string[])
  difficulty?: string;

  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  page?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  @Type(() => Number)
  pageSize?: number;
}
