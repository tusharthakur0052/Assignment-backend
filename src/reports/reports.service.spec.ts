import { getQueueToken } from '@nestjs/bullmq';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import {
  DEFAULT_REPORT_JOB_ATTEMPTS,
  DEFAULT_REPORT_JOB_BACKOFF_MS,
  GENERATE_REPORT_JOB,
  REPORTS_QUEUE,
} from '../queue/queue.constants';
import { Report, ReportFormat, ReportStatus } from './reports.entity';
import { ReportsService } from './reports.service';
import { StorageProvider } from './storage/storage-provider.abstract';

describe('ReportsService', () => {
  let service: ReportsService;
  const createMock = jest.fn();
  const saveMock = jest.fn();
  const findAndCountMock = jest.fn();
  const findOneMock = jest.fn();
  const storageGetMock = jest.fn();
  const queueAddMock = jest.fn();

  const mockReport = (overrides: Partial<Report> = {}): Report => ({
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
    filters: { startDate: '2026-01-01' },
    createdAt: new Date('2026-12-10T10:00:00Z'),
    updatedAt: new Date('2026-12-10T10:00:00Z'),
    completedAt: null,
    ...overrides,
  });

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReportsService,
        {
          provide: getRepositoryToken(Report),
          useValue: {
            create: createMock,
            save: saveMock,
            findAndCount: findAndCountMock,
            findOne: findOneMock,
          },
        },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn().mockReturnValue('local'),
          },
        },
        {
          provide: StorageProvider,
          useValue: {
            storageType: 'LOCAL',
            save: jest.fn(),
            get: storageGetMock,
          },
        },
        {
          provide: getQueueToken(REPORTS_QUEUE),
          useValue: {
            add: queueAddMock,
          },
        },
      ],
    }).compile();

    service = module.get<ReportsService>(ReportsService);
  });

  describe('create', () => {
    it('creates a PENDING report, enqueues a BullMQ job, and returns accepted metadata', async () => {
      const entity = mockReport();
      createMock.mockReturnValue(entity);
      saveMock.mockResolvedValue(entity);
      queueAddMock.mockResolvedValue({ id: entity.id });

      const result = await service.create({
        name: '  Users Report  ',
        format: ReportFormat.CSV,
        filters: { startDate: '2026-01-01' },
      });

      expect(createMock).toHaveBeenCalledWith({
        name: 'Users Report',
        format: ReportFormat.CSV,
        status: ReportStatus.PENDING,
        storageType: 'LOCAL',
        filters: { startDate: '2026-01-01' },
      });
      expect(saveMock).toHaveBeenCalledWith(entity);
      expect(queueAddMock).toHaveBeenCalledWith(
        GENERATE_REPORT_JOB,
        { reportId: entity.id },
        {
          jobId: entity.id,
          attempts: DEFAULT_REPORT_JOB_ATTEMPTS,
          backoff: {
            type: 'exponential',
            delay: DEFAULT_REPORT_JOB_BACKOFF_MS,
          },
          removeOnComplete: 100,
          removeOnFail: 100,
        },
      );
      expect(result).toEqual({
        id: entity.id,
        name: entity.name,
        format: ReportFormat.CSV,
        status: ReportStatus.PENDING,
        message: 'Report generation has been queued.',
      });
    });

    it('marks report FAILED if enqueueing fails', async () => {
      const entity = mockReport();
      createMock.mockReturnValue(entity);
      saveMock.mockResolvedValue(entity);
      queueAddMock.mockRejectedValue(new Error('Redis connection refused'));

      await expect(
        service.create({
          name: 'Users Report',
          format: ReportFormat.CSV,
        }),
      ).rejects.toThrow('Redis connection refused');

      expect(saveMock).toHaveBeenLastCalledWith(
        expect.objectContaining({
          status: ReportStatus.FAILED,
          errorMessage: 'Redis connection refused',
        }),
      );
    });
  });

  describe('findAll', () => {
    it('returns paginated reports ordered newest first', async () => {
      const items = [mockReport()];
      findAndCountMock.mockResolvedValue([items, 1]);

      const result = await service.findAll({
        page: 1,
        limit: 10,
        status: ReportStatus.PENDING,
        format: ReportFormat.CSV,
      });

      expect(findAndCountMock).toHaveBeenCalledWith({
        where: {
          status: ReportStatus.PENDING,
          format: ReportFormat.CSV,
        },
        order: { createdAt: 'DESC' },
        skip: 0,
        take: 10,
      });
      expect(result).toEqual({
        data: items,
        meta: {
          total: 1,
          page: 1,
          limit: 10,
          totalPages: 1,
        },
      });
    });
  });

  describe('findOne', () => {
    it('returns a report when found', async () => {
      const entity = mockReport();
      findOneMock.mockResolvedValue(entity);

      const result = await service.findOne(entity.id);

      expect(result).toEqual(entity);
    });

    it('throws NotFoundException when report does not exist', async () => {
      findOneMock.mockResolvedValue(null);

      await expect(
        service.findOne('22222222-2222-4222-8222-222222222222'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('getDownloadFile', () => {
    it('throws NotFoundException when report does not exist', async () => {
      findOneMock.mockResolvedValue(null);

      await expect(
        service.getDownloadFile('22222222-2222-4222-8222-222222222222'),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws ConflictException when report is not COMPLETED', async () => {
      findOneMock.mockResolvedValue(
        mockReport({ status: ReportStatus.PENDING }),
      );

      await expect(
        service.getDownloadFile('11111111-1111-4111-8111-111111111111'),
      ).rejects.toThrow(ConflictException);
    });

    it('throws NotFoundException when COMPLETED report has no filePath', async () => {
      findOneMock.mockResolvedValue(
        mockReport({
          status: ReportStatus.COMPLETED,
          filePath: null,
          completedAt: new Date('2026-12-10T10:05:00Z'),
        }),
      );

      await expect(
        service.getDownloadFile('11111111-1111-4111-8111-111111111111'),
      ).rejects.toThrow(NotFoundException);
    });

    it('retrieves stored file from StorageProvider when report is COMPLETED', async () => {
      const fileBytes = Buffer.from('id,name\n1,Aarav', 'utf-8');
      storageGetMock.mockResolvedValue(fileBytes);
      findOneMock.mockResolvedValue(
        mockReport({
          status: ReportStatus.COMPLETED,
          filePath: 'users-report-11111111.csv',
          fileName: 'users-report-11111111.csv',
          mimeType: 'text/csv; charset=utf-8',
          completedAt: new Date('2026-12-10T10:05:00Z'),
        }),
      );

      const file = await service.getDownloadFile(
        '11111111-1111-4111-8111-111111111111',
      );

      expect(storageGetMock).toHaveBeenCalledWith('users-report-11111111.csv');
      expect(file.fileName).toBe('users-report-11111111.csv');
      expect(file.mimeType).toBe('text/csv; charset=utf-8');
      expect(file.buffer).toEqual(fileBytes);
    });
  });
});
