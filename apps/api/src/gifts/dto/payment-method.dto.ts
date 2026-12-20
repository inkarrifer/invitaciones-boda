import {
  CurrencyCode,
  PaymentMethodType,
  PaymentProvider,
} from '@prisma/client';
import {
  ArrayNotEmpty,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

export class ReorderPaymentMethodsDto {
  @IsArray()
  @ArrayNotEmpty({ message: 'La lista de métodos no puede estar vacía' })
  @IsString({ each: true })
  orderedIds!: string[];
}

export class CreatePaymentMethodDto {
  @IsEnum(PaymentMethodType, {
    message:
      'Tipo inválido (usa YAPE, PLIN, BANK_TRANSFER o CARD_GATEWAY)',
  })
  type!: PaymentMethodType;

  @IsString()
  @IsNotEmpty({ message: 'El nombre o etiqueta es obligatorio' })
  @MaxLength(80)
  label!: string;

  @IsOptional()
  @IsEnum(CurrencyCode)
  currency?: CurrencyCode | null;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  phoneNumber?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  accountHolder?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  bankName?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  accountNumber?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  cci?: string | null;

  @IsOptional()
  @IsEnum(PaymentProvider)
  provider?: PaymentProvider | null;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  instructions?: string | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdatePaymentMethodDto {
  @IsOptional()
  @IsEnum(PaymentMethodType)
  type?: PaymentMethodType;

  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'La etiqueta no puede estar vacía' })
  @MaxLength(80)
  label?: string;

  @IsOptional()
  @IsEnum(CurrencyCode)
  currency?: CurrencyCode | null;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  phoneNumber?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  accountHolder?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  bankName?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  accountNumber?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  cci?: string | null;

  @IsOptional()
  @IsEnum(PaymentProvider)
  provider?: PaymentProvider | null;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  instructions?: string | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
