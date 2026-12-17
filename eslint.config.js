import ts from 'typescript-eslint'
export default [
  { ignores: ['**/dist/**', '.chaos-lens/**', 'test-results/**', 'playwright-report/**'] },
  ...ts.configs.recommended,
  // Sandboxed Electron preload scripts use the built-in CommonJS bridge.
  { files: ['desktop/*.cjs'], rules: { '@typescript-eslint/no-require-imports': 'off' } },
]
