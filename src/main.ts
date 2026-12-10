import { Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
// eslint-disable-next-line @typescript-eslint/no-require-imports
import morgan = require('morgan');
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);
  const logger = new Logger('HTTP');

  const nodeEnv = configService.get<string>('NODE_ENV', 'development');
  const morganFormat = nodeEnv === 'production' ? 'combined' : 'dev';

  app.use(
    morgan(morganFormat, {
      stream: {
        write: (message: string) => {
          logger.log(message.trim());
        },
      },
    }),
  );

  app.enableCors({
    origin: configService.get<string>('CORS_ORIGIN', 'http://localhost:3000'),
    credentials: true,
  });

  app.useGlobalFilters(new HttpExceptionFilter());

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Background Report Generation API')
    .setDescription(
      'REST API for requesting, monitoring, and downloading asynchronously generated CSV and PDF reports.',
    )
    .setVersion('1.0')
    .addTag('Health', 'Service and infrastructure health checks')
    .addTag('Reports', 'Report creation, listing, status, and download')
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document);

  const port = Number(configService.get<string>('PORT', '3001'));
  await app.listen(port);
}
void bootstrap();
