// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*'],
  },
  {
    files: ['admin/**/*.{ts,tsx}'],
    settings: {
      'import/resolver': {
        typescript: {
          project: './admin/tsconfig.json',
        },
      },
    },
    rules: {
      'react-hooks/set-state-in-effect': 'off',
    },
  },
]);
