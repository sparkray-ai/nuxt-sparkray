# Contributing to `nuxt-sparkray`

Thank you for contributing to `nuxt-sparkray`.

## Requirements

- Node.js `>= 22.13.0`
- npm `>= 10`

## Local verification

```bash
npm ci
npm run typecheck
npm run prepack
npm test
npm pack --dry-run
```

Never commit API keys (`sk-sr-...`) or expose server-only keys in `runtimeConfig.public`.
