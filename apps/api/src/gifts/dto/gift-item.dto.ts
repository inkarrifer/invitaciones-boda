import { CurrencyCode, GiftVisibility } from '@prisma/client';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';

const DECIMAL_REGEX = /^\d+(\.\d{1,2})?$/;

function toOptionalTrimmedDecimalString(value: unknown): unknown {
  if (value === undefined || value === null || value === '') return value;
  return String(value).trim();
}

export class CreateGiftItemDto {
  @IsString()
  @IsNotEmpty({ message: 'El título del regalo es obligatorio' })
  @MaxLength(140)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(600)
  description?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  category?: string | null;

  @Transform(({ value }) => toOptionalTrimmedDecimalString(value))
  @IsString()
  @Matches(DECIMAL_REGEX, {
    message: 'El precio debe ser un número válido (máx. 2 decimales)',
  })
  price!: string;

  @IsOptional()
  @IsEnum(CurrencyCode)
  currency?: CurrencyCode;

  @IsOptional()
  @IsEnum(GiftVisibility)
  visibleIn?: GiftVisibility;

  @IsOptional()
  @IsBoolean()
  allowPartial?: boolean;

  @IsOptional()
  @Transform(({ value }) => toOptionalTrimmedDecimalString(value))
  @IsString()
  @Matches(DECIMAL_REGEX, {
    message: 'El monto mínimo debe ser un número válido (máx. 2 decimales)',
  })
  minContribution?: string | null;

  @IsOptional()
  @IsBoolean()
  allowOverfund?: boolean;

  @IsOptional()
  @IsBoolean()
  isFreeAmount?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateGiftItemDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'El título del regalo no puede estar vacío' })
  @MaxLength(140)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(600)
  description?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  category?: string | null;

  @IsOptional()
  @Transform(({ value }) => toOptionalTrimmedDecimalString(value))
  @IsString()
  @Matches(DECIMAL_REGEX, {
    message: 'El precio debe ser un número válido (máx. 2 decimales)',
  })
  price?: string;

  @IsOptional()
  @IsEnum(CurrencyCode)
  currency?: CurrencyCode;

  @IsOptional()
  @IsEnum(GiftVisibility)
  visibleIn?: GiftVisibility;

  @IsOptional()
  @IsBoolean()
  allowPartial?: boolean;

  @IsOptional()
  @Transform(({ value }) => toOptionalTrimmedDecimalString(value))
  @IsString()
  @Matches(DECIMAL_REGEX, {
    message: 'El monto mínimo debe ser un número válido (máx. 2 decimales)',
  })
  minContribution?: string | null;

  @IsOptional()
  @IsBoolean()
  allowOverfund?: boolean;

  @IsOptional()
  @IsBoolean()
  isFreeAmount?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
