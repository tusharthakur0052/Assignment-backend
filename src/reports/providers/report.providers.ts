import 'dotenv/config';
import { BadRequestException, Provider } from '@nestjs/common';
import { CsvReportGenerator } from '../generators/csv-report.generator';
import { PdfReportGenerator } from '../generators/pdf-report.generator';
import { ReportGenerator } from '../generators/report-generator.abstract';
import { ReportFormat } from '../reports.entity';
import { LocalStorageProvider } from '../storage/local-storage.provider';
import { S3StorageProvider } from '../storage/s3-storage.provider';
import { StorageProvider } from '../storage/storage-provider.abstract';

/**
 * Injection token for the dynamic report generator factory.
 * Resolves a concrete {@link ReportGenerator} implementation by {@link ReportFormat}.
 */
export const REPORT_GENERATOR_FACTORY = Symbol('REPORT_GENERATOR_FACTORY');

export type ReportGeneratorFactory = (format: ReportFormat) => ReportGenerator;

export const reportGeneratorProviders: Provider[] = [
  CsvReportGenerator,
  PdfReportGenerator,
  {
    provide: REPORT_GENERATOR_FACTORY,
    inject: [CsvReportGenerator, PdfReportGenerator],
    useFactory: (
      csvGenerator: CsvReportGenerator,
      pdfGenerator: PdfReportGenerator,
    ): ReportGeneratorFactory => {
      const generators = new Map<ReportFormat, ReportGenerator>([
        [csvGenerator.format, csvGenerator],
        [pdfGenerator.format, pdfGenerator],
      ]);

      return (format: ReportFormat): ReportGenerator => {
        const generator = generators.get(format);
        if (!generator) {
          throw new BadRequestException(
            `Unsupported report format: ${String(format)}`,
          );
        }
        return generator;
      };
    },
  },
];

/**
 * Configuration-based StorageProvider selection via NestJS `useClass`.
 * Defaults to {@link LocalStorageProvider} unless `STORAGE_TYPE=s3`.
 */
export const storageProvider: Provider = {
  provide: StorageProvider,
  useClass:
    (process.env.STORAGE_TYPE ?? 'local').toLowerCase() === 's3'
      ? S3StorageProvider
      : LocalStorageProvider,
};
