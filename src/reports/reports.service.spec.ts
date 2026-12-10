import { ConflictException, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Report, ReportFormat, ReportStatus } from './reports.entity';
import { ReportsService } from './reports.service';

describe('ReportsService', () => {
  let service: ReportsService;
  const createMock = jest.fn();
  const saveMock = jest.fn();
  const findAndCountMock = jest.fn();
  const findOneMock = jest.fn();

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
      ],
    }).compile();

    service = module.get<ReportsService>(ReportsService);
  });

  describe('create', () => {
    it('creates a PENDING report and returns accepted metadata', async () => {
      const entity = mockReport();
      createMock.mockReturnValue(entity);
      saveMock.mockResolvedValue(entity);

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
      expect(result).toEqual({
        id: entity.id,
        name: entity.name,
        format: ReportFormat.CSV,
        status: ReportStatus.PENDING,
        message: 'Report generation has been queued.',
      });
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

    it('returns temporary placeholder file when report is COMPLETED', async () => {
      findOneMock.mockResolvedValue(
        mockReport({
          status: ReportStatus.COMPLETED,
          completedAt: new Date('2026-12-10T10:05:00Z'),
        }),
      );

      const file = await service.getDownloadFile(
        '11111111-1111-4111-8111-111111111111',
      );

      expect(file.fileName).toBe('users-report-placeholder.txt');
      expect(file.mimeType).toBe('text/plain; charset=utf-8');
      expect(file.buffer.toString('utf-8')).toContain(
        'Temporary Phase 2 placeholder',
      );
    });
  });
});
