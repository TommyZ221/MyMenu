import { Type } from 'class-transformer';
import { IsArray, IsBoolean, IsIn, IsInt, IsOptional, IsString, MaxLength, Min, ValidateNested } from 'class-validator';

const DISH_TYPES = ['MEAT', 'SMALL_MEAT', 'VEG', 'SOUP', 'COLD'] as const;
const MEAL_TYPES = ['BREAKFAST', 'LUNCH', 'DINNER'] as const;
const DIFFICULTIES = ['EASY', 'MEDIUM', 'HARD'] as const;

class ConfigRuleDto {
  @IsIn(DISH_TYPES as readonly string[])
  type!: (typeof DISH_TYPES)[number];

  @IsOptional()
  @IsIn(MEAL_TYPES as readonly string[])
  mealType?: (typeof MEAL_TYPES)[number];

  @IsOptional()
  @IsIn(DIFFICULTIES as readonly string[])
  difficultyMax?: (typeof DIFFICULTIES)[number];

  @IsOptional()
  @IsInt()
  @Min(1)
  durationMax?: number;
}

export class UpdateMenuConfigDto {
  @IsOptional()
  @IsString()
  @MaxLength(30)
  name?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ConfigRuleDto)
  rules?: ConfigRuleDto[];

  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;
}
