import { ReportFormat } from '../reports.entity';
import { CsvReportGenerator } from './csv-report.generator';

describe('CsvReportGenerator', () => {
  let generator: CsvReportGenerator;

  beforeEach(() => {
    generator = new CsvReportGenerator();
  });

  it('generates RFC-4180 CSV with escaped cells and metadata', async () => {
    const result = await generator.generate(
      {
        columns: ['id', 'name', 'notes'],
        rows: [
          { id: 1, name: 'Alice, "Bob"', notes: 'Line 1\nLine 2' },
          { id: 2, name: 'Charlie', notes: null },
        ],
      },
      {
        reportId: '11111111-2222-4333-8444-555555555555',
        name: 'Users Report',
      },
    );

    expect(generator.format).toBe(ReportFormat.CSV);
    expect(result.fileName).toBe('users-report-11111111.csv');
    expect(result.mimeType).toBe('text/csv; charset=utf-8');
    expect(result.extension).toBe('csv');

    const csv = result.buffer.toString('utf-8');
    expect(csv).toBe(
      [
        'id,name,notes',
        '1,"Alice, ""Bob""","Line 1\nLine 2"',
        '2,Charlie,',
      ].join('\r\n'),
    );
  });

  it('handles empty rows by emitting header row only', async () => {
    const result = await generator.generate(
      { columns: ['id', 'email'], rows: [] },
      { reportId: 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee', name: 'Empty' },
    );

    expect(result.buffer.toString('utf-8')).toBe('id,email');
  });
});
