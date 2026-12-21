import { NextRequest, NextResponse } from 'next/server'
import { unstable_cache } from 'next/cache'
import { prisma } from '@/lib/prisma'

const getCachedHealthArticles = unstable_cache(
  async (
    category: string | undefined,
    featured: boolean,
    limit: number,
    cursor: string | undefined,
  ) => {
    const articles = await prisma.healthArticle.findMany({
      where: {
        isPublished: true,
        ...(category && category !== 'all' && {
          category: { equals: category, mode: 'insensitive' },
        }),
        ...(featured && { isFeatured: true }),
      },
      select: {
        id: true,
        title: true,
        slug: true,
        category: true,
        excerpt: true,
        coverImage: true,
        readTime: true,
        author: true,
        isFeatured: true,
        views: true,
        tags: true,
        createdAt: true,
      },
      orderBy: [{ isFeatured: 'desc' }, { createdAt: 'desc' }, { id: 'asc' }],
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    })

    return articles.map((article) => ({
      ...article,
      createdAt: article.createdAt.toISOString(),
    }))
  },
  ['public-health-article-list'],
  { revalidate: 1800, tags: ['health-articles'] },
)

// Articles are publicly cacheable at the CDN — no user-specific data.
// Remove force-dynamic so s-maxage is respected by Vercel/CDN.

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const rawCategory = searchParams.get('category')?.trim()
    const category = rawCategory ? rawCategory.slice(0, 80) : undefined
    const featured = searchParams.get('featured')
    const cursor = searchParams.get('cursor')?.slice(0, 80) || undefined
    const parsedLimit = Number.parseInt(searchParams.get('limit') || '20', 10)
    const limit = Number.isFinite(parsedLimit)
      ? Math.min(Math.max(parsedLimit, 1), 50)
      : 20

    const results = await getCachedHealthArticles(
      category,
      featured === 'true',
      limit,
      cursor,
    )
    const hasMore = results.length > limit
    const articles = hasMore ? results.slice(0, limit) : results
    const nextCursor = hasMore ? articles.at(-1)?.id ?? null : null

    return NextResponse.json(
      { articles, nextCursor },
      {
        headers: {
          // Public article summaries; keep the stale window bounded so edits
          // become visible promptly even where CDN invalidation is unavailable.
          'Cache-Control': 'public, s-maxage=1800, stale-while-revalidate=3600',
        },
      },
    )
  } catch (error) {
    console.error('Error fetching health articles:', error)
    return NextResponse.json(
      { error: 'Failed to load articles' },
      { status: 500 },
    )
  }
}
