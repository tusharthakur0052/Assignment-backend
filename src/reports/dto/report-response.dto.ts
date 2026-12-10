import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ReportFormat, ReportStatus } from '../reports.entity';

export class CreateReportResponseDto {
  @ApiProperty({
    format: 'uuid',
    example: '25b8cd75-d008-4c44-b8af-6ef51dc0942e',
  })
  id: string;

  @ApiProperty({ example: 'Users Report' })
  name: string;

  @ApiProperty({ enum: ReportFormat, example: ReportFormat.CSV })
  format: ReportFormat;

  @ApiProperty({ enum: ReportStatus, example: ReportStatus.PENDING })
  status: ReportStatus;

  @ApiProperty({ example: 'Report generation has been queued.' })
  message: string;
}

export class ReportResponseDto {
  @ApiProperty({
    format: 'uuid',
    example: '25b8cd75-d008-4c44-b8af-6ef51dc0942e',
  })
  id: string;

  @ApiProperty({ example: 'Users Report' })
  name: string;

  @ApiProperty({ enum: ReportFormat, example: ReportFormat.CSV })
  format: ReportFormat;

  @ApiProperty({ enum: ReportStatus, example: ReportStatus.COMPLETED })
  status: ReportStatus;

  @ApiProperty({ example: 'LOCAL' })
  storageType: string;

  @ApiPropertyOptional({
    nullable: true,
    example: 'users-report-25b8cd75.csv',
  })
  filePath: string | null;

  @ApiPropertyOptional({
    nullable: true,
    example: 'users-report-25b8cd75.csv',
  })
  fileName: string | null;

  @ApiPropertyOptional({
    nullable: true,
    example: 'text/csv; charset=utf-8',
  })
  mimeType: string | null;

  @ApiPropertyOptional({ nullable: true, example: null })
  errorMessage: string | null;

  @ApiProperty({ example: 1 })
  retryCount: number;

  @ApiPropertyOptional({
    nullable: true,
    example: { startDate: '2026-01-01', endDate: '2026-12-01' },
  })
  filters: Record<string, unknown> | null;

  @ApiProperty({ format: 'date-time' })
  createdAt: Date;

  @ApiProperty({ format: 'date-time' })
  updatedAt: Date;

  @ApiPropertyOptional({ nullable: true, format: 'date-time' })
  completedAt: Date | null;
}

export class PaginationMetaDto {
  @ApiProperty({ example: 1 })
  total: number;

  @ApiProperty({ example: 1 })
  page: number;

  @ApiProperty({ example: 20 })
  limit: number;

  @ApiProperty({ example: 1 })
  totalPages: number;
}

export class PaginatedReportsResponseDto {
  @ApiProperty({ type: [ReportResponseDto] })
  data: ReportResponseDto[];

  @ApiProperty({ type: PaginationMetaDto })
  meta: PaginationMetaDto;
}

export class ErrorResponseDto {
  @ApiProperty({ example: 400 })
  statusCode: number;

  @ApiProperty({ example: 'Bad Request' })
  error: string;

  @ApiProperty({
    oneOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }],
    example: ['name should not be empty'],
  })
  message: string | string[];

  @ApiProperty({ example: '/reports' })
  path: string;

  @ApiProperty({ format: 'date-time' })
  timestamp: string;
}
