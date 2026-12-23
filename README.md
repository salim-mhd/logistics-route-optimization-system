# Logistics Route Optimization System

Full-stack project cleanly separated into **`client/`** (React + Vite + TypeScript) and **`server/`** (Node.js + Express + TypeScript + MongoDB) for straightforward deployment.

---

## Project Structure

```text
.
├── AGENTS.md                  # Mandatory common component, color, rounded-md & backend rules
├── SCALABILITY.md             # Part 5 deep-dive: indexing, Redis, pagination, RabbitMQ, 1M+ routes
├── package.json               # Root script runner (dev:all, build, test, seed)
├── server/                    # Backend API (deploy root: server/)
│   ├── src/
│   │   ├── models/            # Hub, Route, Delivery, User, TrafficLog schemas & indexes
│   │   ├── controllers/       # Thin HTTP handlers
│   │   ├── services/          # Business logic, caching, event emission, batching
│   │   ├── repositories/      # Pure MongoDB data access layer
│   │   ├── routes/            # Express routers + JWT/RBAC middleware wiring
│   │   ├── middlewares/       # JWT auth, RBAC, Zod validation, Mongo sanitize, rate limit, error handler
│   │   ├── validators/        # Zod request validation schemas
│   │   ├── utils/             # AppError, asyncHandler, costFormula, pagination, jwt, eventBus
│   │   ├── algorithms/        # MinHeap/MaxHeap, Dijkstra, DFS Cycle Detection, Top-K Heap
│   │   ├── queues/            # RabbitMQ producer/consumer (+ in-memory fallback)
│   │   ├── config/            # env, database, Redis/cache, Socket.IO, logger
│   │   ├── scripts/seed.ts    # Multi-city seed script
│   │   ├── app.ts
│   │   └── server.ts
│   ├── tests/                 # Unit tests (algorithms + security + utilities)
│   ├── package.json
│   ├── tsconfig.json
│   └── .env.example
└── client/                    # React + Vite frontend (deploy root: client/)
    ├── src/
    │   ├── theme/colors.ts    # Centralized common color palette tokens
    │   ├── components/common/ # CommonTextInput, CommonDropdown, CommonButton, CommonTable,
    │   │                      # CommonTabs, CommonCard, CommonBadge, CommonModal, CommonSidebar, CommonToast
    │   ├── components/        # GraphVisualizer (Leaflet map), LocationMapPicker, feature pages
    │   ├── pages/             # AuthPage (Sign In)
    │   ├── context/           # AuthContext (JWT + RBAC)
    │   └── lib/               # API & Socket.IO clients
    ├── package.json
    ├── vite.config.ts
    └── .env.example
```

---

## Local Development

```bash
# 1. Install dependencies for both client and server
npm run install:all

# 2. Configure environment (optional for local defaults)
cp server/.env.example server/.env

# 3. Seed MongoDB and start both apps
npm run seed
npm run dev:all
```

- **Backend API (`server/`):** `http://localhost:5001`
- **Frontend UI (`client/`):** `http://localhost:5173`

### Hosting / Deployment

- **Deploy `server/`** (e.g., Render, Railway, Fly.io, VPS):
  - Root Directory: `server`
  - Build Command: `npm install && npm run build`
  - Start Command: `npm start`
  - Env vars (from `server/.env.example`): `PORT`, `MONGODB_URI`, `JWT_SECRET`, `CLIENT_ORIGIN`, optional `REDIS_URL`, `RABBITMQ_URL`.
- **Deploy `client/`** (e.g., Vercel, Netlify, Cloudflare Pages):
  - Root Directory: `client`
  - Build Command: `npm install && npm run build`
  - Output Directory: `dist`
  - Env vars (from `client/.env.example`): `VITE_API_URL`, `VITE_SOCKET_URL`.

---

## Seeded Demo Accounts (`npm run seed`)

| Role | Email | Password | Permissions |
| --- | --- | --- | --- |
| `ADMIN` | `admin@logistics.io` | `Admin@123` | Full access (including delete & user management) |
| `DISPATCHER` | `dispatcher@logistics.io` | `Dispatch@123` | Create/update hubs, routes, traffic, deliveries |
| `VIEWER` | `viewer@logistics.io` | `Viewer@123` | Read-only access (dashboard, optimizer, analytics) |

---

## Verification

```bash
npm run typecheck
npm test
npm run build
```

---

## Key Engineering & Reliability Highlights

- **Security & RBAC:**
  - Public self-registration (`POST /auth/register`) always assigns `VIEWER` and strips any `role` field to prevent privilege escalation.
  - Elevated roles (`ADMIN`, `DISPATCHER`) can only be provisioned by an authenticated `ADMIN` via `POST /users`.
  - Production startup rejects the development `JWT_SECRET` fallback.
  - Helmet, CORS allowlist, rate limiting, Zod validation, and recursive MongoDB operator sanitization (`$` / `.` stripping) are enabled globally.
- **Algorithms:**
  - Shortest path via Dijkstra + binary `MinHeap` (`(distance × 0.4) + (travelTime × trafficMultiplier × 0.4) + (fuelCost × 0.2)`), skipping blocked routes, with multi-stop support.
  - 3-color DFS cycle detection returning affected hubs.
  - Top-K fastest routes via bounded `MaxHeap` (`O(E log K)` time, `O(K)` space).
- **Concurrency & Background Jobs:**
  - `recalculatePendingDeliveries()` serializes concurrent traffic recalculations via `recalcChain` and writes updates in batched `bulkWrite` chunks.
  - `trafficRecalcQueue` supports RabbitMQ (`amqplib` durable queue + DLQ) and in-memory async fallback, both with bounded retries (`maxRetries = 3`) and exponential backoff.
- **Real-Time & Scalability:**
  - JWT-authenticated Socket.IO handshake + internal `eventBus` bridge.
  - Compound, unique, and multikey MongoDB indexes + Redis `SCAN` invalidation with bounded in-memory TTL cache fallback.
