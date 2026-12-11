import { defineConfig } from 'tsup';

export default defineConfig((options) => ({
  entry: ['src/index.ts'],
  format: ['cjs', 'esm'],
  dts: true,
  // In watch mode (`pnpm dev`) keep dist/ between rebuilds: wiping it removes the .d.ts files
  // while the API is compiling against them, and the API fails to start.
  clean: !options.watch,
  sourcemap: true,
  target: 'es2022',
}));
