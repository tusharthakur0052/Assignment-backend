import {
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import {
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { S3StorageProvider } from './s3-storage.provider';

describe('S3StorageProvider', () => {
  let sendSpy: jest.SpyInstance;

  afterEach(() => {
    jest.restoreAllMocks();
  });

  const createProvider = (
    bucket = 'test-reports-bucket',
  ): S3StorageProvider => {
    const values: Record<string, string> = {
      AWS_REGION: 'us-east-1',
      AWS_S3_BUCKET: bucket,
    };

    const configService = {
      get: jest.fn((key: string, defaultValue?: string) => {
        return values[key] ?? defaultValue;
      }),
    } as unknown as ConfigService;

    return new S3StorageProvider(configService);
  };

  it('uploads a file using PutObjectCommand and returns normalized key', async () => {
    sendSpy = jest
      .spyOn(S3Client.prototype, 'send')
      .mockResolvedValue({} as never);
    const provider = createProvider();
    const content = Buffer.from('pdf-bytes', 'utf-8');

    const key = await provider.save(
      '/reports/test.pdf',
      content,
      'application/pdf',
    );

    expect(key).toBe('reports/test.pdf');
    expect(sendSpy).toHaveBeenCalledTimes(1);
    const calls = sendSpy.mock.calls as unknown[][];
    const sentCommand = calls[0][0] as PutObjectCommand;
    expect(sentCommand).toBeInstanceOf(PutObjectCommand);
    expect(sentCommand.input).toEqual({
      Bucket: 'test-reports-bucket',
      Key: 'reports/test.pdf',
      Body: content,
      ContentType: 'application/pdf',
    });
  });

  it('retrieves a file using GetObjectCommand', async () => {
    const expected = Buffer.from('csv-content', 'utf-8');
    sendSpy = jest.spyOn(S3Client.prototype, 'send').mockResolvedValue({
      Body: {
        transformToByteArray: jest.fn().mockResolvedValue(expected),
      },
    } as never);

    const provider = createProvider();
    const result = await provider.get('reports/test.csv');

    expect(sendSpy).toHaveBeenCalledTimes(1);
    const calls = sendSpy.mock.calls as unknown[][];
    const sentCommand = calls[0][0] as GetObjectCommand;
    expect(sentCommand).toBeInstanceOf(GetObjectCommand);
    expect(result).toEqual(expected);
  });

  it('throws NotFoundException when S3 reports NoSuchKey', async () => {
    const notFoundErr = new Error('The specified key does not exist.');
    notFoundErr.name = 'NoSuchKey';
    sendSpy = jest
      .spyOn(S3Client.prototype, 'send')
      .mockRejectedValue(notFoundErr as never);

    const provider = createProvider();

    await expect(provider.get('missing.csv')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('throws InternalServerErrorException when AWS_S3_BUCKET is missing', async () => {
    const provider = createProvider('');

    await expect(
      provider.save('test.csv', Buffer.from('a'), 'text/csv'),
    ).rejects.toThrow(InternalServerErrorException);
  });
});
