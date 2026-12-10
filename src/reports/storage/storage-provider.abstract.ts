/**
 * Abstract storage contract for persisting and retrieving generated report files.
 * Concrete implementations handle local filesystem or cloud object storage (e.g. AWS S3).
 */
export abstract class StorageProvider {
  abstract readonly storageType: 'LOCAL' | 'S3';

  /**
   * Saves a report file and returns its stored path/key.
   */
  abstract save(key: string, buffer: Buffer, mimeType: string): Promise<string>;

  /**
   * Retrieves a previously saved report file by its stored path/key.
   */
  abstract get(key: string): Promise<Buffer>;
}
