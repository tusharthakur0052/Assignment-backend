import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { ReportFormat } from '../reports.entity';

export class CreateReportDto {
  @ApiProperty({
    description: 'Human-readable name for the report',
    example: 'Users Report',
    maxLength: 255,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name: string;

  @ApiProperty({
    description: 'Output file format',
    enum: ReportFormat,
    example: ReportFormat.CSV,
  })
  @IsEnum(ReportFormat)
  format: ReportFormat;

  @ApiPropertyOptional({
    description: 'Optional report filter parameters',
    example: { startDate: '2026-01-01', endDate: '2026-12-01' },
  })
  @IsOptional()
  @IsObject()
  filters?: Record<string, unknown>;
}
