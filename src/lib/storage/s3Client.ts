import crypto from "crypto";

/**
 * Zero-dependency S3-compatible AWS Signature V4 client.
 * Works natively with Cloudflare R2, Backblaze B2 (S3 API), AWS S3, Wasabi, and MinIO.
 * Designed to keep Vercel lightweight — zero large files ever pass through Next.js.
 */

export interface S3StorageConfig {
  provider: "r2" | "b2" | "s3";
  endpoint: string; // e.g. https://<account_id>.r2.cloudflarestorage.com or https://s3.us-west-004.backblazeb2.com
  region: string; // "auto" for R2, "us-west-004" for B2
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  publicBaseUrl: string; // e.g. https://cdn.hivemodded.ge (no trailing slash)
}

export function getS3StorageConfig(): S3StorageConfig | null {
  const endpoint = (process.env.MODPACK_S3_ENDPOINT || "").trim().replace(/\/+$/, "");
  const bucket = (process.env.MODPACK_S3_BUCKET || "").trim();
  const accessKeyId = (process.env.MODPACK_S3_ACCESS_KEY_ID || "").trim();
  const secretAccessKey = (process.env.MODPACK_S3_SECRET_ACCESS_KEY || "").trim();
  const publicBaseUrl = (process.env.MODPACK_PUBLIC_BASE_URL || "").trim().replace(/\/+$/, "");
  const region = (process.env.MODPACK_S3_REGION || "auto").trim();
  const rawProvider = (process.env.MODPACK_STORAGE_PROVIDER || "r2").trim().toLowerCase();
  const provider: "r2" | "b2" | "s3" =
    rawProvider === "b2" ? "b2" : rawProvider === "s3" ? "s3" : "r2";

  if (!endpoint || !bucket || !accessKeyId || !secretAccessKey || !publicBaseUrl) {
    return null;
  }

  return { provider, endpoint, region, bucket, accessKeyId, secretAccessKey, publicBaseUrl };
}

export function isExternalStorageConfigured(): boolean {
  return getS3StorageConfig() !== null;
}

function sha256Hex(data: string | Buffer): string {
  return crypto.createHash("sha256").update(data).digest("hex");
}

function hmacSha256(key: string | Buffer, data: string): Buffer {
  return crypto.createHmac("sha256", key).update(data).digest();
}

function encodeRfc3986(str: string): string {
  return encodeURIComponent(str).replace(/[!'()*]/g, (c) =>
    `%${c.charCodeAt(0).toString(16).toUpperCase()}`
  );
}

function encodeObjectKey(key: string): string {
  return key
    .replace(/^\/+/, "")
    .split("/")
    .map((seg) => encodeRfc3986(seg))
    .join("/");
}

function formatAmzDate(date: Date): { amzDate: string; dateStamp: string } {
  const iso = date.toISOString().replace(/[:-]|\.\d{3}/g, "");
  return { amzDate: iso, dateStamp: iso.slice(0, 8) };
}

function deriveSigningKey(secretKey: string, dateStamp: string, region: string, service = "s3"): Buffer {
  const kDate = hmacSha256(`AWS4${secretKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, region);
  const kService = hmacSha256(kRegion, service);
  return hmacSha256(kService, "aws4_request");
}

export function buildPublicObjectUrl(config: S3StorageConfig, key: string): string {
  const cleanKey = key.replace(/^\/+/, "");
  return `${config.publicBaseUrl}/${cleanKey
    .split("/")
    .map((s) => encodeURIComponent(s))
    .join("/")}`;
}

/**
 * Generates a presigned S3 URL for browser direct PUT / UploadPart / GET requests.
 */
export function presignS3Url(params: {
  config: S3StorageConfig;
  method: "PUT" | "GET" | "DELETE";
  key: string;
  expiresInSeconds?: number;
  query?: Record<string, string>;
}): string {
  const { config, method, key, expiresInSeconds = 3600, query = {} } = params;
  const endpointUrl = new URL(config.endpoint);
  const host = endpointUrl.host;
  const canonicalUri = `/${encodeRfc3986(config.bucket)}/${encodeObjectKey(key)}`;
  const { amzDate, dateStamp } = formatAmzDate(new Date());
  const credentialScope = `${dateStamp}/${config.region}/s3/aws4_request`;

  const allQuery: Record<string, string> = {
    ...query,
    "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
    "X-Amz-Credential": `${config.accessKeyId}/${credentialScope}`,
    "X-Amz-Date": amzDate,
    "X-Amz-Expires": String(Math.max(60, Math.min(604800, expiresInSeconds))),
    "X-Amz-SignedHeaders": "host",
  };

  const canonicalQuery = Object.keys(allQuery)
    .sort()
    .map((k) => `${encodeRfc3986(k)}=${encodeRfc3986(allQuery[k])}`)
    .join("&");

  const canonicalHeaders = `host:${host}\n`;
  const canonicalRequest = [
    method,
    canonicalUri,
    canonicalQuery,
    canonicalHeaders,
    "host",
    "UNSIGNED-PAYLOAD",
  ].join("\n");

  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join("\n");

  const signingKey = deriveSigningKey(config.secretAccessKey, dateStamp, config.region, "s3");
  const signature = hmacSha256(signingKey, stringToSign).toString("hex");

  return `${endpointUrl.origin}${canonicalUri}?${canonicalQuery}&X-Amz-Signature=${signature}`;
}

/**
 * Executes a signed S3 REST request from the server (e.g. CreateMultipartUpload, CompleteMultipartUpload, Abort).
 */
async function signedS3Request(params: {
  config: S3StorageConfig;
  method: "POST" | "PUT" | "DELETE" | "HEAD";
  key: string;
  query?: Record<string, string>;
  body?: string | Buffer;
  contentType?: string;
}): Promise<Response> {
  const { config, method, key, query = {}, body = "", contentType } = params;
  const endpointUrl = new URL(config.endpoint);
  const host = endpointUrl.host;
  const canonicalUri = `/${encodeRfc3986(config.bucket)}/${encodeObjectKey(key)}`;
  const { amzDate, dateStamp } = formatAmzDate(new Date());
  const credentialScope = `${dateStamp}/${config.region}/s3/aws4_request`;
  const payloadHash = sha256Hex(body);

  const canonicalQuery = Object.keys(query)
    .sort()
    .map((k) => `${encodeRfc3986(k)}=${encodeRfc3986(query[k])}`)
    .join("&");

  const headersMap: Record<string, string> = {
    host,
    "x-amz-content-sha256": payloadHash,
    "x-amz-date": amzDate,
  };
  if (contentType) {
    headersMap["content-type"] = contentType;
  }

  const sortedHeaderKeys = Object.keys(headersMap).sort();
  const canonicalHeaders = sortedHeaderKeys.map((k) => `${k}:${headersMap[k]}\n`).join("");
  const signedHeaders = sortedHeaderKeys.join(";");

  const canonicalRequest = [
    method,
    canonicalUri,
    canonicalQuery,
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join("\n");

  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join("\n");

  const signingKey = deriveSigningKey(config.secretAccessKey, dateStamp, config.region, "s3");
  const signature = hmacSha256(signingKey, stringToSign).toString("hex");

  const fetchHeaders: Record<string, string> = {
    "x-amz-content-sha256": payloadHash,
    "x-amz-date": amzDate,
    Authorization: `AWS4-HMAC-SHA256 Credential=${config.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
  };
  if (contentType) {
    fetchHeaders["content-type"] = contentType;
  }

  const fullUrl = `${endpointUrl.origin}${canonicalUri}${canonicalQuery ? `?${canonicalQuery}` : ""}`;
  return fetch(fullUrl, {
    method,
    headers: fetchHeaders,
    body: method === "HEAD" || method === "DELETE" ? undefined : (body as BodyInit),
  });
}

export async function createMultipartUpload(
  config: S3StorageConfig,
  key: string,
  contentType = "application/zip"
): Promise<{ uploadId: string; key: string }> {
  const res = await signedS3Request({
    config,
    method: "POST",
    key,
    query: { uploads: "" },
    contentType,
  });

  const text = await res.text();
  if (!res.ok) {
    throw new Error(`Failed to initiate multipart upload (HTTP ${res.status}): ${text.slice(0, 300)}`);
  }

  const match = text.match(/<UploadId>([^<]+)<\/UploadId>/);
  if (!match?.[1]) {
    throw new Error("Storage response did not include an UploadId.");
  }

  return { uploadId: match[1], key };
}

export async function completeMultipartUpload(
  config: S3StorageConfig,
  key: string,
  uploadId: string,
  parts: Array<{ partNumber: number; etag: string }>
): Promise<{ publicUrl: string; key: string }> {
  const sorted = [...parts].sort((a, b) => a.partNumber - b.partNumber);
  const xmlParts = sorted
    .map((p) => {
      const cleanEtag = p.etag.replace(/^"+|"+$/g, "");
      return `<Part><PartNumber>${p.partNumber}</PartNumber><ETag>"${cleanEtag}"</ETag></Part>`;
    })
    .join("");
  const xmlBody = `<?xml version="1.0" encoding="UTF-8"?><CompleteMultipartUpload>${xmlParts}</CompleteMultipartUpload>`;

  const res = await signedS3Request({
    config,
    method: "POST",
    key,
    query: { uploadId },
    body: xmlBody,
    contentType: "application/xml",
  });

  const text = await res.text();
  if (!res.ok) {
    throw new Error(`Failed to complete multipart upload (HTTP ${res.status}): ${text.slice(0, 300)}`);
  }

  return { key, publicUrl: buildPublicObjectUrl(config, key) };
}

export async function abortMultipartUpload(
  config: S3StorageConfig,
  key: string,
  uploadId: string
): Promise<void> {
  await signedS3Request({
    config,
    method: "DELETE",
    key,
    query: { uploadId },
  });
}
