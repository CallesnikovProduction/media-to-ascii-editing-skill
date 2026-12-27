import tseslint from 'typescript-eslint';

export default tseslint.config(
  {ignores: ['dist/**', 'out/**', 'coverage/**']},
  ...tseslint.configs.recommended,
);
