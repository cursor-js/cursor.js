import reactHooks from 'eslint-plugin-react-hooks';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

export default defineConfig([
  globalIgnores(['dist', '.source', 'src/routeTree.gen.ts']),
  tseslint.configs.recommended,
  reactHooks.configs.flat.recommended,
]);
