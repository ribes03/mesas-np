# Decisions

Choices made where SPEC.md was ambiguous. In each case the simplest option was taken.

- **Scaffolding.** The Vite `react-ts` template was generated in a temporary folder and copied in, so `SPEC.md` was never touched. The template's `oxlint` dev dependency and lint script were kept as shipped by the template; no other dependency was added besides `vitest`.
