import js from '@eslint/js';
import hooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'coverage', 'test-results', 'playwright-report'] },
  js.configs.recommended,
  ...tseslint.configs.strict,
  { files: ['src/**/*.tsx'], plugins: { 'react-hooks': hooks }, rules: hooks.configs.recommended.rules },
  {
    // Obliczenia mają działać bez przeglądarki i bez Reacta.
    files: ['src/core/**/*.ts'],
    rules: {
      'no-restricted-imports': ['error', { patterns: ['react', 'react-dom', 'react/*', '**/ui/*', '**/db/*', '**/store/*'] }],
      'no-restricted-properties': ['error', { object: 'Math', property: 'random', message: 'Rozkrój musi być powtarzalny. Użyj losowanie(ziarno).' }],
    },
  },
);
