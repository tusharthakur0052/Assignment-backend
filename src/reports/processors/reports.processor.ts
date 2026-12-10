import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Job } from 'bullmq';
import { Repository } from 'typeorm';
import { REPORTS_QUEUE } from '../../queue/queue.constants';
import { ReportDataService } from '../data/report-data.service';
import {
  REPORT_GENERATOR_FACTORY,
  type ReportGeneratorFactory,
} from '../providers/report.providers';
import { Report, ReportStatus } from '../reports.entity';
import { StorageProvider } from '../storage/storage-provider.abstract';

export interface GenerateReportJobData {
  reportId: string;
}

@Processor(REPORTS_QUEUE)
export class ReportsProcessor extends WorkerHost {
  private readonly logger = new Logger(ReportsProcessor.name);

  constructor(
    @InjectRepository(Report)
    private readonly reportsRepository: Repository<Report>,
    private readonly reportDataService: ReportDataService,
    @Inject(REPORT_GENERATOR_FACTORY)
    private readonly generatorFactory: ReportGeneratorFactory,
    private readonly storageProvider: StorageProvider,
  ) {
    super();
  }

  async process(job: Job<GenerateReportJobData>): Promise<void> {
    const { reportId } = job.data;
    const currentAttempt = job.attemptsMade + 1;
    const maxAttempts = job.opts.attempts ?? 1;

    const report = await this.reportsRepository.findOne({
      where: { id: reportId },
    });

    if (!report) {
      this.logger.warn(
        `Skipping job ${job.id ?? 'unknown'}: report "${reportId}" not found.`,
      );
      return;
    }

    if (report.status === ReportStatus.COMPLETED && report.filePath) {
      this.logger.log(
        `Skipping duplicate job for already completed report "${reportId}".`,
      );
      return;
    }

    this.logger.log(
      `Processing report "${reportId}" (${report.format}), attempt ${currentAttempt}/${maxAttempts}.`,
    );

    report.status = ReportStatus.PROCESSING;
    report.retryCount = currentAttempt;
    report.errorMessage = null;
    await this.reportsRepository.save(report);

    try {
      const dataset = await this.reportDataService.getDataset(report.filters);
      const generator = this.generatorFactory(report.format);
      const generated = await generator.generate(dataset, {
        reportId: report.id,
        name: report.name,
        filters: report.filters,
      });

      const storedPath = await this.storageProvider.save(
        generated.fileName,
        generated.buffer,
        generated.mimeType,
      );

      report.status = ReportStatus.COMPLETED;
      report.storageType = this.storageProvider.storageType;
      report.filePath = storedPath;
      report.fileName = generated.fileName;
      report.mimeType = generated.mimeType;
      report.errorMessage = null;
      report.completedAt = new Date();
      await this.reportsRepository.save(report);

      this.logger.log(
        `Completed report "${reportId}" and saved to ${report.storageType} (${storedPath}).`,
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unknown processing error';
      const retriesExhausted = currentAttempt >= maxAttempts;

      report.retryCount = currentAttempt;
      report.errorMessage = message;
      if (retriesExhausted) {
        report.status = ReportStatus.FAILED;
      }

      await this.reportsRepository.save(report);

      this.logger.error(
        `Failed processing report "${reportId}" on attempt ${currentAttempt}/${maxAttempts}: ${message}`,
      );

      throw error;
    }
  }
}
