import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { mkdtemp, rm } from 'node:fs/promises';
import * as os from 'node:os';
import * as path from 'node:path';
import { LocalStorageProvider } from './local-storage.provider';

describe('LocalStorageProvider', () => {
  let tempDir: string;
  let provider: LocalStorageProvider;

  beforeEach(async () => {
    tempDir = await mkdtemp(path.join(os.tmpdir(), 'reports-local-storage-'));
    const configService = {
      get: jest.fn().mockReturnValue(tempDir),
    } as unknown as ConfigService;

    provider = new LocalStorageProvider(configService);
  });

  afterEach(async () => {
    await rm(tempDir, { recursive: true, force: true });
  });

  it('saves and retrieves a file from the configured directory', async () => {
    const content = Buffer.from('id,name\n1,Aarav', 'utf-8');

    const storedKey = await provider.save('2026/users-report.csv', content);
    expect(storedKey).toBe('2026/users-report.csv');

    const loaded = await provider.get(storedKey);
    expect(loaded).toEqual(content);
  });

  it('throws NotFoundException when file does not exist', async () => {
    await expect(provider.get('missing-report.csv')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('rejects path traversal keys', async () => {
    await expect(
      provider.save('../outside.txt', Buffer.from('bad')),
    ).rejects.toThrow(BadRequestException);
  });
});
