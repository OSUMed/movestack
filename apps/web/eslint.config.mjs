import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';
import prettier from 'eslint-config-prettier';

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  prettier,
  {
    // Animation state machines (progress/achievement phases) legitimately
    // drive setState from an effect in response to prop changes (e.g. a new
    // celebrationId) - there's no other lifecycle point to react from.
    rules: {
      'react-hooks/set-state-in-effect': 'warn',
    },
  },
  globalIgnores([
    '.next/**',
    'out/**',
    'coverage/**',
    'next-env.d.ts',
    // shadcn-generated vendor code, not ours to restyle to our own rules.
    'src/components/ui/**',
    'src/hooks/use-mobile.ts',
  ]),
]);
