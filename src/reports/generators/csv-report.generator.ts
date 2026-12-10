import { Injectable } from '@nestjs/common';
import { ReportFormat } from '../reports.entity';
import {
  GeneratedReportFile,
  GenerateReportContext,
  ReportCellValue,
  ReportDataset,
  ReportGenerator,
} from './report-generator.abstract';

@Injectable()
export class CsvReportGenerator extends ReportGenerator {
  readonly format = ReportFormat.CSV;
  readonly mimeType = 'text/csv; charset=utf-8';
  readonly extension = 'csv';

  generate(
    dataset: ReportDataset,
    context: GenerateReportContext,
  ): Promise<GeneratedReportFile> {
    const headerLine = dataset.columns
      .map((col) => this.escapeCell(col))
      .join(',');

    const dataLines = dataset.rows.map((row) =>
      dataset.columns.map((col) => this.escapeCell(row[col])).join(','),
    );

    const csvContent = [headerLine, ...dataLines].join('\r\n');

    return Promise.resolve({
      buffer: Buffer.from(csvContent, 'utf-8'),
      fileName: this.buildFileName(context.name, context.reportId),
      mimeType: this.mimeType,
      extension: this.extension,
    });
  }

  private escapeCell(value: ReportCellValue): string {
    if (value === null || value === undefined) {
      return '';
    }

    const raw = value instanceof Date ? value.toISOString() : String(value);
    if (/[",\r\n]/.test(raw)) {
      return `"${raw.replace(/"/g, '""')}"`;
    }
    return raw;
  }
}
