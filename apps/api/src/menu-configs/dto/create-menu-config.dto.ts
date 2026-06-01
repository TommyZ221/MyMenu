import { IsBoolean, IsOptional, IsString, MaxLength, MinLength, ValidateNested, ArrayMinSize } from 'class-validator';
import { Type } from 'class-transformer';
import { ConfigRuleDto } from './config-rule.dto';

export class CreateMenuConfigDto {
  @IsString()
  @MinLength(1)
  @MaxLength(30)
  name: string;

  @ValidateNested({ each: true })
  @Type(() => ConfigRuleDto)
  @ArrayMinSize(1)
  rules: ConfigRuleDto[];

  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;
}
