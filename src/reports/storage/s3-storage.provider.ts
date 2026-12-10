import {
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import {
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Readable } from 'node:stream';
import { StorageProvider } from './storage-provider.abstract';

@Injectable()
export class S3StorageProvider extends StorageProvider {
  readonly storageType = 'S3' as const;
  private readonly client: S3Client;
  private readonly bucket: string;

  constructor(private readonly configService: ConfigService) {
    super();

    const region = this.configService.get<string>('AWS_REGION', 'us-east-1');
    this.bucket = this.configService.get<string>('AWS_S3_BUCKET', '');

    const accessKeyId = this.configService.get<string>('AWS_ACCESS_KEY_ID');
    const secretAccessKey = this.configService.get<string>(
      'AWS_SECRET_ACCESS_KEY',
    );
    const endpoint = this.configService.get<string>('AWS_S3_ENDPOINT');

    this.client = new S3Client({
      region,
      ...(endpoint ? { endpoint, forcePathStyle: true } : {}),
      ...(accessKeyId && secretAccessKey
        ? { credentials: { accessKeyId, secretAccessKey } }
        : {}),
    });
  }

  async save(key: string, buffer: Buffer, mimeType: string): Promise<string> {
    this.ensureBucketConfigured();
    const normalizedKey = key.replace(/^\/+/, '');

    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: normalizedKey,
        Body: buffer,
        ContentType: mimeType,
      }),
    );

    return normalizedKey;
  }

  async get(key: string): Promise<Buffer> {
    this.ensureBucketConfigured();
    const normalizedKey = key.replace(/^\/+/, '');

    try {
      const response = await this.client.send(
        new GetObjectCommand({
          Bucket: this.bucket,
          Key: normalizedKey,
        }),
      );

      if (!response.Body) {
        throw new NotFoundException(
          `Report file "${key}" was not found in S3.`,
        );
      }

      return await this.streamToBuffer(response.Body);
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw error;
      }
      const errName = (error as { name?: string }).name;
      if (errName === 'NoSuchKey' || errName === 'NotFound') {
        throw new NotFoundException(
          `Report file "${key}" was not found in S3.`,
        );
      }
      throw error;
    }
  }

  private ensureBucketConfigured(): void {
    if (!this.bucket) {
      throw new InternalServerErrorException(
        'AWS_S3_BUCKET must be configured when STORAGE_TYPE=s3.',
      );
    }
  }

  private async streamToBuffer(body: unknown): Promise<Buffer> {
    if (
      body &&
      typeof (body as { transformToByteArray?: () => Promise<Uint8Array> })
        .transformToByteArray === 'function'
    ) {
      const bytes = await (
        body as { transformToByteArray: () => Promise<Uint8Array> }
      ).transformToByteArray();
      return Buffer.from(bytes);
    }

    if (body instanceof Readable) {
      const chunks: Buffer[] = [];
      for await (const chunk of body) {
        chunks.push(
          Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as Uint8Array),
        );
      }
      return Buffer.concat(chunks);
    }

    throw new InternalServerErrorException(
      'Unsupported S3 response body stream.',
    );
  }
}
