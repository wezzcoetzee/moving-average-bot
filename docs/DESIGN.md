# Design System

## Theme

Dark theme only. CSS custom properties defined in `app/globals.css` via Tailwind 4's `@theme inline` directive.

## Typography

| Role | Font | Usage |
|------|------|-------|
| Display | Bebas Neue | Page headings, hero text |
| Mono | IBM Plex Mono | Prices, data tables, code |
| Body | System default | General UI text |

## Colors

HSL-based color tokens following ShadCN conventions:
- `--background` / `--foreground` — base surfaces
- `--card` / `--card-foreground` — elevated cards
- `--primary` / `--secondary` — interactive elements
- `--destructive` — danger actions (close position, delete)
- `--muted` / `--accent` — subdued UI elements
- `--chart-1` through `--chart-5` — data visualization palette

## Components

ShadCN component library with Radix UI primitives. Installed via `bunx --bun shadcn@latest add [component]`.

Key components used: Button, Dialog, AlertDialog, Select, Switch, Tooltip, Label, Separator, DropdownMenu.

## Responsive Patterns

- Sidebar collapses on mobile
- Cards stack vertically on narrow viewports
- Tables scroll horizontally when needed
- Charts resize via Recharts responsive containers

## Design Context

### Users
Solo trader monitoring personal Hyperliquid perpetuals bots. Primary job: quickly assess position status, P&L, and bot health at a glance. Secondary: configure currencies, review trade history, adjust settings.

### Brand Personality
Clean, calm, professional. A refined fintech tool — not a gaming interface. Confidence through clarity and precision, not flashiness.

### Aesthetic Direction
- **Theme**: Dark-only neo-terminal with chrome (#a3a3a3) as primary accent
- **Reference**: Hyperliquid's own trading UI — functional, data-focused, professional
- **Anti-references**: Overly decorative dashboards, neon cyberpunk, gamified trading UIs
- **Effects**: Subtle noise texture, faint scanlines, sharp glow (not soft blur) on profit/loss states. Brutalist button styling with offset shadows.

### Design Principles
1. **Data density over decoration** — Every pixel should convey information. Remove ornament that doesn't aid comprehension.
2. **Instant legibility** — P&L, position status, and bot health must be parseable in under 2 seconds. Use color, weight, and spatial hierarchy aggressively.
3. **Calm confidence** — The interface should feel stable and trustworthy. Avoid anxiety-inducing animations or aggressive visual noise. Animations are functional (price rolls, status transitions), not decorative.
4. **Terminal heritage, modern execution** — Monospace data, sharp edges, and chrome accents evoke terminal UIs, but layout, spacing, and interaction patterns should be modern and accessible.
5. **Restraint** — When in doubt, leave it out. No gradients where a flat color works. No animation where a static state is clear enough.
