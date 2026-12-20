import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export class ReviewContributionDto {
  @IsIn(['APPROVED', 'REJECTED'], {
    message: 'Estado inválido (usa APPROVED o REJECTED)',
  })
  status!: 'APPROVED' | 'REJECTED';

  @IsOptional()
  @IsString()
  @MaxLength(400)
  reviewNotes?: string | null;
}
