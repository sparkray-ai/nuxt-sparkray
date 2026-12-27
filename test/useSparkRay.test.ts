import { afterEach, describe, expect, it, vi } from "vitest";
import { SparkRayClient } from "@sparkray/sdk";
import {
  clearSparkRayClientCache,
  createSparkRayClient,
  getCachedSparkRayClient,
  resolveSparkRayClientOptions,
} from "../src/runtime/server/utils/client";

const useRuntimeConfigMock = vi.fn();

vi.mock("#imports", () => ({
  useRuntimeConfig: (...args: unknown[]) => useRuntimeConfigMock(...args),
}));

import { useSparkRay } from "../src/runtime/server/utils/useSparkRay";

describe("SparkRay Nitro server utilities", () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    clearSparkRayClientCache();
    useRuntimeConfigMock.mockReset();
    process.env = { ...originalEnv };
  });

  it("resolves options with override > runtimeConfig > env > default precedence", () => {
    process.env.SPARKRAY_API_KEY = "sk-sr-env";
    process.env.SPARKRAY_API_BASE_URL = "https://env.sparkray.test";

    const fromRuntime = resolveSparkRayClientOptions({
      sparkrayApiKey: "sk-sr-runtime",
      sparkray: {
        apiBaseUrl: "https://runtime.sparkray.test",
        timeoutMs: 25_000,
        maxRetries: 1,
      },
    });
    expect(fromRuntime).toEqual({
      apiKey: "sk-sr-runtime",
      apiBaseUrl: "https://runtime.sparkray.test",
      timeoutMs: 25_000,
      maxRetries: 1,
    });

    const withOverride = resolveSparkRayClientOptions(
      { sparkrayApiKey: "sk-sr-runtime" },
      { apiKey: "sk-sr-override", timeoutMs: 5_000 },
    );
    expect(withOverride).toEqual({
      apiKey: "sk-sr-override",
      apiBaseUrl: "https://env.sparkray.test",
      timeoutMs: 5_000,
    });
  });

  it("caches clients by resolved runtimeConfig and bypasses cache for custom callbacks", () => {
    const config = {
      sparkrayApiKey: "sk-sr-cache-test",
      sparkray: { apiBaseUrl: "https://api.sparkray.ai" },
    };

    const a = getCachedSparkRayClient(config);
    const b = getCachedSparkRayClient(config);
    const c = getCachedSparkRayClient(config, { maxRetries: 0 });
    const d = getCachedSparkRayClient(config, {
      fetch: vi.fn() as unknown as typeof fetch,
    });

    expect(a).toBeInstanceOf(SparkRayClient);
    expect(a).toBe(b);
    expect(c).not.toBe(a);
    expect(d).not.toBe(a);
  });

  it("wires useSparkRay(event) to Nuxt runtimeConfig and executes SDK requests with Bearer auth", async () => {
    useRuntimeConfigMock.mockReturnValue({
      sparkrayApiKey: "sk-sr-live-mock-key",
      sparkray: {
        apiBaseUrl: "https://api.sparkray.ai",
        maxRetries: 0,
      },
    });

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      expect(String(input)).toContain("https://api.sparkray.ai/v1/models");
      const headers = new Headers(init?.headers);
      expect(headers.get("authorization")).toBe("Bearer sk-sr-live-mock-key");
      return new Response(
        JSON.stringify({ object: "list", data: [{ id: "openai/gpt-6.2-sol/chat" }] }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    });

    const fakeEvent = { path: "/api/models" } as unknown as Parameters<typeof useSparkRay>[0];
    const client = useSparkRay(fakeEvent, {
      fetch: fetchMock as unknown as typeof fetch,
    });

    expect(useRuntimeConfigMock).toHaveBeenCalledWith(fakeEvent);
    const models = await client.listModelIds();
    expect(models.data[0]?.id).toBe("openai/gpt-6.2-sol/chat");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("creates independent SparkRayClient instances via createSparkRayClient", () => {
    const c1 = createSparkRayClient({ apiKey: "sk-sr-one" });
    const c2 = createSparkRayClient({ apiKey: "sk-sr-one" });
    expect(c1).toBeInstanceOf(SparkRayClient);
    expect(c1).not.toBe(c2);
  });
});
