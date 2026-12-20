import { RsvpStatus } from '@prisma/client';
import {
  IsEmail,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateRsvpDto {
  @IsString()
  @IsNotEmpty({ message: 'El nombre completo es obligatorio' })
  @MaxLength(120)
  fullName!: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  phone?: string;

  @IsOptional()
  @IsEmail({}, { message: 'El correo electrónico no es válido' })
  @MaxLength(120)
  email?: string;

  @IsEnum(RsvpStatus, {
    message: 'El estado debe ser CONFIRMED o DECLINED',
  })
  status!: RsvpStatus;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(20)
  guestCount?: number;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  companionNames?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  dietaryNotes?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  messageToCouple?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  inviteToken?: string;
}
