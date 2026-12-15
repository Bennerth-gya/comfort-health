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
| Other public product and bundle GETs | Product-by-id, student product, and bundle-by-slug GETs were explicitly dynamic and had no shared-cache policy. The student endpoint also accepted malformed or excessively high limits. | Added 60-second CDN TTLs (300-second stale window), clamped the student endpoint to 1–48 results, and added a collection length bound. Bundle listing stale time is now bounded at 10 minutes. Product mutation handlers invalidate related paths/tags. |
| Public reviews | The review list was bounded at 10 but permitted a 24-hour stale window; moderation did not revalidate it. | Bounded stale time at 10 minutes and revalidated the list after moderation or deletion. |
| Product detail | `/products/[id]` queried the public product row on each render despite the data being shared. | Added a 5-minute tagged Data Cache for public product details. Admin create/update/delete already invalidated the `products` tag; order creation now invalidates it after stock is decremented. Related products remain a bounded query (`take: 6`). |
| Bundle detail | The detail page forced dynamic rendering and separately queried the bundle for metadata and page content. | Removed the forced dynamic flag and added a 10-minute cached bundle lookup shared by metadata and page rendering, tagged for both bundle and product changes. Existing bundle mutations already invalidate those tags. |
| Health article API | The public list accepted an unbounded `limit`; its CDN stale window was 24 hours. Article mutations did not revalidate public paths consistently. | Capped list responses at 50; added a 30-minute tagged Data Cache; reduced the public list CDN cache to 5 minutes with a 10-minute stale window; create/edit/delete now invalidate the article tag and revalidate public paths. The detail GET remains uncached because it increments a view count on every request. |
| Admin unread counts | The admin sidebar fetched counts every 15 seconds although the values are informational. | Changed polling to once per minute. |
| Private API responses | Sensitive API groups had no explicit no-store policy in `next.config.ts`. | Added production `private, no-store` headers for admin, support, order, auth, and AI-guide API paths. |
| Crawler guidance | No robots route existed. | Added `/robots.txt` guidance to keep compliant crawlers out of `/api/`. This is crawler guidance, not a firewall or abuse-control mechanism. |

### Before/after evidence

No production response-size measurements are available, so byte reductions are not claimed. The code-level work is measurable as follows:

- Homepage regeneration: up to one database query removed when featured products exist (the fallback list query); retained when it is needed.
- Product search/list API: 5 unused serialized fields removed per product result.
- Cart cross-sell API: 6 unused serialized fields removed per product result, still bounded to 100 products.
- Product detail database read: shared public data is cached for 300 seconds and invalidated by product edits and stock decrements.
- Bundle detail: metadata and page data share a 600-second cache entry tagged for bundle/product mutations.
- Admin unread counts: 4 polls/minute reduced to 1 poll/minute per mounted sidebar.

Actual HTTP byte savings depend on the database contents, especially image URLs, and must be measured against the deployed site after DNS/database access is available.

## Cache policy and invalidation

- Homepage HTML: ISR every 3,600 seconds; product and hero/bundle mutation paths trigger existing page revalidation.
- Public product detail data: 300 seconds, tag `products`; admin product mutations and order stock updates expire this tag immediately. Product detail, student-product, and product-list APIs use a 60-second CDN TTL with a 300-second stale window. The cross-sell endpoint retains its existing 300-second TTL and now has a 600-second stale window.
- Public bundle detail API: 60-second CDN TTL with a 300-second stale window. Public bundle detail page data: 600 seconds, tags `bundles` and `products`; existing bundle mutations invalidate bundle data, while product/stock changes invalidate product-tagged entries. Bundle list API retains a 600-second TTL with a 600-second stale window.
- Product search responses remain `private, no-store` because arbitrary user queries create high-cardinality cache keys.
- Public health article list API: 1,800-second Data Cache tagged `health-articles`, plus a 300-second CDN TTL and 600-second stale window. The article detail API remains uncached because each GET also increments a view counter. Mutations invalidate the article tag and revalidate `/health`, article paths, and list API paths.
- Public review list API: 300-second TTL and 600-second stale window; admin moderation invalidates its route.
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

`app/api/health/articles/[slug]/route.ts` was inspected but left unchanged so the article view counter continues to increment per request.

## Remaining work and deployment checks

1. Restore production DNS/network access and a read-only database connection, then run the response-size measurements for home, shop, a product, health hub, an article, and every public GET API. Run the stored image audit without exposing sample product names or IDs.
2. Review Vercel request logs and transfer breakdown by route before calling any route a confirmed source of the reported transfer.
3. Verify deployed cache headers and cache-hit behavior, then exercise product edits, stock decrements, bundle edits, and article edits to confirm the intended freshness on Vercel.
4. Check `/robots.txt` after deployment. It discourages compliant crawlers from requesting APIs but does not replace Vercel Firewall or endpoint rate limits.
5. The normal `npm run build` depends on fetching Inter from Google Fonts and failed here because outbound DNS/network access is unavailable. `next build --webpack` with a temporary local font mock completed compilation, type checking, static generation, and route output. The mock is not the production Inter font, so the ordinary deployment build still needs Google Fonts access.

## Verification performed

- `npm test`: 11 test files passed, 38 tests passed.
- ESLint on changed source files: 0 errors (6 existing unused-variable/parameter warnings in API handlers).
- Full `npm run lint`: failed with 24 errors and 26 warnings across existing files outside this change set, including React effect lint errors and JSX escaping errors. No unrelated lint cleanup was made.
- `npx tsc --noEmit`: blocked by a stale generated `.next/dev/types/routes.d.ts` (empty file referenced by the generated dev validator). A TypeScript check excluding that stale generated dev directory passed; the webpack build's own TypeScript phase also passed.
- `npm run build`: failed before route output while fetching Inter from Google Fonts. `next build --webpack` with a valid local font mock completed successfully and produced the route table above.
- Production `curl` and database audit: unavailable because the host did not resolve and local DB access was blocked.

This is a targeted optimization pass, not a production-readiness certification. Production bytes, cache-hit rates, origin transfer impact, and full functional flows remain unverified until deployment access is available.
