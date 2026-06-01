import { IsString, IsNotEmpty } from 'class-validator';

export class AddPantryDto {
  @IsString()
  @IsNotEmpty()
  ingredientId: string;
}
