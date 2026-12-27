import type { H3Event } from "h3";
import type { SparkRayClient, SparkRayClientOptions } from "@sparkray/sdk";
import { useRuntimeConfig } from "#imports";
import {
  getCachedSparkRayClient,
  type SparkRayRuntimeConfigEnvelope,
} from "./client";

/**
 * Return a server-side `SparkRayClient` configured from Nuxt `runtimeConfig.sparkrayApiKey`
 * and `runtimeConfig.sparkray` (with optional per-call overrides).
 *
 * Server-only (Nitro): never expose your SparkRay API key to browser bundles.
 */
export function useSparkRay(
  event?: H3Event,
  overrides: SparkRayClientOptions = {},
): SparkRayClient {
  const runtimeConfig = useRuntimeConfig(event) as SparkRayRuntimeConfigEnvelope;
  return getCachedSparkRayClient(runtimeConfig, overrides);
}
