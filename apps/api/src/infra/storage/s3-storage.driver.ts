import { HttpStatus, Inject, Injectable } from "@nestjs/common";
import { createHash, createHmac } from "node:crypto";
import { writeFile } from "node:fs/promises";
import type { Readable } from "node:stream";
import { AppError } from "../../common/errors/app-error";
import { ENV } from "../../config/config.module";
import type { Env } from "../../config/env";
import { StorageDriver, type UploadTarget } from "./storage.driver";

function sha256Hex(data: Buffer | string): string {
  return createHash("sha256").update(data).digest("hex");
}

function hmac(key: Buffer | string, data: string): Buffer {
  return createHmac("sha256", key).update(data).digest();
}

function encodeS3Key(key: string): string {
  return key
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

/**
 * S3-compatible object storage driver (Cloudflare R2, MinIO, AWS S3) implemented with
 * native Node crypto AWS Signature V4 + fetch (zero heavy SDK dependencies).
 */
@Injectable()
export class S3StorageDriver extends StorageDriver {
  constructor(@Inject(ENV) private readonly env: Env) {
    super();
  }

  private config() {
    const endpoint = this.env.S3_ENDPOINT?.replace(/\/+$/, "");
    const bucket = this.env.S3_BUCKET;
    const accessKeyId = this.env.S3_ACCESS_KEY_ID;
    const secretAccessKey = this.env.S3_SECRET_ACCESS_KEY;
    if (!endpoint || !bucket || !accessKeyId || !secretAccessKey) {
      throw new Error(
        "STORAGE_DRIVER=s3 requires S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY_ID, and S3_SECRET_ACCESS_KEY"
      );
    }
    return { endpoint, bucket, region: this.env.S3_REGION || "auto", accessKeyId, secretAccessKey };
  }

  createUploadTarget(mediaId: string, _key: string, mime: string): UploadTarget {
    return {
      url: `${this.env.API_PUBLIC_URL.replace(/\/$/, "")}/api/v1/media/${mediaId}/upload`,
      method: "PUT",
      headers: { "Content-Type": mime },
    };
  }

  private async request(method: string, key: string, body?: Buffer, contentType?: string): Promise<Response> {
    const cfg = this.config();
    const cleanKey = key.replace(/^\/+/, "");
    const url = new URL(`${cfg.endpoint}/${cfg.bucket}/${encodeS3Key(cleanKey)}`);
    const now = new Date();
    const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
    const dateStamp = amzDate.slice(0, 8);
    const payloadHash = sha256Hex(body ?? Buffer.alloc(0));

    const headerMap: Record<string, string> = {
      host: url.host,
      "x-amz-content-sha256": payloadHash,
      "x-amz-date": amzDate,
    };
    if (contentType) headerMap["content-type"] = contentType;

    const sortedKeys = Object.keys(headerMap).sort();
    const canonicalHeaders = sortedKeys.map((k) => `${k}:${headerMap[k]}\n`).join("");
    const signedHeaders = sortedKeys.join(";");
    const canonicalRequest = [method, url.pathname, url.search.replace(/^\?/, ""), canonicalHeaders, signedHeaders, payloadHash].join("\n");

    const scope = `${dateStamp}/${cfg.region}/s3/aws4_request`;
    const stringToSign = ["AWS4-HMAC-SHA256", amzDate, scope, sha256Hex(canonicalRequest)].join("\n");

    const kDate = hmac(`AWS4${cfg.secretAccessKey}`, dateStamp);
    const kRegion = hmac(kDate, cfg.region);
    const kService = hmac(kRegion, "s3");
    const kSigning = hmac(kService, "aws4_request");
    const signature = createHmac("sha256", kSigning).update(stringToSign).digest("hex");

    const headers: Record<string, string> = {
      ...headerMap,
      Authorization: `AWS4-HMAC-SHA256 Credential=${cfg.accessKeyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
    };

    const res = await fetch(url.toString(), {
      method,
      headers,
      body: body ? new Uint8Array(body) : undefined,
    });
    return res;
  }

  async writeStream(key: string, body: Readable, maxBytes: number): Promise<number> {
    const chunks: Buffer[] = [];
    let total = 0;
    for await (const chunk of body) {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as Uint8Array);
      total += buf.length;
      if (total > maxBytes) {
        throw new AppError("FILE_TOO_LARGE", "File is larger than declared", HttpStatus.PAYLOAD_TOO_LARGE);
      }
      chunks.push(buf);
    }
    if (total === 0) return 0;
    const buffer = Buffer.concat(chunks);
    await this.putObject(key, buffer, "application/octet-stream");
    return total;
  }

  async putObject(key: string, body: Buffer, mime: string): Promise<void> {
    const res = await this.request("PUT", key, body, mime);
    if (!res.ok) {
      throw new Error(`S3 PUT ${key} failed with ${res.status}`);
    }
  }

  async downloadToFile(key: string, path: string): Promise<void> {
    const res = await this.request("GET", key);
    if (!res.ok) {
      throw new Error(`S3 GET ${key} failed with ${res.status}`);
    }
    const buf = Buffer.from(await res.arrayBuffer());
    await writeFile(path, buf);
  }

  async exists(key: string): Promise<boolean> {
    const res = await this.request("HEAD", key);
    return res.ok;
  }

  async deleteObjects(keys: string[]): Promise<void> {
    await Promise.all(keys.map((key) => this.request("DELETE", key)));
  }
}
