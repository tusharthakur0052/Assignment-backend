import { InjectQueue } from '@nestjs/bullmq';
import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Queue } from 'bullmq';
import { FindOptionsWhere, Repository } from 'typeorm';
import {
  DEFAULT_REPORT_JOB_ATTEMPTS,
  DEFAULT_REPORT_JOB_BACKOFF_MS,
  GENERATE_REPORT_JOB,
  REPORTS_QUEUE,
} from '../queue/queue.constants';
import { CreateReportDto } from './dto/create-report.dto';
import { QueryReportsDto } from './dto/query-reports.dto';
import type { GenerateReportJobData } from './processors/reports.processor';
import { Report, ReportFormat, ReportStatus } from './reports.entity';
import { StorageProvider } from './storage/storage-provider.abstract';

export interface CreateReportResponse {
  id: string;
  name: string;
  format: ReportFormat;
  status: ReportStatus;
  message: string;
}

export interface PaginatedReportsResponse {
  data: Report[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface DownloadableReportFile {
  buffer: Buffer;
  fileName: string;
  mimeType: string;
}

@Injectable()
export class ReportsService {
  private readonly logger = new Logger(ReportsService.name);

  constructor(
    @InjectRepository(Report)
    private readonly reportsRepository: Repository<Report>,
    private readonly configService: ConfigService,
    private readonly storageProvider: StorageProvider,
    @InjectQueue(REPORTS_QUEUE)
    private readonly reportsQueue: Queue<GenerateReportJobData>,
  ) {}

  async create(dto: CreateReportDto): Promise<CreateReportResponse> {
    const storageType = this.configService
      .get<string>('STORAGE_TYPE', 'local')
      .toUpperCase();

    const report = this.reportsRepository.create({
      name: dto.name.trim(),
      format: dto.format,
      status: ReportStatus.PENDING,
      storageType,
      filters: dto.filters ?? null,
    });

    const saved = await this.reportsRepository.save(report);

    try {
      await this.reportsQueue.add(
        GENERATE_REPORT_JOB,
        { reportId: saved.id },
        {
          jobId: saved.id,
          attempts: DEFAULT_REPORT_JOB_ATTEMPTS,
          backoff: {
            type: 'exponential',
            delay: DEFAULT_REPORT_JOB_BACKOFF_MS,
          },
          removeOnComplete: 100,
          removeOnFail: 100,
        },
      );
      this.logger.log(`Enqueued report generation job for "${saved.id}".`);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Failed to enqueue report job';
      saved.status = ReportStatus.FAILED;
      saved.errorMessage = message;
      await this.reportsRepository.save(saved);
      this.logger.error(
        `Failed to enqueue job for report "${saved.id}": ${message}`,
      );
      throw error;
    }

    return {
      id: saved.id,
      name: saved.name,
      format: saved.format,
      status: saved.status,
      message: 'Report generation has been queued.',
    };
  }

  async findAll(query: QueryReportsDto): Promise<PaginatedReportsResponse> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const where: FindOptionsWhere<Report> = {};
    if (query.status) {
      where.status = query.status;
    }
    if (query.format) {
      where.format = query.format;
    }

    const [data, total] = await this.reportsRepository.findAndCount({
      where,
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    };
  }

  async findOne(id: string): Promise<Report> {
    const report = await this.reportsRepository.findOne({ where: { id } });
    if (!report) {
      throw new NotFoundException(`Report with ID "${id}" not found.`);
    }
    return report;
  }

  async getDownloadFile(id: string): Promise<DownloadableReportFile> {
    const report = await this.findOne(id);

    if (report.status !== ReportStatus.COMPLETED) {
      throw new ConflictException(
        `Report "${id}" is not ready for download (current status: ${report.status}).`,
      );
    }

    if (!report.filePath) {
      throw new NotFoundException(
        `Report "${id}" does not have an associated stored file.`,
      );
    }

    const buffer = await this.storageProvider.get(report.filePath);
    const defaultExt = report.format === ReportFormat.PDF ? 'pdf' : 'csv';
    const defaultMime =
      report.format === ReportFormat.PDF
        ? 'application/pdf'
        : 'text/csv; charset=utf-8';
    const safeName =
      report.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'report';

    return {
      buffer,
      fileName: report.fileName ?? `${safeName}.${defaultExt}`,
      mimeType: report.mimeType ?? defaultMime,
    };
  }
}
