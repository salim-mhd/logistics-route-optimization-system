# Project Engineering Rules — Logistics Route Optimization System

These rules are mandatory for all contributors and AI coding agents working in this repository.

---

## 1. Frontend Common Component Rules

**Never use raw HTML form controls, buttons, tables, or custom tab bars directly inside feature components or pages.** Always import and reuse the shared components from `client/src/components/common/`.

| Raw Element / Pattern | Mandatory Common Component | Key Standardized Props |
| --- | --- | --- |
| `<input>` / text fields / numeric inputs | `CommonTextInput` | `label`, `value`, `onChange`, `placeholder`, `error`, `helperText`, `leftIcon`, `rightIcon`, `disabled`, `required`, `type` |
| `<select>` / combo boxes | `CommonDropdown` | `label`, `options`, `value`, `onChange`, `placeholder`, `searchable?: boolean`, `searchPlaceholder`, `clearable`, `error`, `disabled`, `required` |
| `<button>` | `CommonButton` | `variant` (`'primary' \| 'secondary' \| 'danger' \| 'ghost' \| 'outline'`), `size` (`'sm' \| 'md' \| 'lg'`), `loading`, `disabled`, `leftIcon`, `rightIcon`, `fullWidth` |
| `<table>` / data grids | `CommonTable` | `columns`, `data`, `rowKey`, `enablePagination?: boolean`, `pageSize?: number`, `pageSizeOptions?: number[]`, `enableFilter?: boolean`, `filterPlaceholder`, `loading`, `emptyMessage`, `onRowClick`, `serverPagination` |
| Tab navigation | `CommonTabs` | `tabs` (`{ key, label, icon?, badge?, disabled? }[]`), `activeTab`, `onChange`, `variant` (`'underline' \| 'boxed'`) |
| Panels / containers | `CommonCard` | `title`, `subtitle`, `actions`, `padding`, `noBorder` |
| Status tags / pills | `CommonBadge` | `variant` (`'neutral' \| 'primary' \| 'success' \| 'warning' \| 'danger' \| 'info'`), `size` (`'sm' \| 'md'`) |
| Dialogs / drawers | `CommonModal` | `open`, `onClose`, `title`, `subtitle`, `footer`, `size` |
| Left navigation sidebar (`<aside>`) | `CommonSidebar` | `items` (`{ key, label, icon?, badge?, disabled? }[]`), `activeKey`, `onSelect`, `title`, `header`, `footer`, `mobileOpen`, `onMobileClose` |

### Component-Specific Conventions
1. **`CommonDropdown`**:
   - Pass `searchable={true}` whenever the dropdown needs option filtering (e.g., selecting hubs, routes, or large option lists).
   - Never build ad-hoc search-inside-select popovers in feature modules.
   - Always supply options as `{ value: string; label: string; subLabel?: string; disabled?: boolean }[]`.
2. **`CommonTable`**:
   - Pass `enablePagination={true}` for multi-page datasets (supports both client-side and server-side pagination via `serverPagination`).
   - Pass `enableFilter={true}` to render the built-in search/filter bar (uses `CommonTextInput` internally).
   - Combine with `CommonDropdown` in `filterSlot` for structured status/hub filters.
3. **`CommonTabs`**:
   - All multi-section views must switch sections with `CommonTabs`.
4. **No bypassing**: `CommonButton.tsx` is the sole file allowed to render a raw `<button>`, and common components themselves are the only place where raw `<input>` and `<table>` elements are allowed. Use `CommonButton` with `variant="unstyled"` when composing custom triggers inside other common components.

---

## 2. Common Color System Rule

All colors **must** come from the centralized theme tokens defined in:
- `client/src/theme/colors.ts` (TypeScript constants for SVG, charts, and inline styles)
- `client/src/index.css` (CSS custom properties mapped to Tailwind `@theme`)

**Rules:**
- Do **not** scatter hardcoded hex values (`#1d4ed8`, `#ef4444`, `#10b981`, etc.) inside pages or feature components.
- Always reference semantic tokens (`primary`, `surface`, `surface-muted`, `border`, `text-primary`, `text-secondary`, `success`, `warning`, `danger`, `info`).
- For graph/SVG visualizations, import `THEME_COLORS` from `@/theme/colors`.
- Maintain strong contrast (minimum WCAG AA for text and controls).

---

## 3. Border Radius Rule (`rounded-md`)

- **Standard border radius across the entire application is `rounded-md` (6px).**
- Apply `rounded-md` consistently to:
  - `CommonTextInput`
  - `CommonDropdown` (trigger, popover menu, option highlights, search input)
  - `CommonButton`
  - `CommonTable` (wrapper, filter input, pagination controls)
  - `CommonTabs` (boxed tab rail and active tabs)
  - `CommonCard`
  - `CommonBadge`
  - `CommonModal`
  - Code blocks, alerts, toast notifications, and graph containers
- Do **not** use `rounded-none`, `rounded-lg`, `rounded-xl`, `rounded-2xl`, `rounded-3xl`, or `rounded-full` on UI containers or controls. (Tiny decorative indicator dots `h-2 w-2` may use `rounded-full` only when strictly representing a live pulse dot.)

---

## 4. Backend Architecture Rules

The backend strictly follows modular MVC + Repository + Service Layer separation under `server/src/`:

```
server/src/
├── models/         # Mongoose schemas & indexes only
├── repositories/   # Database access only (no HTTP, no business rules)
├── services/       # Business logic, caching, events, queue orchestration
├── controllers/    # Thin HTTP handlers (parse validated input -> call service -> send response)
├── routes/         # Express route registration + middleware wiring
├── middlewares/    # Auth (JWT), RBAC, validation, Mongo sanitization, rate limit, error handler
├── validators/     # Zod schemas for request validation
├── algorithms/     # Pure, framework-agnostic graph algorithms (Dijkstra, DFS cycles, Heap Top-K)
├── queues/         # RabbitMQ producer/consumer with graceful in-memory fallback
├── utils/          # Shared helpers (AppError, asyncHandler, cost formula, pagination, eventBus)
├── config/         # Environment, MongoDB, Redis/cache, Socket.IO, logger
└── scripts/        # Database seed scripts
```

### Mandatory Backend Standards
1. **Effective Cost Formula**: Always compute edge cost using `calculateEffectiveCost()` in `server/src/utils/costFormula.ts`:
   ```
   (distance × 0.4) + (travelTime × trafficMultiplier × 0.4) + (fuelCost × 0.2)
   ```
2. **Algorithms**:
   - Shortest path must use Dijkstra with `MinHeap` (`server/src/algorithms/dijkstra.ts`) and ignore blocked routes.
   - Cycle detection must use 3-color DFS (`server/src/algorithms/cycleDetection.ts`) and return affected hubs.
   - Top-K fastest routes must use a bounded Heap/Priority Queue (`server/src/algorithms/topKRoutes.ts`).
3. **Layer boundaries**:
   - Controllers never import Mongoose models or repositories directly.
   - Services never read `req` or write `res`.
   - Repositories never throw HTTP status codes; services throw `AppError`.
   - Algorithms never import Express, Mongoose, or Redis.
4. **Validation & Security**:
   - Every mutating and parameterized endpoint must be validated with Zod via `validateRequest()`.
   - Protected routes require `authenticate` (JWT) and `authorize(...roles)` (RBAC).
   - Helmet, rate limiting, and NoSQL injection sanitization run globally before routes.
5. **Real-Time & Events**:
   - Services emit domain events via `eventBus`; the Socket.IO bridge broadcasts updates to connected clients.
   - Traffic updates invalidate relevant cache keys and enqueue asynchronous recalculation jobs via the queue layer.
6. **API Response Envelope**:
   - Success: `{ success: true, data: T, meta?: PaginationMeta }`
   - Error: `{ success: false, error: { code: string, message: string, details?: unknown } }`
