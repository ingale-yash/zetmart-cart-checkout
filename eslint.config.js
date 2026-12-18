import js from '@eslint/js';
import globals from 'globals';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
import prettier from 'eslint-config-prettier';

export default [
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      '**/coverage/**',
      '.data/**',
      'playwright-report/**',
      'test-results/**',
    ],
  },
  js.configs.recommended,

  // ---- shared defaults ----
  {
    languageOptions: { ecmaVersion: 2024, sourceType: 'module' },
    rules: {
      'no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrors: 'none' },
      ],
      'no-console': ['warn', { allow: ['warn', 'error'] }],
      eqeqeq: ['error', 'always'],
      'prefer-const': 'error',
      'no-var': 'error',
      'object-shorthand': 'error',
    },
  },

  // ---- Node: API, shared package, tooling, e2e ----
  {
    files: [
      'apps/api/**/*.js',
      'packages/**/*.js',
      'e2e/**/*.js',
      '*.config.js',
      'apps/web/scripts/**/*.mjs',
    ],
    languageOptions: { globals: { ...globals.node } },
  },
  {
    files: ['apps/web/scripts/**/*.mjs', 'apps/api/src/seed/run-seed.js', 'e2e/server.js'],
    rules: { 'no-console': 'off' },
  },

  // ---- React web app ----
  {
    files: ['apps/web/**/*.{js,jsx}'],
    ignores: ['apps/web/scripts/**'],
    languageOptions: {
      globals: { ...globals.browser },
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    plugins: { react, 'react-hooks': reactHooks },
    settings: { react: { version: 'detect' } },
    rules: {
      ...react.configs.recommended.rules,
      ...react.configs['jsx-runtime'].rules,
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'error',
      'react/prop-types': 'off', // plain-JS project: props documented with JSDoc instead
    },
  },
  {
    files: ['apps/web/vite.config.js'],
    languageOptions: { globals: { ...globals.node } },
  },

  prettier,
];
