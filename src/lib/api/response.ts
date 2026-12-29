import { NextResponse } from "next/server";

export interface ApiErrorBody {
  code: string;
  message: string;
  details?: unknown;
}

export interface ApiEnvelope<T = unknown> {
  ok: boolean;
  data?: T;
  error?: ApiErrorBody;
  meta: {
    version: "v1";
    timestamp: string;
  };
}

export function apiSuccess<T>(data: T, status = 200, headers?: HeadersInit) {
  const body: ApiEnvelope<T> = {
    ok: true,
    data,
    meta: { version: "v1", timestamp: new Date().toISOString() },
  };
  return NextResponse.json(body, { status, headers });
}

export function apiError(
  code: string,
  message: string,
  status = 400,
  details?: unknown,
  headers?: HeadersInit
) {
  const body: ApiEnvelope = {
    ok: false,
    error: { code, message, ...(details ? { details } : {}) },
    meta: { version: "v1", timestamp: new Date().toISOString() },
  };
  return NextResponse.json(body, { status, headers });
}

export function getBearerToken(request: Request): string | null {
  const header = request.headers.get("authorization");
  if (!header) return null;
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  return match ? match[1].trim() : null;
}
