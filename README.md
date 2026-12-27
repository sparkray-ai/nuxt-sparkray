# nuxt-sparkray

Official [Nuxt](https://nuxt.com) 3 & 4 module for [SparkRay](https://sparkray.ai) — wraps [`@sparkray/sdk`](https://github.com/sparkray-ai/sparkray-sdk) with a server-side Nitro `useSparkRay()` composable for image, video, audio, and text models priced directly in US dollars, pay as you go.

- **Server-only key handling**: `runtimeConfig.sparkrayApiKey` is strictly server-side and never exposed to `runtimeConfig.public` or browser bundles.
- **Auto-imported Nitro composable**: call `useSparkRay(event)` directly inside `server/api/**` routes.
- **Guarded spend & free quotes**: inherits `@sparkray/sdk` decimal USD quotes (`quoteTask`), `maxCostUsd` spend ceilings (`run`), idempotent retries, streaming, and webhook verification.
- **Nuxt 3 & Nuxt 4 compatible**: supports `nuxt >= 3.13.0` on Node.js `>= 22.13.0`.

## Installation

```bash
npm install nuxt-sparkray
```

Register the module in `nuxt.config.ts`:

```ts
export default defineNuxtConfig({
  modules: ["nuxt-sparkray"],
  sparkray: {
    // Optional: defaults to https://api.sparkray.ai
    apiBaseUrl: "https://api.sparkray.ai",
  },
});
```

Set your API key (created at [sparkray.ai/console/keys](https://sparkray.ai/console/keys)) in your server environment:

```bash
NUXT_SPARKRAY_API_KEY="sk-sr-..."
# or SPARKRAY_API_KEY="sk-sr-..."
```

## Usage in Nitro Server Routes

### List available models (free, read-only)

```ts
// server/api/models.get.ts
export default defineEventHandler(async (event) => {
  const sparkray = useSparkRay(event);
  return await sparkray.listModelIds();
});
```

### Get a free USD quote before running a task

```ts
// server/api/quote.post.ts
import { evaluateQuote } from "@sparkray/sdk";

export default defineEventHandler(async (event) => {
  const body = await readBody<{ model: string; input: Record<string, unknown> }>(event);
  const sparkray = useSparkRay(event);

  const quote = await sparkray.quoteTask({
    model: body.model,
    input: body.input,
  });
  const check = evaluateQuote(quote);

  return {
    estimatedUsd: check.amountUsd,
    worstCaseUsd: check.worstCaseUsd,
    quantity: quote.quantity,
    unit: quote.unit,
  };
});
```

### Run a guarded pay-as-you-go task

```ts
// server/api/generate.post.ts
export default defineEventHandler(async (event) => {
  const body = await readBody<{ model: string; prompt: string }>(event);
  const sparkray = useSparkRay(event);

  const task = await sparkray.run(
    {
      model: body.model,
      input: { prompt: body.prompt },
    },
    {
      maxCostUsd: "0.25",
    },
  );

  return {
    taskId: task.taskId,
    state: task.state,
    costUsd: task.cost,
    output: task.output,
  };
});
```

## Module Options

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `apiKey` | `string` | `NUXT_SPARKRAY_API_KEY` or `SPARKRAY_API_KEY` | SparkRay API key (`sk-sr-...`), stored only in server `runtimeConfig.sparkrayApiKey`. |
| `apiBaseUrl` | `string` | `"https://api.sparkray.ai"` | SparkRay API origin. |
| `serviceBaseUrl` | `string` | `undefined` | Optional override for service status probes. |
| `timeoutMs` | `number` | `30000` | Per-request timeout in ms (`1`–`120000`). |
| `uploadTimeoutMs` | `number` | `600000` | Upload timeout in ms (`1`–`3600000`). |
| `maxRetries` | `number` | `2` | Automatic retries per call (`0`–`5`). |

## Development

```bash
npm install
npm run typecheck
npm run build
npm test
npm pack --dry-run
```

## Links

- Homepage: [https://sparkray.ai](https://sparkray.ai)
- Documentation: [https://sparkray.ai/docs](https://sparkray.ai/docs)
- TypeScript SDK: [https://github.com/sparkray-ai/sparkray-sdk](https://github.com/sparkray-ai/sparkray-sdk)
- Service Status: [https://status.sparkray.ai](https://status.sparkray.ai)

## License

MIT — see [LICENSE](LICENSE).
