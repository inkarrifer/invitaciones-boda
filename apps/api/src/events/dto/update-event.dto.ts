import { HonoreeRole } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';

export class EventHonoreeDto {
  @IsEnum(HonoreeRole, {
    message:
      'Rol inválido (usa BRIDE_PARENT, GROOM_PARENT, WITNESS o GODPARENT)',
  })
  role!: HonoreeRole;

  @IsString()
  @IsNotEmpty({ message: 'El nombre no puede estar vacío' })
  @MaxLength(120)
  fullName!: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  label?: string | null;
}

export class UpdateEventDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  coupleNames?: string;

  @IsOptional()
  @IsString()
  @MaxLength(600)
  welcomeMessage?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  storyText?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  giftInfo?: string | null;

  @IsOptional()
  @IsISO8601({}, { message: 'La fecha del evento debe ser ISO-8601 válida' })
  eventDate?: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  venueName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(250)
  venueAddress?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  mapUrl?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  dressCode?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(240)
  dressCodeNote?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(400)
  quoteText?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  quoteAuthor?: string | null;

  @IsOptional()
  @IsBoolean()
  hasSeparateReception?: boolean;

  @IsOptional()
  @IsISO8601(
    {},
    { message: 'La fecha y hora de recepción debe ser ISO-8601 válida' },
  )
  receptionDate?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  receptionVenueName?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(250)
  receptionVenueAddress?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  receptionMapUrl?: string | null;

  @IsOptional()
  @IsIn(
    [
      'champagne',
      'olive',
      'blush',
      'midnight-gold',
      'royal-blue',
      'royal-botanical',
    ],
    {
      message:
        'Tema inválido (usa champagne, olive, blush, midnight-gold, royal-blue o royal-botanical)',
    },
  )
  themePreset?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  whatsappNumber?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  googleSheetId?: string | null;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsBoolean()
  requiresToken?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  backgroundMusicTitle?: string | null;

  @IsOptional()
  @IsBoolean()
  showMusicTitle?: boolean;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(40, {
    message: 'Se permiten hasta 40 nombres entre padres, testigos y padrinos',
  })
  @ValidateNested({ each: true })
  @Type(() => EventHonoreeDto)
  honorees?: EventHonoreeDto[];
}
