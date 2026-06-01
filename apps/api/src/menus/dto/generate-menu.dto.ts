import { IsDateString, IsOptional, IsString } from 'class-validator';

export class GenerateMenuDto {
  @IsString()
  configId: string;

  @IsDateString()
  startDate: string;

  @IsOptional()
  @IsString()
  name?: string;
}
