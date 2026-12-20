import { CurrencyCode } from '@prisma/client';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class UpdateRegistryDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @IsEnum(CurrencyCode)
  defaultCurrency?: CurrencyCode;

  @IsOptional()
  @IsBoolean()
  acceptingContributions?: boolean;

  @IsOptional()
  @IsISO8601()
  closesAt?: string | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(168)
  reservationTtlHours?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
