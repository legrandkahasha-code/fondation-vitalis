import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: [
      'src/app/modules/landing/**/*.spec.ts',
      'src/app/core/interceptors/is-api-request.spec.ts',
    ],
    environment: 'node',
    globals: true,
  },
});
