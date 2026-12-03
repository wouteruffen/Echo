# ECHO

React + TypeScript + Vite app backed by Supabase (Auth, database, Edge Functions).
Full database setup: [`supabase/README.md`](supabase/README.md).

## ECHO card analysis ("Analyseer met ECHO")

The card modal can ask the `analyze-card` Edge Function for a **proposal** (summary, priority,
deadline, max. 5 subtasks). ECHO never changes anything itself: every suggestion is only saved
after the user clicks *Prioriteit toepassen*, *Deadline toepassen*, *Subtaken toevoegen* or
*Alles toepassen* (with confirmation). `GEMINI_API_KEY` lives only in Supabase Edge Function
secrets, never in `.env.local` or a `VITE_` variable.

Setup / deploy (from the project root):

1. Run `supabase/migrations/20261118_add_kanban_subtasks.sql` in the Supabase SQL Editor (safe to re-run).
2. Check that the secret `GEMINI_API_KEY` exists (Dashboard → Edge Functions → Secrets).
3. Deploy the function:

```bash
npx supabase login
npx supabase functions deploy analyze-card --project-ref fnkhqshclojwimelogyq
```

The Gemini model is configured in `GEMINI_MODEL` in `supabase/functions/analyze-card/index.ts`.

---

# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend updating the configuration to enable type-aware lint rules:

```js
export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...

      // Remove tseslint.configs.recommended and replace with this
      tseslint.configs.recommendedTypeChecked,
      // Alternatively, use this for stricter rules
      tseslint.configs.strictTypeChecked,
      // Optionally, add this for stylistic rules
      tseslint.configs.stylisticTypeChecked,

      // Other configs...
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])
```

You can also install [eslint-plugin-react-x](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-x) and [eslint-plugin-react-dom](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-dom) for React-specific lint rules:

```js
// eslint.config.js
import reactX from 'eslint-plugin-react-x'
import reactDom from 'eslint-plugin-react-dom'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...
      // Enable lint rules for React
      reactX.configs['recommended-typescript'],
      // Enable lint rules for React DOM
      reactDom.configs.recommended,
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])
```
