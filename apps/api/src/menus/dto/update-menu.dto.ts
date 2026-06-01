import { IsOptional, IsString, IsIn } from 'class-validator';

export class UpdateMenuDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsIn(['ACTIVE', 'ARCHIVED'] as const)
  status?: 'ACTIVE' | 'ARCHIVED';
}
