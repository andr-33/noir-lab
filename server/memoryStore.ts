import crypto from 'node:crypto';
import type { FilterParams } from './bwProcessor.ts';

export interface StoredImageMetadata {
  id: string;
  title: string;
  width: number;
  height: number;
  sizeBytes: number;
  createdAt: string;
  params: FilterParams;
  processedUrl: string;
  originalUrl: string;
}

export interface StoredImageRecord extends StoredImageMetadata {
  processedBuffer: Buffer;
  originalBuffer: Buffer;
}

export interface StorageStats {
  count: number;
  maxItems: number;
  usedBytes: number;
  maxBytes: number;
}

const MAX_STORED_IMAGES = 30;
const MAX_TOTAL_BYTES = 100 * 1024 * 1024; // 100 MB máx. en memoria RAM

export class InMemoryImageStore {
  private readonly items = new Map<string, StoredImageRecord>();
  private readonly maxItems: number;
  private readonly maxBytes: number;
  private currentBytes = 0;

  constructor(maxItems = MAX_STORED_IMAGES, maxBytes = MAX_TOTAL_BYTES) {
    this.maxItems = maxItems;
    this.maxBytes = maxBytes;
  }

  add(input: {
    title: string;
    width: number;
    height: number;
    params: FilterParams;
    processedBuffer: Buffer;
    originalBuffer: Buffer;
  }): StoredImageMetadata {
    const entryBytes = input.processedBuffer.length + input.originalBuffer.length;
    const id = crypto.randomUUID();

    // Evict oldest items (FIFO) if RAM or count limits would be exceeded
    while (
      this.items.size > 0 &&
      (this.items.size >= this.maxItems || this.currentBytes + entryBytes > this.maxBytes)
    ) {
      const oldestKey = this.items.keys().next().value;
      if (!oldestKey) break;
      const oldest = this.items.get(oldestKey);
      this.items.delete(oldestKey);
      if (oldest) {
        this.currentBytes -= oldest.processedBuffer.length + oldest.originalBuffer.length;
      }
    }

    const record: StoredImageRecord = {
      id,
      title: input.title,
      width: input.width,
      height: input.height,
      sizeBytes: input.processedBuffer.length,
      createdAt: new Date().toISOString(),
      params: { ...input.params },
      processedUrl: `/api/images/${id}/processed`,
      originalUrl: `/api/images/${id}/original`,
      processedBuffer: input.processedBuffer,
      originalBuffer: input.originalBuffer,
    };

    this.items.set(id, record);
    this.currentBytes += entryBytes;
    return this.toMetadata(record);
  }

  listMetadata(): StoredImageMetadata[] {
    return Array.from(this.items.values())
      .reverse()
      .map((item) => this.toMetadata(item));
  }

  get(id: string): StoredImageRecord | undefined {
    return this.items.get(id);
  }

  delete(id: string): boolean {
    const existing = this.items.get(id);
    if (!existing) return false;
    this.items.delete(id);
    this.currentBytes -= existing.processedBuffer.length + existing.originalBuffer.length;
    return true;
  }

  clear(): number {
    const count = this.items.size;
    this.items.clear();
    this.currentBytes = 0;
    return count;
  }

  stats(): StorageStats {
    return {
      count: this.items.size,
      maxItems: this.maxItems,
      usedBytes: this.currentBytes,
      maxBytes: this.maxBytes,
    };
  }

  private toMetadata(record: StoredImageRecord): StoredImageMetadata {
    return {
      id: record.id,
      title: record.title,
      width: record.width,
      height: record.height,
      sizeBytes: record.sizeBytes,
      createdAt: record.createdAt,
      params: record.params,
      processedUrl: record.processedUrl,
      originalUrl: record.originalUrl,
    };
  }
}
