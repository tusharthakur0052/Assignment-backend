import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import * as path from 'node:path';
import { StorageProvider } from './storage-provider.abstract';

@Injectable()
export class LocalStorageProvider extends StorageProvider {
  readonly storageType = 'LOCAL' as const;
  private readonly baseDir: string;

  constructor(private readonly configService: ConfigService) {
    super();
    const configuredPath = this.configService.get<string>(
      'LOCAL_STORAGE_PATH',
      './storage/reports',
    );
    this.baseDir = path.resolve(configuredPath);
  }

  async save(key: string, buffer: Buffer): Promise<string> {
    const resolvedPath = this.resolveSafePath(key);
    await mkdir(path.dirname(resolvedPath), { recursive: true });
    await writeFile(resolvedPath, buffer);
    return this.normalizeKey(key);
  }

  async get(key: string): Promise<Buffer> {
    const resolvedPath = this.resolveSafePath(key);
    try {
      return await readFile(resolvedPath);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        throw new NotFoundException(`Report file "${key}" was not found.`);
      }
      throw error;
    }
  }

  private normalizeKey(key: string): string {
    return key.replace(/^\/+/, '');
  }

  private resolveSafePath(key: string): string {
    const normalizedKey = this.normalizeKey(key);
    if (!normalizedKey) {
      throw new BadRequestException('Storage key must not be empty.');
    }

    const resolved = path.resolve(this.baseDir, normalizedKey);
    const basePrefix = this.baseDir.endsWith(path.sep)
      ? this.baseDir
      : `${this.baseDir}${path.sep}`;

    if (!resolved.startsWith(basePrefix)) {
      throw new BadRequestException('Invalid storage key.');
    }

    return resolved;
  }
}
