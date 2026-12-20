import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateGuestGroupDto {
  @IsString()
  @IsNotEmpty({ message: 'El nombre del invitado o familia es obligatorio' })
  @MaxLength(120)
  groupName!: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  phone?: string | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(20)
  maxGuests?: number;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  tableNumber?: string | null;
}

export class UpdateGuestGroupDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'El nombre no puede estar vacío' })
  @MaxLength(120)
  groupName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  phone?: string | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(20)
  maxGuests?: number;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  tableNumber?: string | null;
}
