import { IsString, IsNotEmpty, IsInt, Min, MaxLength } from 'class-validator';

export class RecipeStepDto {
  @IsInt()
  @Min(1)
  order: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  description: string;
}
