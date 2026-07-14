# Frontend

## Stack

- **Next.js 16** with App Router
- **React 19**
- **Tailwind CSS 4** with `tw-animate-css`
- **ShadCN** components (Radix UI primitives)
- **Recharts** for data visualization
- **Lucide React** for icons

## Routing

Uses the `(app)` route group for all authenticated pages with a shared sidebar layout.

```
(app)/
  layout.tsx          # Sidebar + main content layout
  page.tsx            # Dashboard / home
  bots/
    new/              # Create bot form
    [botId]/          # Bot detail pages
  settings/
    layout.tsx
    page.tsx           # Global settings
```

## Data Fetching

Client-side polling pattern via custom hooks:

- `use-dashboard.ts` — aggregates bot data for the main dashboard
- `use-hyperliquid-prices.ts` — real-time price polling from Hyperliquid
- `use-visibility-polling.ts` — pauses polling when tab is inactive
- `use-countdown.ts` — countdown timer utility

All data flows through API routes (`/api/bots/[botId]/...`). No server components for data fetching — everything is client-side with `fetch` + polling intervals.

## Component Conventions

- ShadCN primitives in `components/ui/`
- Feature components in `components/` root (e.g., `currency-card/`, `dashboard/`, `trades-table/`)
- Dialogs use Radix `AlertDialog` and `Dialog`
- Toast notifications via `sonner`
- Loading states via skeleton components in `components/skeletons/`

## Fonts

- **Bebas Neue** — display headings (`--font-display`)
- **IBM Plex Mono** — monospace / data (`--font-mono`)
