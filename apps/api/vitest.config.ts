import { defineConfig } from 'vitest/config';

export default defineConfig({
  // The files in test/ share one database, so they can't run at the same time.
  test: { fileParallelism: false },
});
