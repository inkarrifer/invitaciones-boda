import {
  IsBoolean,
  IsIn,
  IsISO8601,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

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
  @IsIn(['champagne', 'olive', 'blush', 'midnight-gold', 'royal-blue'], {
    message:
      'Tema inválido (usa champagne, olive, blush, midnight-gold o royal-blue)',
  })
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
}
