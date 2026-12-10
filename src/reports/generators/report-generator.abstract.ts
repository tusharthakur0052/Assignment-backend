import { ReportFormat } from '../reports.entity';

export type ReportCellValue =
  string | number | boolean | Date | null | undefined;

export type ReportRow = Record<string, ReportCellValue>;

export interface ReportDataset {
  columns: string[];
  rows: ReportRow[];
}

export interface GenerateReportContext {
  reportId: string;
  name: string;
  filters?: Record<string, unknown> | null;
  generatedAt?: Date;
}

export interface GeneratedReportFile {
  buffer: Buffer;
  fileName: string;
  mimeType: string;
  extension: string;
}

/**
 * Common contract for all report format generators (CSV, PDF, etc.).
 * Format-specific serialization logic lives in each concrete subclass.
 */
export abstract class ReportGenerator {
  abstract readonly format: ReportFormat;
  abstract readonly mimeType: string;
  abstract readonly extension: string;

  abstract generate(
    dataset: ReportDataset,
    context: GenerateReportContext,
  ): Promise<GeneratedReportFile>;

  protected buildFileName(name: string, reportId: string): string {
    const slug =
      name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'report';
    const shortId = reportId.slice(0, 8);
    return `${slug}-${shortId}.${this.extension}`;
  }
}
