import { afterEach, describe, expect, it, vi } from "vitest";
import type { Nuxt } from "@nuxt/schema";

const addServerImportsDirMock = vi.fn();

vi.mock("@nuxt/kit", async () => {
  const actual = await vi.importActual<typeof import("@nuxt/kit")>("@nuxt/kit");
  return {
    ...actual,
    addServerImportsDir: (...args: unknown[]) => addServerImportsDirMock(...args),
  };
});

import sparkrayModule from "../src/module";

function createFakeNuxt(
  runtimeConfig: Record<string, unknown> = { public: {} },
  version = "4.0.0",
): Nuxt {
  return {
    _version: version,
    options: {
      runtimeConfig,
      _installedModules: [],
      modules: [],
    },
    hooks: {
      hook: vi.fn(),
      callHook: vi.fn(),
    },
    hook: vi.fn(),
    callHook: vi.fn(),
  } as unknown as Nuxt;
}

describe("nuxt-sparkray module", () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    addServerImportsDirMock.mockClear();
    process.env = { ...originalEnv };
  });

  it("exposes expected Nuxt 3/4 module metadata", async () => {
    const meta = await sparkrayModule.getMeta?.();
    expect(meta).toMatchObject({
      name: "nuxt-sparkray",
      configKey: "sparkray",
      compatibility: {
        nuxt: ">=3.13.0",
      },
    });
  });

  it("stores API key strictly in server runtimeConfig and never exposes it in runtimeConfig.public", async () => {
    delete process.env.NUXT_SPARKRAY_API_KEY;
    delete process.env.SPARKRAY_API_KEY;

    const nuxt = createFakeNuxt({ public: { existingPublicKey: "ok" } });
    await sparkrayModule(
      {
        apiKey: "sk-sr-test-module-key",
        apiBaseUrl: "https://api.sparkray.ai",
        timeoutMs: 15_000,
        maxRetries: 1,
      },
      nuxt,
    );

    const rc = nuxt.options.runtimeConfig as Record<string, unknown>;
    expect(rc.sparkrayApiKey).toBe("sk-sr-test-module-key");
    expect(rc.sparkray).toEqual({
      apiBaseUrl: "https://api.sparkray.ai",
      timeoutMs: 15_000,
      maxRetries: 1,
    });
    expect(rc.public).toEqual({ existingPublicKey: "ok" });
    expect(JSON.stringify(rc.public)).not.toContain("sk-sr-");
    expect(addServerImportsDirMock).toHaveBeenCalledTimes(1);
    expect(String(addServerImportsDirMock.mock.calls[0]?.[0])).toMatch(
      /runtime\/server\/utils$/,
    );
  });

  it("falls back to NUXT_SPARKRAY_API_KEY then SPARKRAY_API_KEY", async () => {
    process.env.SPARKRAY_API_KEY = "sk-sr-from-generic-env";
    delete process.env.NUXT_SPARKRAY_API_KEY;

    const nuxt1 = createFakeNuxt({ public: {} });
    await sparkrayModule({}, nuxt1);
    expect((nuxt1.options.runtimeConfig as Record<string, unknown>).sparkrayApiKey).toBe(
      "sk-sr-from-generic-env",
    );

    process.env.NUXT_SPARKRAY_API_KEY = "sk-sr-from-nuxt-env";
    const nuxt2 = createFakeNuxt({ public: {} });
    await sparkrayModule({}, nuxt2);
    expect((nuxt2.options.runtimeConfig as Record<string, unknown>).sparkrayApiKey).toBe(
      "sk-sr-from-nuxt-env",
    );
  });

  it("preserves existing runtimeConfig.sparkrayApiKey and runtimeConfig.sparkray values", async () => {
    const nuxt = createFakeNuxt({
      public: {},
      sparkrayApiKey: "sk-sr-from-runtime-config",
      sparkray: {
        apiBaseUrl: "https://custom.sparkray.test",
      },
    });

    await sparkrayModule(
      {
        apiKey: "sk-sr-from-options",
        apiBaseUrl: "https://api.sparkray.ai",
        maxRetries: 3,
      },
      nuxt,
    );

    const rc = nuxt.options.runtimeConfig as Record<string, unknown>;
    expect(rc.sparkrayApiKey).toBe("sk-sr-from-runtime-config");
    expect(rc.sparkray).toEqual({
      apiBaseUrl: "https://custom.sparkray.test",
      maxRetries: 3,
    });
  });

  it("works cleanly on Nuxt 3.13+ as well as Nuxt 4", async () => {
    const nuxt3 = createFakeNuxt({ public: {} }, "3.13.0");
    await sparkrayModule({ apiKey: "sk-sr-nuxt3" }, nuxt3);
    expect((nuxt3.options.runtimeConfig as Record<string, unknown>).sparkrayApiKey).toBe(
      "sk-sr-nuxt3",
    );
  });
});
