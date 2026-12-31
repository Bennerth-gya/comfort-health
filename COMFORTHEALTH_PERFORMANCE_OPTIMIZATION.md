# ComfortHealth Performance Optimization Report

## Scope and evidence

This report separates code findings from usage findings. The repository contains no Vercel request or Fast Origin Transfer logs, so this work cannot attribute the reported 21.4 GB to a particular route. The deployed host did not resolve from this environment, and the configured database URL resolved to `127.0.0.1:5432` where connections are blocked. Production response bytes and stored image values therefore remain unmeasured.

The project uses Next.js 16.2.7 App Router, Prisma 7.9.0 with `@prisma/adapter-pg`, NextAuth, and object storage helpers. It also has Supabase SSR helpers, but the inspected public product/article data path uses Prisma. No database provider, schema, or production data was changed.

## Build route rendering

The successful webpack build output classified `/`, `/bundles`, and `/student-essentials` as ISR at one hour. It classified these public routes as static: `/about`, `/ai-guide`, `/cart`, `/checkout`, `/health`, `/orders`, `/pharmacist`, `/privacy`, `/shop`, `/shop-page`, `/sign-in`, `/support`, `/terms`, `/track-order`, and `/robots.txt`. Public detail/search routes remain dynamic: `/products/[id]`, `/bundles/[slug]`, `/health/[slug]`, and `/search`. Product and bundle detail database reads now use tagged Data Cache entries, but those route shells still render on demand because their identifiers are not generated at build time. Admin and API routes are dynamic as expected.

This route table came from `next build --webpack` with a temporary local font mock because the sandbox could not reach Google Fonts. The build compiled, type-checked, generated static pages, and emitted the route table. The generated `/` HTML artifact was 88,121 bytes, but database access was unavailable and it used the database-error fallback; that size is not representative and is excluded from the production before/after comparison.

## Confirmed code findings and fixes

| Area | Confirmed finding | Change |
|---|---|---|
| Home page | `/` requested featured products, hero slides, bundles, and a fallback product list in parallel on every regeneration. The fallback result is unused whenever featured products exist. | The fallback query now runs only when the featured product query is empty. The page remains ISR at 3,600 seconds. |
| Product search/list API | `/api/products` serialized description, manufacturer, dosage, featured flag, and rank fields that its two consumers do not use. | The response now contains only the seven fields used by the product cards/search UI. Existing pagination and search behavior remain. |
| Cart cross-sell API | `/api/products/public` returned 100 products with description, inventory, dosage, manufacturer, prescription, and listing fields; the cart only uses id, name, price, category, and image URL. | Removed unused fields. The 100-item bound and response shape needed by the cart remain. |
| Other public product and bundle GETs | Product-by-id, student product, and bundle-by-slug GETs were explicitly dynamic and had no shared-cache policy. The student endpoint also accepted malformed or excessively high limits. | Added public CDN caching (10 minutes for product detail, 15 minutes for student products, and 30 minutes for bundles), capped stale windows at one hour, clamped the student endpoint to 1–48 results, and added a collection length bound. Product/bundle mutations invalidate related paths/tags. |
| Public reviews | The review list was bounded at 10 but used a 30-minute CDN TTL and one-hour stale window; moderation did not revalidate it. | Added a one-hour tagged Data Cache and revalidated the list after moderation or deletion. Public responses use a 30-minute CDN TTL and one-hour stale window. |
| Product detail | `/products/[id]` queried the public product row on each render despite the data being shared. | Added a 30-minute tagged Data Cache for product detail data. Product API responses use a 10-minute CDN TTL with a one-hour stale window. Admin create/update/delete and order stock changes invalidate the `products` tag. Related products remain bounded (`take: 6`). |
| Bundle detail | The detail page forced dynamic rendering and separately queried the bundle for metadata and page content. | Removed the forced dynamic flag and added a tagged bundle lookup shared by metadata and page rendering. Page data revalidates hourly; public bundle API responses use a 30-minute CDN TTL and one-hour stale window. Bundle and product mutations invalidate the corresponding tags. |
| Health article API | The public list accepted an unbounded `limit`; article mutations did not revalidate public paths consistently. Article detail reads incremented views in the GET handler, preventing safe CDN caching. | Capped list responses at 50 and added a 30-minute tagged Data Cache. List and detail GET responses use a 30-minute CDN TTL with a one-hour stale window. Article mutations invalidate the article tag and revalidate public paths. View counting uses a separate POST so cached GET responses preserve the existing counter behavior. |
| Admin unread counts | The admin sidebar fetched counts every 15 seconds although the values are informational. | Changed polling to once per minute. |
| Private API responses | Sensitive API groups had no explicit no-store policy in `next.config.ts`. | Added production `private, no-store` headers for admin, support, order, auth, and AI-guide API paths. |
| Crawler guidance | No robots route existed. | Added `/robots.txt` guidance to keep compliant crawlers out of `/api/`. This is crawler guidance, not a firewall or abuse-control mechanism. |

### Before/after evidence

No production response-size measurements are available, so byte reductions are not claimed. The code-level work is measurable as follows:

- Homepage regeneration: up to one database query removed when featured products exist (the fallback list query); retained when it is needed.
- Product search/list API: 5 unused serialized fields removed per product result.
- Cart cross-sell API: 6 unused serialized fields removed per product result, still bounded to 100 products.
- Product detail database read: shared public data is cached for 1,800 seconds and invalidated by product edits and stock decrements.
- Bundle detail: metadata and page data share a 3,600-second cache entry tagged for bundle/product mutations.
- Admin unread counts: 4 polls/minute reduced to 1 poll/minute per mounted sidebar.

Actual HTTP byte savings depend on the database contents, especially image URLs, and must be measured against the deployed site after DNS/database access is available.

## Cache policy and invalidation

- Homepage HTML: ISR every 3,600 seconds; product and hero/bundle mutation paths trigger existing page revalidation.
- Public product detail data: 1,800 seconds, tag `products`; admin product mutations and order stock updates expire this tag immediately. Product detail API uses a 600-second CDN TTL; student and cross-sell endpoints use 900 seconds. All use a 3,600-second stale window. Product list API uses 600 seconds without a search query and 300 seconds for search, with 3,600/1,800-second stale windows respectively.
- Public bundle API responses use a 1,800-second CDN TTL and 3,600-second stale window. Cached bundle data revalidates after 3,600 seconds and is tagged `bundles` and `products`; bundle mutations invalidate bundle data, while product/stock changes invalidate product-tagged entries.
- Product search responses are public and use a 300-second CDN TTL with a 1,800-second stale window. Cache keys include query parameters; arbitrary queries can have lower cache hit rates than the catalogue listing.
- Public health article list API: 1,800-second Data Cache tagged `health-articles`, plus a 1,800-second CDN TTL and 3,600-second stale window. Article detail data is cached for 3,600 seconds and the response uses the same CDN TTL/stale window. View increments use a separate POST. Mutations invalidate the article tag and revalidate `/health`, article paths, and list API paths.
- Public review list API: 3,600-second Data Cache and 1,800-second CDN TTL with 3,600-second stale window; admin moderation invalidates the tagged data and route.
- Private API groups: `private, no-store, max-age=0` in production. Customer cart state remains browser-local and is not placed in a shared server cache.

The API response cache is separate from Next's Data Cache. CDN invalidation behavior must be confirmed on the deployed Vercel project; short TTLs bound stale API content if an edge entry is not purged immediately.

## Database, images, and request processing

- Queries inspected use bounded `take` values and explicit selects on the key public listing paths. No schema/index changes were made because production query plans and database access were unavailable.
- Prisma uses the existing server-only singleton and `PrismaPg` pool configured from environment variables. No database URL or provider was changed.
- Public product image cards intentionally bypass the Next image optimizer for remote URLs, so those requests go directly to the configured image host. Article image components use Next image handling in several places. The image configuration already supports AVIF/WebP and remote patterns. No media URLs or stored images were migrated.
- Source search found no literal image payloads in app code. The read-only database audit could not connect, so base64/data-image values in stored product, bundle, hero, or article rows are **unknown**, not confirmed absent.
- `proxy.ts` already matches only admin/dashboard/inventory/admin API paths. Static assets and public pages are not included; no proxy change was needed.
- Existing Vercel Analytics and Speed Insights are installed. No additional monitoring vendor was added. Use Vercel usage/observability views to compare Fast Origin Transfer and requests by route; inspect function logs for slow routes and response size where available.

## Files modified

- `app/page.tsx`
- `app/api/products/route.ts`
- `app/api/products/public/route.ts`
- `app/api/health/articles/route.ts`
- `app/api/health/articles/[slug]/route.ts`
- `app/api/admin/health/route.ts`
- `app/api/admin/health/[id]/route.ts`
- `app/api/admin/products/route.ts`
- `app/api/admin/products/[id]/route.ts`
- `app/api/admin/reviews/[id]/route.ts`
- `app/api/bundles/route.ts`
- `app/api/bundles/[slug]/route.ts`
- `app/api/products/[id]/route.ts`
- `app/api/products/student/route.ts`
- `app/api/reviews/route.ts`
- `app/api/orders/create/route.ts`
- `app/products/[id]/page.tsx`
- `app/bundles/[slug]/page.tsx`
- `app/robots.ts` (new)
- `lib/public-product-cache.ts` (new)
- `components/sidebar.tsx`
- `next.config.ts`
- `next-env.d.ts` (regenerated by `next typegen` to point at the production route types)

The public article detail GET is cacheable and records view increments through a separate POST. The article page calls that POST after loading the article.

## Remaining work and deployment checks

1. Restore production DNS/network access and a read-only database connection, then run the response-size measurements for home, shop, a product, health hub, an article, and every public GET API. Run the stored image audit without exposing sample product names or IDs.
2. Review Vercel request logs and transfer breakdown by route before calling any route a confirmed source of the reported transfer.
3. Verify deployed cache headers and cache-hit behavior, then exercise product edits, stock decrements, bundle edits, and article edits to confirm the intended freshness on Vercel.
4. Check `/robots.txt` after deployment. It discourages compliant crawlers from requesting APIs but does not replace Vercel Firewall or endpoint rate limits.
5. The normal `npm run build` depends on fetching Inter from Google Fonts and failed here because outbound DNS/network access is unavailable. `next build --webpack` with a temporary local font mock completed compilation, type checking, static generation, and route output. The mock is not the production Inter font, so the ordinary deployment build still needs Google Fonts access.

## Verification performed

- `npm test`: 11 test files passed, 38 tests passed.
- Targeted ESLint on the changed article API route: passed with no errors or warnings.
- Full `npm run lint`: failed with existing errors and warnings across the wider application, including React effect lint errors and JSX escaping errors. Targeted checks for the article cache/view-count changes are listed below.
- `npx tsc --noEmit`: blocked by a stale generated `.next/dev/types/routes.d.ts` (empty file referenced by the generated dev validator). A TypeScript check excluding that stale generated dev directory passed; the webpack build's own TypeScript phase also passed.
- `npm run build`: failed before route output while fetching Inter from Google Fonts. `next build --webpack` with a valid local font mock completed successfully and produced the route table above.
- Production `curl` and database audit: unavailable because the host did not resolve and local DB access was blocked.

This is a targeted optimization pass, not a production-readiness certification. Production bytes, cache-hit rates, origin transfer impact, and full functional flows remain unverified until deployment access is available.

The current `npm test` rerun passed all 11 test files and 38 tests. The current production build rerun failed before compilation because the sandbox could not fetch Inter from Google Fonts. Targeted ESLint passed for `app/api/health/articles/[slug]/route.ts`. `app/health/[slug]/page.tsx` still reports an existing React effect lint error for calling its asynchronous fetch helper directly from `useEffect`; the page's `prefer-const` issue was fixed. Full lint remains blocked by violations across the application.

## Audit update — 2026-12-21

This update reflects the current working tree and supersedes earlier validation notes above where they conflict.

### Additional confirmed findings and changes

| Area | Current finding | Change |
|---|---|---|
| Homepage health article list | The homepage showed one featured article separately and at most three supporting cards, while the client fetched up to 50 summaries in one request. This duplicated the featured article layout and could transfer unnecessary article metadata. | The homepage now requests 12 articles, displays every article on that page in the responsive grid, and offers a cursor-based “Load more articles” action. Each subsequent page is fetched only when requested. |
| Article pagination | The public article endpoint had no cursor paging. | Added an optional cursor, stable ordering by featured status, creation time, and ID, one-row lookahead, and `nextCursor`. The existing category/featured/limit arguments and `health-articles` Data Cache tag remain part of each cached page key. |
| Cart cross-sell | The cart requested 100 public products but rendered at most eight after excluding products already in the cart. | Reduced the endpoint query limit to 24, retaining a cushion for exclusions while cutting the maximum result count by 76 rows (76%). Exact byte savings remain unmeasured because image URL lengths vary. |

The homepage article grid uses one column below the large-screen breakpoint, two columns at large sizes, and three at extra-large sizes. Cover images are rectangular and lazy-loaded by `next/image`; topic labels sit directly under them. The current local preview returned one published article, so a second card could not be demonstrated with the data available in this environment.

### Latest validation

- `npm run build`: passed on 2026-12-21 with network access available for the existing Inter font download.
- `npm test`: 11 files and 38 tests passed on 2026-12-21 after the cursor pagination and cart cross-sell limit changes.
- Targeted ESLint for `app/api/health/articles/route.ts`, `app/api/products/public/route.ts`, and `components/HealthEducationTeaser.tsx`: passed after these edits.
- Full `npm run lint`: still fails across unrelated existing files (21 errors and 24 warnings in this run). The three files changed in this audit update pass targeted ESLint.
- `npx prisma validate`: passed on 2026-12-21; no schema changes were introduced.
- No Vercel request logs, route-level transfer breakdown, production response captures, or production database access are available in this workspace. The 23.25 GB report therefore cannot be attributed to a specific route, image host, API, or bot source, and no before/after production byte or transfer claim is made.
- Manual Vercel verification remains required: inspect `x-vercel-cache` on public GETs, confirm cache-tag invalidation after product/article mutations, and compare Fast Origin Transfer by route after deployment. Public caching and invalidation are implemented in code, but production cache-hit and mutation behavior have not been observed here.

### Remaining confirmed or operational gaps

- `POST /api/reviews` has no rate limit or streaming request-size bound. Adding a meaningful per-customer limit requires confirming Upstash and trusted client-IP configuration; the current in-memory fallback can share one bucket across users in serverless deployments, so a new limit is not enabled without that operational check.
- The broad application lint violations are outside the files changed in this update and remain unresolved.
- Full customer, payment, admin, database mutation, and production cache flows were not end-to-end tested in this environment. Unit tests and the production build do not replace those staging checks.

## Audit update — 2026-12-25

### Additional confirmed findings and changes

| Severity | Area | Confirmed finding | Change |
|---|---|---|---|
| Medium | `/search` | Each debounced query called the product search API from the client and also used `router.replace` to navigate the dynamic server page, whose render repeated the same database search. This created two search paths for one user query. | `SearchPageClient` now updates the shareable URL with the supported native History API. Direct visits still use the server-rendered initial result; interactive typing uses the existing API request without rerendering the page. |
| Low | Admin Health Articles | The server-rendered article index selected full article bodies and all other columns although it only renders ID, title, slug, category, cover image, publish state, and view count. | The page now selects only the seven rendered fields. |

No production traffic breakdown or route-level byte measurements are available, so these are confirmed code inefficiencies, not proven causes of the reported Vercel transfer. The existing cache policy, mutation invalidation, bounded public listings, and proxy matcher were re-reviewed; no change was made to private caching or authorization.

### Verification on 2026-12-25

- `npm test`: 11 test files and 38 tests passed.
- `npx tsc --noEmit`: passed.
- Targeted ESLint for `app/search/SearchPageClient.tsx` and `app/admin/health/page.tsx`: passed.
- Full `npm run lint`: still fails on existing application-wide issues (17 errors and 23 warnings), including React effect rules, unescaped JSX text, an explicit `any`, and unused variables in files outside this pass. The files changed in this update pass targeted ESLint.
- `npm run build`: stopped before compilation because Next could not reach `fonts.googleapis.com` to download the existing Inter font. No font or build configuration was changed to mask this network failure.
- The 38 unit tests are not a full end-to-end test of storefront, payment, customer, and admin flows. Those flows and deployed CDN cache behavior remain unverified in this environment.

### Remaining measurement limits

- Vercel request logs, route-level Fast Origin Transfer data, production response captures, and a production database connection are unavailable here. The 21.4 GB transfer cannot be assigned to a route, image, API, or bot from repository evidence alone.
- Compare Vercel Fast Origin Transfer and request volume by route before and after deployment. Verify `x-vercel-cache` on public GETs and test product/article invalidation in the deployed environment.
- The local production build requires outbound access to Google Fonts unless Inter is deliberately self-hosted as a separate change.
