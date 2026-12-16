# Contributing

**English** · [Русский](CONTRIBUTING.ru.md)

Thanks for your interest in the project. Before opening a pull request:

1. Fork the repository and create a branch from `master`.
2. `npm ci`
3. Make your changes and add tests (vitest, jsdom).
4. Make sure the checks pass:
   ```
   npx tsc --noEmit -p projects/eva-ui/tsconfig.lib.json
   npx ng build eva-ui
   npx ng test eva-ui --watch=false
   ```
5. To see the components live: `npx ng serve demo` (port 4300).

Direct pushes to `master` are not accepted: every change goes through a pull request and is merged by the maintainer.

## Rules

- Standalone components, signals, `OnPush`; forms work through `ControlValueAccessor`.
- Strict typing: no `any`, exported functions have explicit return types.
- Colours only through `--eu-*` tokens (no hard-coded theme values).
- File names are kebab-case; export new public symbols from `public-api.ts`.
- Commits follow Conventional Commits (`feat:`, `fix:`, `refactor:`).
- Describe breaking API changes in `CHANGELOG.md`.

## Licence of contributions

By submitting changes you agree that they are distributed under the MIT licence of this project.
