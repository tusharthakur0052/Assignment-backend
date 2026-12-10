import { BadRequestException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { ReportDataService } from '../data/report-data.service';
import { CsvReportGenerator } from '../generators/csv-report.generator';
import { PdfReportGenerator } from '../generators/pdf-report.generator';
import { ReportFormat } from '../reports.entity';
import {
  REPORT_GENERATOR_FACTORY,
  ReportGeneratorFactory,
  reportGeneratorProviders,
} from './report.providers';

describe('ReportGeneratorProviders & ReportDataService', () => {
  let factory: ReportGeneratorFactory;
  let dataService: ReportDataService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [ReportDataService, ...reportGeneratorProviders],
    }).compile();

    factory = module.get<ReportGeneratorFactory>(REPORT_GENERATOR_FACTORY);
    dataService = module.get<ReportDataService>(ReportDataService);
  });

  it('selects CsvReportGenerator for CSV format', () => {
    const generator = factory(ReportFormat.CSV);
    expect(generator).toBeInstanceOf(CsvReportGenerator);
  });

  it('selects PdfReportGenerator for PDF format', () => {
    const generator = factory(ReportFormat.PDF);
    expect(generator).toBeInstanceOf(PdfReportGenerator);
  });

  it('throws BadRequestException for unsupported format', () => {
    expect(() => factory('XML' as ReportFormat)).toThrow(BadRequestException);
  });

  it('filters sample dataset by startDate and endDate', async () => {
    const all = await dataService.getDataset();
    expect(all.rows.length).toBeGreaterThan(0);

    const filtered = await dataService.getDataset({
      startDate: '2026-02-01',
      endDate: '2026-07-01',
    });
    expect(filtered.rows.length).toBeGreaterThan(0);
    expect(filtered.rows.length).toBeLessThan(all.rows.length);
  });
});
