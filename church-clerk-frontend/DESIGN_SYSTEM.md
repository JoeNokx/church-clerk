# Church Clerk — Design System Rules

These rules are **mandatory** for all UI code in this app — new features, edits,
and refactors alike. The shared components in `src/shared/components/` are the
single source of truth for how the product looks. Do not bypass them.

## 1. Component usage (required)

| UI element | ALWAYS use | NEVER write |
|---|---|---|
| Action button | `<Button variant size>` | styled `<button>` |
| Text field | `<Input>` | styled `<input>` |
| Dropdown | `<Select>` | styled `<select>` |
| Multiline field | `<Textarea>` | styled `<textarea>` |
| Data table | `<Table><THead><Th><TBody><Tr><Td>` | `<table>/<thead>/<tr>/<td>` |
| Section card | `<Card>` (or the local card convention) | ad-hoc bordered divs |
| Status pill | `<StatusChip>` | custom colored spans |
| Empty list state | `<EmptyState>` | hand-written "no data" blocks |
| Pagination | `<Pagination>` | custom pager markup |

**Legitimate exceptions** (raw HTML is fine):
- `type="checkbox"`, `type="radio"`, `type="file"`, `type="hidden"` inputs
- Icon-only square buttons (`h-8 w-8` kebab/close buttons) — no padding variant
- Tab-like buttons whose look is fully custom (but prefer `PageTabs`)
- One-off marketing/layout elements that are not "UI controls"

If you need a component capability that doesn't exist (new variant, prop),
**extend the shared component** — don't fork styles into your page.

## 2. Button

```jsx
<Button variant="primary" size="md" loading={saving} onClick={save}>Save</Button>
```

- `variant`: `primary` (blue, main action) · `secondary` (white/border) ·
  `danger` (red) · `dangerSoft` (light red, destructive-secondary) · `ghost`
- `size`: `sm` · `md` (default) · `lg`
- Sizing is responsive **by design**: 44px touch target on mobile,
  `md:h-12` on tablet, compact `lg:h-8/9/10` on desktop. Do NOT add your own
  `h-*`/`py-*` overrides — pass `size` instead.
- Buttons hide `svg`/`img` children on mobile to save space. If your button's
  icon must stay visible, add `className="cck-allow-icons"`.
- Pass `type="submit"` inside forms (`type` defaults to `"button"`).

## 3. Inputs / Select / Textarea

All share the canonical field style (`h-[44px] md:h-12 lg:h-11`,
`rounded-[10px] md:rounded-lg`, `border-gray-200`, `focus:ring-blue-500`).
They forward all native props (`value`, `onChange`, `placeholder`, `disabled`,
`required`, `id`, `name`, `type`, …) and merge `className` via
`tailwind-merge`, so layout overrides (`w-28`, `pl-10`, `mt-1`, `flex-1`)
are safe — but never restate the decoration (border/rounded/px/py/ring).

## 4. Table

```jsx
<Table>
  <THead>
    <Th sticky>Name</Th>
    <Th>Status</Th>
    <Th className="text-right">Amount</Th>
  </THead>
  <TBody>
    {rows.map(r => (
      <Tr key={r.id} onClick={() => open(r)}>
        <Td sticky>{r.name}</Td>
        <Td>{r.status}</Td>
        <Td className="text-right">{r.amount}</Td>
      </Tr>
    ))}
  </TBody>
</Table>
```

- `<Table>` renders `overflow-x-auto overscroll-x-contain` + `min-w-full` —
  **tables scroll horizontally on small screens; they never squish columns**.
  Do not wrap it in another scroll div. A styled container
  (`rounded-xl border bg-white`) around `<Table>` is the correct pattern.
- `sticky` on the first `<Th>`/`<Td>` pins that column while scrolling.
- `<Tr onClick>` adds `cursor-pointer hover:bg-gray-50` automatically.
- Per-cell tweaks via `className` merge over the base
  (`text-*`, `font-semibold`, `py-3`, `text-right`, colors).

## 5. Typography scale

Use token classes only — **no arbitrary `text-[Npx]`** except in deliberate
hero/marketing display type.

| Token | Pixels | Use for |
|---|---|---|
| `text-2xs` | 10px | badges, chips, table micro-meta (never smaller) |
| `text-caption` | 11px | captions, secondary labels, table meta |
| `text-xs` | 12px | small labels, dense UI |
| `text-note` | 13px | de-emphasized body, secondary table text |
| `text-sm` | 14px | body copy, inputs, tables (mobile base) |
| `text-base` | 16px | primary body, names/titles |
| `text-lg`/`xl`/`2xl`+ | 18px+ | headings (existing scale) |

App shell base font scales responsively (DashboardLayout: 14→15→16px);
don't duplicate that scaling inside components.

## 6. Responsive rules (required)

Mobile-first. Every screen must work at **360px (mobile)**, **768px (tablet
= `md:`)** and **1024px+ (desktop = `lg:`)** — with a real layout per
breakpoint, not a shrunken desktop page.

- Grids collapse: `grid-cols-1 md:grid-cols-2 lg:grid-cols-4` — never a fixed
  desktop column count on mobile.
- No fixed pixel widths on page-level containers
  (`w-[720px]` is only acceptable inside a horizontally scrolling `<Table>`).
  Use `max-w-*` + `w-full` instead.
- Tables: always `<Table>` — it scrolls sideways instead of shrinking.
- Touch targets ≥ 44px on mobile (shared `Button`/`Input` already do this —
  don't shrink them with overrides).
- Hide non-essential chrome on mobile (`hidden md:flex`), don't cram it in.
- Test: does every action/button/field remain reachable and readable at 360px?

## 7. Visual conventions

- Radius: `rounded-[10px]` on mobile → `md:rounded-lg` on ≥768px (fields);
  `rounded-xl`/`rounded-2xl` for cards/panels.
- Borders: `border-gray-200` (or `border-slate-200`); prefer borders over
  shadows — shadows only for elevation (modals, dropdowns, hover lift).
- Colors: primary `blue-600`/`blue-700` (hover `blue-800`), destructive
  `red-600`/`red-50`, neutrals `gray-*`/`slate-*`, table header `bg-slate-100`,
  row dividers `divide-y divide-gray-200`.
- Field focus: `focus:ring-2 focus:ring-blue-500` — don't invent other rings.
- Mobile paddings: `px-4` screen edge, `px-4 md:px-6` inside table cells.

## 8. When adding a new shared component

- Folder convention: `shared/components/<Name>/<Name>.jsx` + `index.jsx` barrel.
- Merge `className` with `tailwind-merge` so per-use overrides win.
- Encode mobile/tablet/desktop differences inside the component
  (like `Button`'s responsive `sizeStyles`) — consumers should never
  write `md:`/`lg:` to compensate for the component.
- Document its API in the JSDoc header and add it to section 1 above.
