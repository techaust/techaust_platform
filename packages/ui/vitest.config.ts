import { defineConfig } from "vitest/config";

// The design system's tests run in Node with Vitest's default file pattern (test/*.test.ts and tokens/contrast.test.ts), as before this file existed.
// code-10 finding 4: the brand, font and wallpaper tests shape text with HarfBuzz and draw PNGs, which can pass Vitest's 5 s default on a loaded machine
// (`pnpm test` runs every package), so each test gets 30 s.
export default defineConfig({
  test: {
    testTimeout: 30_000,
  },
});
