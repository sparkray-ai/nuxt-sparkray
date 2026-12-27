import { SparkRayClient, type SparkRayClientOptions } from "@sparkray/sdk";
import type { SparkRayRuntimeConfig } from "../../../module";

export interface SparkRayRuntimeConfigEnvelope {
  sparkrayApiKey?: string;
  sparkray?: Partial<SparkRayRuntimeConfig> & { apiKey?: string };
}

const DEFAULT_API_BASE_URL = "https://api.sparkray.ai";
const clientCache = new Map<string, SparkRayClient>();

function trimNonEmpty(value: string | undefined): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

/**
 * Resolve `SparkRayClientOptions` from Nuxt server `runtimeConfig`, environment fallbacks,
 * and optional per-call overrides.
 */
export function resolveSparkRayClientOptions(
  runtimeConfig: SparkRayRuntimeConfigEnvelope = {},
  overrides: SparkRayClientOptions = {},
): SparkRayClientOptions {
  const nested = runtimeConfig.sparkray ?? {};

  const apiKey =
    trimNonEmpty(overrides.apiKey) ??
    trimNonEmpty(runtimeConfig.sparkrayApiKey) ??
    trimNonEmpty(nested.apiKey) ??
    trimNonEmpty(process.env.NUXT_SPARKRAY_API_KEY) ??
    trimNonEmpty(process.env.SPARKRAY_API_KEY);

  const apiBaseUrl =
    trimNonEmpty(overrides.apiBaseUrl) ??
    trimNonEmpty(nested.apiBaseUrl) ??
    trimNonEmpty(process.env.SPARKRAY_API_BASE_URL) ??
    DEFAULT_API_BASE_URL;

  const serviceBaseUrl =
    trimNonEmpty(overrides.serviceBaseUrl) ??
    trimNonEmpty(nested.serviceBaseUrl) ??
    trimNonEmpty(process.env.SPARKRAY_SERVICE_BASE_URL);

  const timeoutMs = overrides.timeoutMs ?? nested.timeoutMs;
  const uploadTimeoutMs = overrides.uploadTimeoutMs ?? nested.uploadTimeoutMs;
  const maxRetries = overrides.maxRetries ?? nested.maxRetries;

  return {
    ...overrides,
    ...(apiKey !== undefined ? { apiKey } : {}),
    apiBaseUrl,
    ...(serviceBaseUrl !== undefined ? { serviceBaseUrl } : {}),
    ...(timeoutMs !== undefined ? { timeoutMs } : {}),
    ...(uploadTimeoutMs !== undefined ? { uploadTimeoutMs } : {}),
    ...(maxRetries !== undefined ? { maxRetries } : {}),
  };
}

function hasCustomCallbacks(options: SparkRayClientOptions): boolean {
  return Boolean(
    options.fetch ||
      options.now ||
      options.random ||
      options.sleep ||
      options.generateIdempotencyKey ||
      options.onResponse,
  );
}

function cacheKeyFor(options: SparkRayClientOptions): string {
  return JSON.stringify([
    options.apiKey ?? "",
    options.apiBaseUrl ?? "",
    options.serviceBaseUrl ?? "",
    options.timeoutMs ?? null,
    options.uploadTimeoutMs ?? null,
    options.maxRetries ?? null,
    options.retryBaseDelayMs ?? null,
    options.maxRetryDelayMs ?? null,
    options.maxRetryAfterMs ?? null,
  ]);
}

/**
 * Create a new `SparkRayClient` instance directly without sharing the Nitro module cache.
 */
export function createSparkRayClient(options: SparkRayClientOptions = {}): SparkRayClient {
  return new SparkRayClient(options);
}

/**
 * Return a cached `SparkRayClient` for the given server runtime config, or a fresh client when
 * custom function overrides (such as a custom `fetch` or `onResponse`) are passed.
 */
export function getCachedSparkRayClient(
  runtimeConfig: SparkRayRuntimeConfigEnvelope = {},
  overrides: SparkRayClientOptions = {},
): SparkRayClient {
  const resolved = resolveSparkRayClientOptions(runtimeConfig, overrides);

  if (hasCustomCallbacks(resolved)) {
    return new SparkRayClient(resolved);
  }

  const key = cacheKeyFor(resolved);
  const existing = clientCache.get(key);
  if (existing) {
    return existing;
  }

  const created = new SparkRayClient(resolved);
  // Keep cache bounded in long-lived multi-tenant Nitro workers.
  if (clientCache.size >= 32) {
    const oldestKey = clientCache.keys().next().value;
    if (oldestKey !== undefined) {
      clientCache.delete(oldestKey);
    }
  }
  clientCache.set(key, created);
  return created;
}

/** Clear cached clients (intended for tests). */
export function clearSparkRayClientCache(): void {
  clientCache.clear();
}

export { SparkRayClient, type SparkRayClientOptions };
