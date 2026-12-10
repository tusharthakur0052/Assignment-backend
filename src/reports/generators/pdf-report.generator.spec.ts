import { ReportFormat } from '../reports.entity';
import { PdfReportGenerator } from './pdf-report.generator';

describe('PdfReportGenerator', () => {
  let generator: PdfReportGenerator;

  beforeEach(() => {
    generator = new PdfReportGenerator();
  });

  it('generates a valid PDF buffer for representative rows', async () => {
    const result = await generator.generate(
      {
        columns: ['id', 'name', 'department'],
        rows: [
          { id: 1, name: 'Aarav Sharma', department: 'Engineering' },
          { id: 2, name: 'Maya Patel', department: 'Product' },
        ],
      },
      {
        reportId: '11111111-2222-4333-8444-555555555555',
        name: 'Users Report',
        filters: { startDate: '2026-01-01' },
      },
    );

    expect(generator.format).toBe(ReportFormat.PDF);
    expect(result.fileName).toBe('users-report-11111111.pdf');
    expect(result.mimeType).toBe('application/pdf');
    expect(result.extension).toBe('pdf');
    expect(result.buffer.subarray(0, 5).toString('ascii')).toBe('%PDF-');
    expect(result.buffer.length).toBeGreaterThan(500);
  });

  it('generates a valid PDF buffer when dataset has no rows', async () => {
    const result = await generator.generate(
      { columns: ['id', 'name'], rows: [] },
      {
        reportId: 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee',
        name: 'Empty Report',
      },
    );

    expect(result.buffer.subarray(0, 5).toString('ascii')).toBe('%PDF-');
  });
});
