import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

import { rtlSafeClassNames } from '@la-porta/config/eslint';

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  rtlSafeClassNames,
  {
    rules: {
      '@typescript-eslint/consistent-type-imports': 'error',
      // Photos come from two hosts (the storefront and the photo store) and are small
      // previews in a signed-in tool; Next's image optimizer adds nothing here.
      '@next/next/no-img-element': 'off',
    },
  },
  {
    // Browser code takes types only from the server packages.
    files: ['src/components/**/*.{ts,tsx}'],
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          paths: [
            { name: '@la-porta/db', allowTypeImports: true, message: 'Server only.' },
            {
              name: '@la-porta/domain',
              allowTypeImports: true,
              message: 'The package root brings zod and all schemas into the browser bundle.',
            },
          ],
        },
      ],
    },
  },
  globalIgnores([
    '.next/**',
    'out/**',
    'build/**',
    'coverage/**',
    'next-env.d.ts',
    // The Cloudflare Workers build (OpenNext) and Wrangler's local state.
    '.open-next/**',
    '.wrangler/**',
  ]),
]);
