import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { REPORTS_QUEUE } from '../queue/queue.constants';
import { ReportDataService } from './data/report-data.service';
import { ReportsProcessor } from './processors/reports.processor';
import {
  REPORT_GENERATOR_FACTORY,
  reportGeneratorProviders,
  storageProvider,
} from './providers/report.providers';
import { ReportsController } from './reports.controller';
import { Report } from './reports.entity';
import { ReportsService } from './reports.service';
import { StorageProvider } from './storage/storage-provider.abstract';

@Module({
  imports: [
    TypeOrmModule.forFeature([Report]),
    BullModule.registerQueue({ name: REPORTS_QUEUE }),
  ],
  controllers: [ReportsController],
  providers: [
    ReportsService,
    ReportsProcessor,
    ReportDataService,
    ...reportGeneratorProviders,
    storageProvider,
  ],
  exports: [
    ReportsService,
    ReportDataService,
    REPORT_GENERATOR_FACTORY,
    StorageProvider,
  ],
})
export class ReportsModule {}
