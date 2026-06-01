import { IsString, IsNumber, IsOptional, Min, IsNotEmpty, MaxLength, IsInt } from 'class-validator';
import { Type } from 'class-transformer';

export class RecipeIngredientDto {
  @IsString()
  @IsNotEmpty()
  ingredientId: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Type(() => Number)
  quantity: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(10)
  unit: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  note?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  order?: number;
}
