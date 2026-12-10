import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Job } from 'bullmq';
import { ReportDataService } from '../data/report-data.service';
import { REPORT_GENERATOR_FACTORY } from '../providers/report.providers';
import { Report, ReportFormat, ReportStatus } from '../reports.entity';
import { StorageProvider } from '../storage/storage-provider.abstract';
import { GenerateReportJobData, ReportsProcessor } from './reports.processor';

describe('ReportsProcessor', () => {
  let processor: ReportsProcessor;
  const findOneMock = jest.fn();
  const saveMock = jest.fn();
  const getDatasetMock = jest.fn();
  const generateMock = jest.fn();
  const generatorFactoryMock = jest.fn();
  const storageSaveMock = jest.fn();

  const makeReport = (overrides: Partial<Report> = {}): Report => ({
    id: '11111111-1111-4111-8111-111111111111',
    name: 'Users Report',
    format: ReportFormat.CSV,
    status: ReportStatus.PENDING,
    storageType: 'LOCAL',
    filePath: null,
    fileName: null,
    mimeType: null,
    errorMessage: null,
    retryCount: 0,
    filters: null,
    createdAt: new Date('2026-12-10T10:00:00Z'),
    updatedAt: new Date('2026-12-10T10:00:00Z'),
    completedAt: null,
    ...overrides,
  });

  const makeJob = (
    attemptsMade = 0,
    attempts = 3,
  ): Job<GenerateReportJobData> =>
    ({
      id: '11111111-1111-4111-8111-111111111111',
      data: { reportId: '11111111-1111-4111-8111-111111111111' },
      attemptsMade,
      opts: { attempts },
    }) as unknown as Job<GenerateReportJobData>;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReportsProcessor,
        {
          provide: getRepositoryToken(Report),
          useValue: {
            findOne: findOneMock,
            save: saveMock,
          },
        },
        {
          provide: ReportDataService,
          useValue: {
            getDataset: getDatasetMock,
          },
        },
        {
          provide: REPORT_GENERATOR_FACTORY,
          useValue: generatorFactoryMock,
        },
        {
          provide: StorageProvider,
          useValue: {
            storageType: 'LOCAL',
            save: storageSaveMock,
            get: jest.fn(),
          },
        },
      ],
    }).compile();

    processor = module.get<ReportsProcessor>(ReportsProcessor);
  });

  it('processes a report through PROCESSING to COMPLETED', async () => {
    const report = makeReport();
    const dataset = { columns: ['id'], rows: [{ id: 1 }] };
    const generatedFile = {
      buffer: Buffer.from('id\r\n1', 'utf-8'),
      fileName: 'users-report-11111111.csv',
      mimeType: 'text/csv; charset=utf-8',
      extension: 'csv',
    };

    findOneMock.mockResolvedValue(report);
    saveMock.mockImplementation((entity: Report) => Promise.resolve(entity));
    getDatasetMock.mockResolvedValue(dataset);
    generatorFactoryMock.mockReturnValue({ generate: generateMock });
    generateMock.mockResolvedValue(generatedFile);
    storageSaveMock.mockResolvedValue('users-report-11111111.csv');

    await processor.process(makeJob(0, 3));

    expect(saveMock).toHaveBeenCalledTimes(2);
    expect(report.status).toBe(ReportStatus.COMPLETED);
    expect(report.filePath).toBe('users-report-11111111.csv');
    expect(report.fileName).toBe('users-report-11111111.csv');
    expect(report.mimeType).toBe('text/csv; charset=utf-8');
    expect(report.retryCount).toBe(1);
    expect(report.completedAt).toBeInstanceOf(Date);
  });

  it('skips cleanly when the report record does not exist', async () => {
    findOneMock.mockResolvedValue(null);

    await expect(processor.process(makeJob(0, 3))).resolves.toBeUndefined();
    expect(saveMock).not.toHaveBeenCalled();
    expect(getDatasetMock).not.toHaveBeenCalled();
  });

  it('skips duplicate execution when the report is already COMPLETED', async () => {
    findOneMock.mockResolvedValue(
      makeReport({
        status: ReportStatus.COMPLETED,
        filePath: 'users-report-11111111.csv',
      }),
    );

    await expect(processor.process(makeJob(0, 3))).resolves.toBeUndefined();
    expect(saveMock).not.toHaveBeenCalled();
    expect(getDatasetMock).not.toHaveBeenCalled();
  });

  it('records error without marking FAILED before retries are exhausted', async () => {
    const report = makeReport();
    findOneMock.mockResolvedValue(report);
    saveMock.mockImplementation((entity: Report) => Promise.resolve(entity));
    getDatasetMock.mockRejectedValue(new Error('Temporary storage outage'));

    await expect(processor.process(makeJob(0, 3))).rejects.toThrow(
      'Temporary storage outage',
    );

    expect(report.status).toBe(ReportStatus.PROCESSING);
    expect(report.retryCount).toBe(1);
    expect(report.errorMessage).toBe('Temporary storage outage');
  });

  it('marks report FAILED when all retries are exhausted', async () => {
    const report = makeReport();
    findOneMock.mockResolvedValue(report);
    saveMock.mockImplementation((entity: Report) => Promise.resolve(entity));
    getDatasetMock.mockResolvedValue({ columns: ['id'], rows: [] });
    generatorFactoryMock.mockReturnValue({ generate: generateMock });
    generateMock.mockResolvedValue({
      buffer: Buffer.from('id', 'utf-8'),
      fileName: 'users-report-11111111.csv',
      mimeType: 'text/csv; charset=utf-8',
      extension: 'csv',
    });
    storageSaveMock.mockRejectedValue(new Error('Disk full'));

    await expect(processor.process(makeJob(2, 3))).rejects.toThrow('Disk full');

    expect(report.status).toBe(ReportStatus.FAILED);
    expect(report.retryCount).toBe(3);
    expect(report.errorMessage).toBe('Disk full');
  });
});
