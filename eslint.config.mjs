import nextConfig from 'eslint-config-next';
import nextCoreWebVitals from 'eslint-config-next/core-web-vitals';
import nextTypeScript from 'eslint-config-next/typescript';
import prettierConfig from 'eslint-config-prettier/flat';

const eslintConfig = [
  ...nextConfig,
  ...nextCoreWebVitals,
  ...nextTypeScript,
  {
    rules: {
      // Product/menu images are user-uploaded URLs of unknown dimensions;
      // plain <img> is intentional until they are migrated to next/image.
      '@next/next/no-img-element': 'off',
      '@typescript-eslint/no-unused-vars': [
        'warn',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrors: 'none' },
      ],
    },
  },
  // No console in app code: server routes log through src/lib/logger.ts, and
  // the browser tells staff and customers what happened with toasts.
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/lib/logger.ts', 'src/**/__tests__/**'],
    rules: { 'no-console': 'error' },
  },
  // Last: turn off stylistic rules that would fight Prettier.
  prettierConfig,
];

export default eslintConfig;
