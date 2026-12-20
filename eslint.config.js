import ts from 'typescript-eslint'
export default [
  { ignores: ['**/dist/**', '.chaos-lens/**', 'test-results/**', 'playwright-report/**'] },
  ...ts.configs.recommended,
  // Electron entry points and the build-only callback adapter use CommonJS.
  {
    files: ['desktop/*.cjs', 'desktop/callback-glob/index.cjs'],
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
]
