# Church Clerk Admin — Agent Rules

## UI CODE RULES

Every page, feature, and component in this app MUST follow `DESIGN_SYSTEM.md`
at the repo root — shared components (`Button`, `Input`, `Select`, `Textarea`,
`Table`/`THead`/`Th`/`TBody`/`Tr`/`Td`, `Card`, `StatusChip`, `EmptyState`,
`Pagination`), the typography token scale (`text-2xs`, `text-caption`,
`text-note`), and the responsive rules (mobile-first, 360px/768px/1024px,
tables scroll horizontally, 44px touch targets). Do not hand-roll styled
`<button>`/`<input>`/`<select>`/`<table>` markup — extend the shared
components instead.

## Conventions

- camelCase dirs (`app/`, `auth/`, `features/`, `components/`, `pages/`, `services/`)
- Feature folders: `features/<domain>/{pages,components,services,hooks,store}`
- Shared UI: `src/shared/components/<Name>/` folder + `index.jsx` barrel
- Build: `npm run build` · Lint: `npm run lint` (must stay at 0 errors)
