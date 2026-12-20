# Part 5 — Scalability Architecture

This document explains how the **Logistics Route Optimization System** scales across storage, caching, async processing, pagination/batching, and graph traversal for **1M+ routes**.

---

## 1. MongoDB Indexing Strategy

Every hot query path is backed by targeted compound indexes in `src/models/`:

| Collection | Index | Query Pattern Served |
| --- | --- | --- |
| `hubs` | `{ code: 1 }` (unique) | Hub lookup by IATA-style code during `/optimize` and route creation |
| `hubs` | `{ city: 1, isActive: 1 }` | Paginated city filtering & active network snapshot |
| `hubs` | `{ 'coordinates.lat': 1, 'coordinates.lng': 1 }` | Geographic bounding-box queries / regional partitioning |
| `routes` | `{ sourceHub: 1, destinationHub: 1 }` (unique) | Prevents duplicate directed edges; O(log N) upsert & lookup |
| `routes` | `{ sourceHub: 1, isBlocked: 1, isActive: 1 }` | Adjacency-list traversal skipping blocked/inactive corridors |
| `routes` | `{ destinationHub: 1, isBlocked: 1, isActive: 1 }` | Reverse graph lookups (bidirectional search / impact analysis) |
| `routes` | `{ isBlocked: 1, isActive: 1, travelTime: 1, trafficMultiplier: 1 }` | Fast Top-K fastest route index scans |
| `deliveries` | `{ status: 1, priority: 1, createdAt: -1 }` | Paginated dispatch queue & priority recalculations |
| `deliveries` | `{ routeIds: 1, status: 1 }` | Multikey index to fetch *only* pending deliveries traversing an updated route |
| `trafficlogs` | `{ routeId: 1, createdAt: -1 }` | Audit history per corridor |

**Key win:** The multikey index `{ routeIds: 1, status: 1 }` avoids scanning every pending delivery during localized traffic spikes—only shipments actually affected by changed corridors need recomputation.

---

## 2. Redis Caching Strategy

Implemented in `src/config/cache.ts` (with graceful in-memory TTL fallback when Redis is unavailable):

- **Cache keys:**
  - `optimize:<sourceId>:<destId>:<live|base>` (TTL: `CACHE_TTL_OPTIMIZE`, default 60s)
  - `top-routes:<k>` (TTL: `CACHE_TTL_TOP_ROUTES`, default 120s)
  - `cycles:<active|all>` (TTL: `CACHE_TTL_CYCLES`, default 120s)
- **Invalidation:**
  - Mutations (`POST /routes`, `PATCH /routes/:id`, `DELETE /routes/:id`, `POST /traffic/update`, hub updates) call `cacheService.invalidateAllRoutingCaches()`, scanning prefixes with non-blocking Redis `SCAN` (never `KEYS *`).
- **Production enhancements:**
  - Versioned cache key prefix (`graph:v{epoch}:optimize:...`) so invalidation is a single atomic `INCR graph:epoch` (O(1)) instead of key scanning.
  - Redis Cluster + Sentinel for high availability and sub-millisecond reads.
  - Request coalescing (singleflight) to prevent cache stampedes on popular hub pairs after a traffic update.

---

## 3. Pagination & Batching

- **API Pagination (`src/utils/pagination.ts`):** All list endpoints (`/hubs`, `/routes`, `/deliveries`) enforce bounded `page` and `limit` (max 100–200) and return `{ meta: { page, limit, total, totalPages, hasNextPage, hasPrevPage } }`.
- **Cursor pagination at scale:** For collections exceeding 100k+ records, switch offset `skip` to range-based cursor queries (`_id > lastSeenId`) so page depth stays O(log N) instead of O(N).
- **Batched delivery recalculations (`src/services/deliveryService.ts`):** Uses `chunkArray(pending, 100)` + MongoDB `bulkWrite(..., { ordered: false })` to update thousands of deliveries in minimal round-trips without blocking the event loop.

---

## 4. Queue Systems (RabbitMQ)

Implemented in `src/queues/trafficRecalcQueue.ts` using `amqplib` with an automatic in-memory fallback for local dev:

- **Producer:** `POST /traffic/update` persists route changes, invalidates cache, and publishes a durable JSON job to `traffic.recalculation` (`persistent: true`).
- **Dead-Letter Queue (DLQ):** Failed messages are negatively acknowledged (`nack(..., false, false)`) and routed to `traffic.recalculation.dlq` for inspection/replay rather than dropped or infinitely retried.
- **Consumer & Backpressure:** Workers use `channel.prefetch(1)` so a worker never overwhelms memory with concurrent full-graph traversals. Multiple stateless worker replicas can consume from the same queue horizontally.
- **Event-driven fan-out:** Completed jobs publish `queue:job-processed` through `eventBus` → Socket.IO bridge so dispatchers observe background completion in real time.

---

## 5. Optimization for 1M+ Routes

At 1,000,000+ directed edges, running plain JS object adjacency maps from MongoDB per request is no longer viable. The production upgrade path is:

1. **In-Memory Compact Representation (CSR):**
   Store the graph in **Compressed Sparse Row** format using typed arrays (`Int32Array` for `rowPtr`/`colIdx`, `Float32Array` for `distance`/`travelTime`/`fuelCost`/`trafficMultiplier`). 1M edges takes ~24–32 MB contiguous RAM instead of hundreds of MB of JS objects, delivering huge CPU cache locality wins.
2. **Faster Shortest-Path Algorithms:**
   - **A\* Search** using Haversine great-circle distance divided by max highway speed as an admissible heuristic (typically visits 5–20× fewer nodes than plain Dijkstra).
   - **Bidirectional Dijkstra / A\*** searching from both `source` and `destination` simultaneously.
   - **Contraction Hierarchies (CH) / Customizable Route Planning (CRP):** Pre-contract hub hierarchies for sub-millisecond queries on continental graphs while keeping traffic weight updates fast via **Multi-Level Dijkstra (MLD)**.
3. **Graph Partitioning / Sharding:**
   Partition hubs geographically (e.g., Northeast, Midwest, South, West) with precomputed boundary/border-hub overlay edges so intra-region queries stay inside a single shard.
4. **Incremental Dynamic Recalculation:**
   Instead of re-running full recalculation across all deliveries on a single edge update, use the `{ routeIds: 1, status: 1 }` multikey index to select *only* affected shipments (or maintain a dynamic shortest-path tree via D* Lite / Ramalingam-Reps).
5. **Compute Offloading:**
   Move heavy graph traversal into dedicated Node.js Worker Threads (or a Rust/Go routing microservice over gRPC) so the Express API & Socket.IO event loop stays responsive.
6. **Top-K Fastest Routes at Scale:**
   Our bounded Max-Heap (`src/algorithms/topKRoutes.ts`) already guarantees **O(E log K) time and O(K) space**. For 1M routes and K = 5, it avoids sorting all 1M records (`O(E log E)` → ~20× faster) and holds only 5 items in memory.
