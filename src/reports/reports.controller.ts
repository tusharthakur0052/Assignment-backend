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
import { ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { CreateReportDto } from './dto/create-report.dto';
import { QueryReportsDto } from './dto/query-reports.dto';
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
  })
  @ApiResponse({ status: 400, description: 'Invalid request payload.' })
  create(@Body() dto: CreateReportDto): Promise<CreateReportResponse> {
    return this.reportsService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'List reports ordered newest first' })
  @ApiResponse({ status: 200, description: 'Paginated list of reports.' })
  findAll(@Query() query: QueryReportsDto): Promise<PaginatedReportsResponse> {
    return this.reportsService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get report metadata and current status by ID' })
  @ApiParam({ name: 'id', format: 'uuid', description: 'Report UUID' })
  @ApiResponse({ status: 200, description: 'Report details.' })
  @ApiResponse({ status: 400, description: 'Invalid UUID format.' })
  @ApiResponse({ status: 404, description: 'Report not found.' })
  findOne(@Param('id', new ParseUUIDPipe()) id: string): Promise<Report> {
    return this.reportsService.findOne(id);
  }

  @Get(':id/download')
  @ApiOperation({ summary: 'Download a completed report file' })
  @ApiParam({ name: 'id', format: 'uuid', description: 'Report UUID' })
  @ApiResponse({ status: 200, description: 'Report file stream.' })
  @ApiResponse({ status: 404, description: 'Report not found.' })
  @ApiResponse({
    status: 409,
    description: 'Report is not yet COMPLETED.',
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
