import { Test, TestingModule } from '@nestjs/testing';
import type { Response } from 'express';
import { ReportsController } from './reports.controller';
import { Report, ReportFormat, ReportStatus } from './reports.entity';
import { ReportsService } from './reports.service';

describe('ReportsController', () => {
  let controller: ReportsController;
  let service: jest.Mocked<ReportsService>;

  const sampleId = '11111111-1111-4111-8111-111111111111';

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ReportsController],
      providers: [
        {
          provide: ReportsService,
          useValue: {
            create: jest.fn(),
            findAll: jest.fn(),
            findOne: jest.fn(),
            getDownloadFile: jest.fn(),
          },
        },
      ],
    }).compile();

    controller = module.get<ReportsController>(ReportsController);
    service = module.get(ReportsService);
  });

  it('creates a report via ReportsService', async () => {
    const expected = {
      id: sampleId,
      name: 'Users Report',
      format: ReportFormat.CSV,
      status: ReportStatus.PENDING,
      message: 'Report generation has been queued.',
    };
    service.create.mockResolvedValue(expected);

    const result = await controller.create({
      name: 'Users Report',
      format: ReportFormat.CSV,
    });

    expect(result).toEqual(expected);
  });

  it('lists reports via ReportsService', async () => {
    const expected = {
      data: [],
      meta: { total: 0, page: 1, limit: 20, totalPages: 0 },
    };
    service.findAll.mockResolvedValue(expected);

    const result = await controller.findAll({ page: 1, limit: 20 });

    expect(result).toEqual(expected);
  });

  it('gets a single report by ID', async () => {
    const expected = { id: sampleId } as Report;
    service.findOne.mockResolvedValue(expected);

    const result = await controller.findOne(sampleId);

    expect(result).toEqual(expected);
  });

  it('streams download headers and buffer from ReportsService', async () => {
    const buffer = Buffer.from('placeholder', 'utf-8');
    service.getDownloadFile.mockResolvedValue({
      buffer,
      fileName: 'users-report-placeholder.txt',
      mimeType: 'text/plain; charset=utf-8',
    });

    const setHeaderMock = jest.fn();
    const statusMock = jest.fn().mockReturnThis();
    const sendMock = jest.fn();
    const res = {
      setHeader: setHeaderMock,
      status: statusMock,
      send: sendMock,
    } as unknown as Response;

    await controller.download(sampleId, res);

    expect(setHeaderMock).toHaveBeenCalledWith(
      'Content-Type',
      'text/plain; charset=utf-8',
    );
    expect(setHeaderMock).toHaveBeenCalledWith(
      'Content-Disposition',
      'attachment; filename="users-report-placeholder.txt"',
    );
    expect(statusMock).toHaveBeenCalledWith(200);
    expect(sendMock).toHaveBeenCalledWith(buffer);
  });
});
