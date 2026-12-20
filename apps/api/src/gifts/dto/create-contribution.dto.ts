import { CurrencyCode } from '@prisma/client';
import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

export class CreateContributionDto {
  @IsString()
  @IsNotEmpty({ message: 'Debes seleccionar un método de pago' })
  paymentMethodId!: string;

  @IsString()
  @IsNotEmpty({ message: 'Tu nombre es obligatorio' })
  @MaxLength(120)
  guestName!: string;

  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' && value.trim() === '' ? undefined : value,
  )
  @IsEmail({}, { message: 'El correo electrónico no es válido' })
  @MaxLength(120)
  guestEmail?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  guestPhone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  message?: string;

  @Transform(({ value }) =>
    value === undefined || value === null ? '' : String(value).trim(),
  )
  @IsString()
  @Matches(/^\d+(\.\d{1,2})?$/, {
    message: 'Ingresa un monto válido (máx. 2 decimales)',
  })
  amount!: string;

  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' && value.trim() === '' ? undefined : value,
  )
  @IsEnum(CurrencyCode)
  currency?: CurrencyCode;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  operationCode?: string;
}
