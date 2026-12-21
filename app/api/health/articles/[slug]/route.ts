import { NextRequest, NextResponse } from 'next/server'
import { getCachedHealthArticleBySlug } from '@/lib/public-product-cache'
import { prisma } from '@/lib/prisma'

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await params
    const article = await getCachedHealthArticleBySlug(slug)

    if (!article) {
      return NextResponse.json({ error: 'Article not found' }, { status: 404 })
    }

    return NextResponse.json(
      { article },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=1800, stale-while-revalidate=3600',
        },
      },
    )
  } catch (error) {
    console.error('Error fetching health article:', error)
    return NextResponse.json(
      { error: 'Failed to load article' },
      { status: 500 },
    )
  }
}

// Keep view counting out of the cacheable GET path. A CDN hit can serve the
// article without invoking this handler, while this small POST records a view.
export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await params
    const result = await prisma.healthArticle.updateMany({
      where: { slug, isPublished: true },
      data: { views: { increment: 1 } },
    })

    if (result.count === 0) {
      return NextResponse.json({ error: 'Article not found' }, { status: 404 })
    }

    return new NextResponse(null, { status: 204 })
  } catch (error) {
    console.error('Error recording health article view:', error)
    return NextResponse.json({ error: 'Failed to record article view' }, { status: 500 })
  }
}
