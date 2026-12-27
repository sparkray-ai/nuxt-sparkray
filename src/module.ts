import { addServerImportsDir, createResolver, defineNuxtModule } from "@nuxt/kit";
import { defu } from "defu";

export interface SparkRayModuleOptions {
  /**
   * SparkRay API key (`sk-sr-...`). Stored strictly in server-only `runtimeConfig.sparkrayApiKey`.
   * Defaults to `process.env.NUXT_SPARKRAY_API_KEY || process.env.SPARKRAY_API_KEY || ""`.
   */
  apiKey?: string;
  /**
   * SparkRay API origin. Defaults to `https://api.sparkray.ai`.
   */
  apiBaseUrl?: string;
  /**
   * Origin for service status probes. Defaults to `apiBaseUrl`.
   */
  serviceBaseUrl?: string;
  /**
   * Per-request timeout in milliseconds (1–120000, SDK default 30000).
   */
  timeoutMs?: number;
  /**
   * Object-storage upload timeout in milliseconds (1–3600000, SDK default 600000).
   */
  uploadTimeoutMs?: number;
  /**
   * Automatic retries per API call (0–5, SDK default 2).
   */
  maxRetries?: number;
}

export interface SparkRayRuntimeConfig {
  apiBaseUrl: string;
  serviceBaseUrl?: string;
  timeoutMs?: number;
  uploadTimeoutMs?: number;
  maxRetries?: number;
}

export type ModuleOptions = SparkRayModuleOptions;

declare module "@nuxt/schema" {
  interface RuntimeConfig {
    sparkrayApiKey: string;
    sparkray: SparkRayRuntimeConfig;
  }
}

export default defineNuxtModule<SparkRayModuleOptions>({
  meta: {
    name: "nuxt-sparkray",
    configKey: "sparkray",
    compatibility: {
      nuxt: ">=3.13.0",
    },
  },
  defaults: {
    apiBaseUrl: "https://api.sparkray.ai",
  },
  setup(options, nuxt) {
    const resolver = createResolver(import.meta.url);

    // Server-only runtimeConfig: never copy API keys into runtimeConfig.public.
    const runtimeConfig = nuxt.options.runtimeConfig as Record<string, unknown>;
    const existingApiKey =
      typeof runtimeConfig.sparkrayApiKey === "string" ? runtimeConfig.sparkrayApiKey : "";
    const resolvedApiKey =
      existingApiKey ||
      options.apiKey ||
      process.env.NUXT_SPARKRAY_API_KEY ||
      process.env.SPARKRAY_API_KEY ||
      "";

    runtimeConfig.sparkrayApiKey = resolvedApiKey;

    const existingSparkRay =
      typeof runtimeConfig.sparkray === "object" && runtimeConfig.sparkray !== null
        ? (runtimeConfig.sparkray as Partial<SparkRayRuntimeConfig>)
        : {};

    const defaultsConfig: SparkRayRuntimeConfig = {
      apiBaseUrl: options.apiBaseUrl || process.env.SPARKRAY_API_BASE_URL || "https://api.sparkray.ai",
      ...(options.serviceBaseUrl ? { serviceBaseUrl: options.serviceBaseUrl } : {}),
      ...(options.timeoutMs !== undefined ? { timeoutMs: options.timeoutMs } : {}),
      ...(options.uploadTimeoutMs !== undefined
        ? { uploadTimeoutMs: options.uploadTimeoutMs }
        : {}),
      ...(options.maxRetries !== undefined ? { maxRetries: options.maxRetries } : {}),
    };

    runtimeConfig.sparkray = defu(existingSparkRay, defaultsConfig);

    // Auto-import `useSparkRay` and `createSparkRayClient` in Nitro server routes.
    addServerImportsDir(resolver.resolve("./runtime/server/utils"));
  },
});
