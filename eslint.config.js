import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';

export default defineConfig([
  globalIgnores(['**/dist', '**/coverage', '**/node_modules']),

  // Every JavaScript file: recommended rules, modern syntax, ES modules.
  {
    files: ['**/*.{js,jsx}'],
    extends: [js.configs.recommended],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
    },
    rules: {
      // Unused args are allowed when prefixed with _ (Express error handlers need all 4 args),
      // and so are properties pulled out of an object just to leave them out of ...rest.
      'no-unused-vars': ['error', { argsIgnorePattern: '^_', ignoreRestSiblings: true }],
      eqeqeq: ['error', 'always'],
      'no-console': 'warn',
    },
  },

  // Node code: server, shared package and root config files.
  {
    files: ['server/**/*.js', 'shared/**/*.js', '*.js'],
    languageOptions: { globals: globals.node },
  },

  // Playwright tests run in Node, and the callbacks they hand to page.evaluate run in the page.
  {
    files: ['e2e/**/*.js'],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
  },

  // React code in the browser.
  {
    files: ['client/**/*.{js,jsx}'],
    extends: [reactHooks.configs.flat.recommended, reactRefresh.configs.vite],
    languageOptions: {
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
  },

  // Client tooling and tests run in Node.
  {
    files: ['client/*.config.js', 'client/src/test/**', 'client/src/**/*.test.{js,jsx}'],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
    rules: { 'react-refresh/only-export-components': 'off' },
  },

  // Turn off style rules that Prettier owns. Keep this last.
  prettier,
]);
