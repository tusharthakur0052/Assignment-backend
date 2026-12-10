import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ReportDataService } from './data/report-data.service';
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
  imports: [TypeOrmModule.forFeature([Report])],
  controllers: [ReportsController],
  providers: [
    ReportsService,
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
