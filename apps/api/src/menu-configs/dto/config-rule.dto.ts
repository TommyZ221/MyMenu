import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';

const DISH_TYPES = ['MEAT', 'SMALL_MEAT', 'VEG', 'SOUP', 'COLD'] as const;
const DIFFICULTIES = ['EASY', 'MEDIUM', 'HARD'] as const;

export class ConfigRuleDto {
  @IsIn(DISH_TYPES as unknown as string[])
  type: string;

  @IsOptional()
  @IsIn(DIFFICULTIES as unknown as string[])
  difficultyMax?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(600)
  durationMax?: number;
}
