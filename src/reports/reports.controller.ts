import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import {
  ApiOperation,
  ApiParam,
  ApiProduces,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { CreateReportDto } from './dto/create-report.dto';
import { QueryReportsDto } from './dto/query-reports.dto';
import {
  CreateReportResponseDto,
  ErrorResponseDto,
  PaginatedReportsResponseDto,
  ReportResponseDto,
} from './dto/report-response.dto';
import { Report } from './reports.entity';
import {
  CreateReportResponse,
  PaginatedReportsResponse,
  ReportsService,
} from './reports.service';

@ApiTags('Reports')
@Controller('reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Post()
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({ summary: 'Request a new report (queued asynchronously)' })
  @ApiResponse({
    status: 202,
    description: 'Report request accepted and queued.',
    type: CreateReportResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid request payload.',
    type: ErrorResponseDto,
  })
  create(@Body() dto: CreateReportDto): Promise<CreateReportResponse> {
    return this.reportsService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'List reports ordered newest first' })
  @ApiResponse({
    status: 200,
    description: 'Paginated list of reports.',
    type: PaginatedReportsResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid query parameters.',
    type: ErrorResponseDto,
  })
  findAll(@Query() query: QueryReportsDto): Promise<PaginatedReportsResponse> {
    return this.reportsService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get report metadata and current status by ID' })
  @ApiParam({ name: 'id', format: 'uuid', description: 'Report UUID' })
  @ApiResponse({
    status: 200,
    description: 'Report details.',
    type: ReportResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid UUID format.',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 404,
    description: 'Report not found.',
    type: ErrorResponseDto,
  })
  findOne(@Param('id', new ParseUUIDPipe()) id: string): Promise<Report> {
    return this.reportsService.findOne(id);
  }

  @Get(':id/download')
  @ApiOperation({ summary: 'Download a completed report file' })
  @ApiParam({ name: 'id', format: 'uuid', description: 'Report UUID' })
  @ApiProduces('text/csv', 'application/pdf')
  @ApiResponse({
    status: 200,
    description: 'Generated CSV or PDF report file.',
    schema: { type: 'string', format: 'binary' },
  })
  @ApiResponse({
    status: 404,
    description: 'Report or stored file not found.',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 409,
    description: 'Report is not yet COMPLETED.',
    type: ErrorResponseDto,
  })
  async download(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Res() res: Response,
  ): Promise<void> {
    const file = await this.reportsService.getDownloadFile(id);
    res.setHeader('Content-Type', file.mimeType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${file.fileName}"`,
    );
    res.status(HttpStatus.OK).send(file.buffer);
  }
}
