import { mkdir, writeFile, copyFile } from "node:fs/promises";
import path from "node:path";
import { createReadStream } from "node:fs";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { env } from "../../config/env";

export interface Storage {
  put(key: string, body: Buffer, contentType: string): Promise<{ key: string; url: string }>;
  putFile(key: string, filePath: string, contentType: string): Promise<{ key: string; url: string }>;
  publicUrl(key: string): string;
}

/** Relative to the backend working directory (dev scripts and Docker both run from backend/). */
export const LOCAL_STORAGE_DIR = path.resolve(process.cwd(), "storage");

class LocalStorage implements Storage {
  publicUrl(key: string) {
    return `${env.PUBLIC_API_URL}/files/${key}`;
  }
  async put(key: string, body: Buffer) {
    const dest = path.join(LOCAL_STORAGE_DIR, key);
    await mkdir(path.dirname(dest), { recursive: true });
    await writeFile(dest, body);
    return { key, url: this.publicUrl(key) };
  }
  async putFile(key: string, filePath: string) {
    const dest = path.join(LOCAL_STORAGE_DIR, key);
    await mkdir(path.dirname(dest), { recursive: true });
    await copyFile(filePath, dest);
    return { key, url: this.publicUrl(key) };
  }
}

/** Cloudflare R2 or any S3-compatible bucket. Bucket must be publicly readable via S3_PUBLIC_BASE_URL. */
class S3Storage implements Storage {
  private client = new S3Client({
    region: env.S3_REGION,
    endpoint: env.S3_ENDPOINT || undefined,
    credentials: { accessKeyId: env.S3_ACCESS_KEY_ID ?? "", secretAccessKey: env.S3_SECRET_ACCESS_KEY ?? "" },
  });
  publicUrl(key: string) {
    return `${env.S3_PUBLIC_BASE_URL?.replace(/\/$/, "")}/${key}`;
  }
  async put(key: string, body: Buffer, contentType: string) {
    await this.client.send(new PutObjectCommand({ Bucket: env.S3_BUCKET, Key: key, Body: body, ContentType: contentType }));
    return { key, url: this.publicUrl(key) };
  }
  async putFile(key: string, filePath: string, contentType: string) {
    await this.client.send(
      new PutObjectCommand({ Bucket: env.S3_BUCKET, Key: key, Body: createReadStream(filePath), ContentType: contentType }),
    );
    return { key, url: this.publicUrl(key) };
  }
}

export const storage: Storage = env.STORAGE_DRIVER === "s3" ? new S3Storage() : new LocalStorage();
