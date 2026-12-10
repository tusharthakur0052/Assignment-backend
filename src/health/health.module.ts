import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { HealthController, REDIS_CLIENT } from './health.controller';

@Module({
  controllers: [HealthController],
  providers: [
    {
      provide: REDIS_CLIENT,
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        return new Redis({
          host: configService.get<string>('REDIS_HOST', 'localhost'),
          port: Number(configService.get<string>('REDIS_PORT', '6379')),
          lazyConnect: true,
          maxRetriesPerRequest: 1,
        });
      },
    },
  ],
})
export class HealthModule {}
