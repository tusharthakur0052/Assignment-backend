import {
  Controller,
  Get,
  HttpStatus,
  Inject,
  OnModuleDestroy,
  Res,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import Redis from 'ioredis';
import { DataSource } from 'typeorm';
import { HealthResponseDto } from './dto/health-response.dto';

export const REDIS_CLIENT = Symbol('REDIS_CLIENT');

export interface HealthResponse {
  status: 'ok' | 'degraded';
  services: {
    postgres: 'up' | 'down';
    redis: 'up' | 'down';
  };
  timestamp: string;
}

@ApiTags('Health')
@Controller('health')
export class HealthController implements OnModuleDestroy {
  constructor(
    @InjectDataSource()
    private readonly dataSource: DataSource,
    @Inject(REDIS_CLIENT)
    private readonly redis: Redis,
  ) {}

  async onModuleDestroy(): Promise<void> {
    await this.redis.quit().catch(() => undefined);
  }

  @Get()
  @ApiOperation({ summary: 'Check API, PostgreSQL, and Redis health' })
  @ApiResponse({
    status: 200,
    description: 'All services are up.',
    type: HealthResponseDto,
  })
  @ApiResponse({
    status: 503,
    description: 'One or more services are down.',
    type: HealthResponseDto,
  })
  async check(@Res() res: Response): Promise<void> {
    const [postgres, redis] = await Promise.all([
      this.checkPostgres(),
      this.checkRedis(),
    ]);

    const allUp = postgres === 'up' && redis === 'up';
    const body: HealthResponse = {
      status: allUp ? 'ok' : 'degraded',
      services: { postgres, redis },
      timestamp: new Date().toISOString(),
    };

    res
      .status(allUp ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE)
      .json(body);
  }

  private async checkPostgres(): Promise<'up' | 'down'> {
    try {
      await this.dataSource.query('SELECT 1');
      return 'up';
    } catch {
      return 'down';
    }
  }

  private async checkRedis(): Promise<'up' | 'down'> {
    try {
      const pong = await this.redis.ping();
      return pong === 'PONG' ? 'up' : 'down';
    } catch {
      return 'down';
    }
  }
}
