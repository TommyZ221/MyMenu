import { IsDateString, IsOptional, IsString, MaxLength } from 'class-validator';

export class GenerateMenuDto {
  @IsString()
  configId!: string;

  @IsDateString()
  startDate!: string;

  @IsOptional()
  @IsDateString()
  endDate?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  name?: string;
}
