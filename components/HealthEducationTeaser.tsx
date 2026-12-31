'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, BookOpenText, Clock3, HeartPulse, Search } from 'lucide-react'

type Article = {
  id: string
  title: string
  slug: string
  category: string
  excerpt: string
  coverImage?: string | null
  readTime: string
  isFeatured: boolean
  createdAt?: string
}

const CATEGORY_OPTIONS = [
  'all',
  'Malaria',
  'Mental Health',
  'Medications',
  'Nutrition',
  'Sexual Health',
  'Fitness',
  "Women's Health",
  'First Aid',
] as const

const CATEGORY_ACCENTS: Record<string, { chip: string; badge: string; text: string }> = {
  Malaria: { chip: '#e8f7f1', badge: '#daf3ea', text: '#0f8a67' },
  Medications: { chip: '#eef3ff', badge: '#e0ebff', text: '#2f5cc7' },
  'Mental Health': { chip: '#f3ecff', badge: '#ece2ff', text: '#6a42c0' },
  Nutrition: { chip: '#fff7df', badge: '#fef1be', text: '#ad7b0a' },
  'Sexual Health': { chip: '#fff0f5', badge: '#fce5f0', text: '#bf3d6b' },
  Fitness: { chip: '#edf8ff', badge: '#dfeeff', text: '#1e6bbd' },
  "Women's Health": { chip: '#fff1ef', badge: '#ffe4df', text: '#c2513d' },
  'First Aid': { chip: '#edfefe', badge: '#dcfbfb', text: '#0e8c9a' },
  all: { chip: '#eaf7f0', badge: '#dcfce7', text: '#0f8a67' },
}

const DEFAULT_FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1584515933487-779824d29309?auto=format&fit=crop&w=1200&q=80'

function getCategoryAccent(category: string) {
  return CATEGORY_ACCENTS[category] ?? CATEGORY_ACCENTS.all
}

function LoadingSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: 3 }).map((_, index) => (
        <div key={index} className="overflow-hidden rounded-[20px] border border-[#e5eee8] bg-white">
          <div className="aspect-[16/10] animate-pulse bg-[#edf4ef]" />
          <div className="space-y-3 p-4">
            <div className="h-5 w-24 animate-pulse rounded-full bg-[#edf4ef]" />
            <div className="h-5 w-4/5 animate-pulse rounded-full bg-[#edf4ef]" />
            <div className="h-4 w-full animate-pulse rounded-full bg-[#edf4ef]" />
          </div>
        </div>
      ))}
    </div>
  )
}

export default function HealthEducationTeaser() {
  const articlesRef = useRef<HTMLDivElement | null>(null)
  const pauseCarouselRef = useRef(false)
  const [articles, setArticles] = useState<Article[]>([])
  const [activeCategory, setActiveCategory] = useState<(typeof CATEGORY_OPTIONS)[number]>('all')
  const [loading, setLoading] = useState(true)
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [loadingMore, setLoadingMore] = useState(false)
  const [loadMoreError, setLoadMoreError] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (loading) return
    const carousel = articlesRef.current
    if (!carousel || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    let frame = 0
    let lastTime = 0
    let direction = 1
    let visible = true
    const previousSnapType = carousel.style.scrollSnapType
    carousel.style.scrollSnapType = 'none'
    const mobile = window.matchMedia('(max-width: 767px)')
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
    })
    observer.observe(carousel)

    const animate = (time: number) => {
      if (visible && !pauseCarouselRef.current) {
        const elapsed = lastTime ? Math.min(time - lastTime, 40) : 0
        const maxScroll = carousel.scrollWidth - carousel.clientWidth
        if (maxScroll > 0) {
          carousel.scrollLeft += direction * elapsed * 0.055
          if (carousel.scrollLeft >= maxScroll - 1) direction = -1
          if (carousel.scrollLeft <= 1) direction = 1
        }
      }
      lastTime = time
      frame = requestAnimationFrame(animate)
    }

    const updateAnimation = () => {
      if (mobile.matches && !frame) {
        frame = requestAnimationFrame(animate)
      } else if (!mobile.matches && frame) {
        cancelAnimationFrame(frame)
        frame = 0
      }
      lastTime = 0
    }
    mobile.addEventListener('change', updateAnimation)
    updateAnimation()
    return () => {
      cancelAnimationFrame(frame)
      mobile.removeEventListener('change', updateAnimation)
      observer.disconnect()
      carousel.style.scrollSnapType = previousSnapType
    }
  }, [loading])

  useEffect(() => {
    let isMounted = true

    const load = async () => {
      try {
        setLoading(true)
        setError(null)

        const response = await fetch('/api/health/articles?limit=12')
        if (!response.ok) {
          throw new Error('Unable to load health articles')
        }

        const data = await response.json()

        if (isMounted) {
          setArticles(Array.isArray(data.articles) ? data.articles : [])
          setNextCursor(typeof data.nextCursor === 'string' ? data.nextCursor : null)
        }
      } catch (loadError) {
        if (isMounted) {
          setArticles([])
          setError(loadError instanceof Error ? loadError.message : 'Health education is temporarily unavailable.')
        }
      } finally {
        if (isMounted) {
          setLoading(false)
        }
      }
    }

    void load()

    return () => {
      isMounted = false
    }
  }, [])

  const loadMoreArticles = async () => {
    if (!nextCursor || loadingMore) return

    setLoadingMore(true)
    setLoadMoreError(false)

    try {
      const params = new URLSearchParams({ limit: '12', cursor: nextCursor })
      const response = await fetch(`/api/health/articles?${params.toString()}`)
      if (!response.ok) throw new Error('Unable to load more health articles')

      const data = await response.json()
      const nextArticles: Article[] = Array.isArray(data.articles) ? data.articles : []

      setArticles((current) => {
        const existingIds = new Set(current.map((article) => article.id))
        return [...current, ...nextArticles.filter((article) => !existingIds.has(article.id))]
      })
      setNextCursor(typeof data.nextCursor === 'string' ? data.nextCursor : null)
    } catch {
      setLoadMoreError(true)
    } finally {
      setLoadingMore(false)
    }
  }

  const filteredArticles = useMemo(() => {
    if (activeCategory === 'all') {
      return articles
    }

    return articles.filter((article) => article.category === activeCategory)
  }, [activeCategory, articles])

  const displayCategoryLabels = useMemo(() => {
    const uniqueCategories = Array.from(new Set(articles.map((article) => article.category))).filter(Boolean)
    return CATEGORY_OPTIONS.filter((option) => option === 'all' || uniqueCategories.includes(option)).slice(0, 8)
  }, [articles])

  return (
    <section className="mb-5 px-3 md:mb-6 md:px-0" aria-label="Health education">
      <div className="mb-3 flex items-start justify-between gap-3 md:mb-4">
        <div className="min-w-0">
          <div className="mb-1.5 flex items-center gap-2 text-[#15803d]">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#ecfdf5] text-[#15803d]">
              <HeartPulse className="h-4 w-4" />
            </span>
            <span className="text-[12px] font-bold uppercase tracking-[0.12em] text-[#15803d] md:text-[13px]">
              Health Education
            </span>
          </div>
          <h2 className="text-[17px] font-bold leading-tight text-[#0f2318] md:text-[22px]">
            Practical health information from ComfortHealth
          </h2>
        </div>

        <Link
          href="/health"
          className="inline-flex items-center gap-1 rounded-full px-2 py-2 text-[12px] font-semibold text-[#15803d] transition-colors hover:text-[#0f5e37] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#15803d] focus-visible:ring-offset-2"
        >
          View all articles
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="mb-4 flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] md:mb-5">
        {CATEGORY_OPTIONS.filter((option) => option === 'all' || displayCategoryLabels.includes(option)).map((option) => {
          const isActive = activeCategory === option

          return (
            <button
              key={option}
              type="button"
              onClick={() => setActiveCategory(option)}
              aria-pressed={isActive}
              className="shrink-0 rounded-full border px-3 py-2 text-[12px] font-semibold transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#15803d] focus-visible:ring-offset-2 md:text-sm"
              style={{
                backgroundColor: isActive ? '#15803d' : '#ffffff',
                borderColor: isActive ? '#15803d' : '#dfeae3',
                color: isActive ? '#ffffff' : '#0f2318',
                boxShadow: isActive ? '0 8px 18px rgba(21, 128, 61, 0.12)' : 'none',
              }}
            >
              {option === 'all' ? 'All' : option}
            </button>
          )
        })}
      </div>

      {loading ? (
        <LoadingSkeleton />
      ) : error ? (
        <div className="rounded-[22px] border border-[#e5eee8] bg-white p-5 shadow-[0_10px_24px_rgba(15,35,24,0.03)]">
          <div className="flex items-start gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#ecfdf5] text-[#15803d]">
              <BookOpenText className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-[#0f2318]">Health education is temporarily unavailable.</h3>
              <p className="mt-2 text-sm leading-6 text-[#4d675f]">Please try again shortly.</p>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="mt-4 inline-flex items-center justify-center rounded-full bg-[#15803d] px-4 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#15803d] focus-visible:ring-offset-2"
              >
                Try again
              </button>
            </div>
          </div>
        </div>
      ) : filteredArticles.length === 0 ? (
        <div className="rounded-[22px] border border-dashed border-[#cfe0d5] bg-white p-5 shadow-[0_10px_24px_rgba(15,35,24,0.03)]">
          <div className="flex items-start gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#ecfdf5] text-[#15803d]">
              <Search className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-[#0f2318]">
                {activeCategory === 'all' ? 'No articles yet' : `No ${activeCategory} articles yet`}
              </h3>
              <p className="mt-2 text-sm leading-6 text-[#4d675f]">
                {activeCategory === 'all'
                  ? 'New health education content is added regularly.'
                  : 'Try another topic to see more health education articles.'}
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div
          ref={articlesRef}
          onPointerEnter={() => { pauseCarouselRef.current = true }}
          onPointerLeave={() => { pauseCarouselRef.current = false }}
          onFocus={() => { pauseCarouselRef.current = true }}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
              pauseCarouselRef.current = false
            }
          }}
          className="scrollbar-hide -mx-3 flex snap-x snap-mandatory gap-4 overflow-x-auto px-3 pb-2 md:mx-0 md:grid md:grid-cols-1 md:overflow-visible md:px-0 md:pb-0 lg:grid-cols-2 xl:grid-cols-3"
          aria-label="Health and information articles"
        >
          {filteredArticles.map((article) => {
            const accent = getCategoryAccent(article.category)

            return (
              <Link
                key={article.id}
                href={`/health/${article.slug}`}
                className="group w-[82vw] min-w-[260px] max-w-[360px] shrink-0 snap-start overflow-hidden rounded-[20px] border border-[#e5eee8] bg-white shadow-[0_8px_18px_rgba(15,35,24,0.025)] transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_12px_24px_rgba(15,35,24,0.06)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#15803d] focus-visible:ring-offset-2 md:w-auto md:min-w-0 md:max-w-none md:shrink"
              >
                <div className="relative aspect-[16/10] overflow-hidden">
                  <Image
                    src={article.coverImage || DEFAULT_FALLBACK_IMAGE}
                    alt={article.title}
                    fill
                    className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    sizes="(max-width: 639px) 100vw, (max-width: 1279px) 50vw, 33vw"
                    unoptimized
                  />
                </div>

                <div className="p-4">
                  <span
                    className="mb-2 inline-block rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em]"
                    style={{
                      backgroundColor: accent.badge,
                      color: accent.text,
                    }}
                  >
                    {article.category}
                  </span>

                  <h3 className="text-[15px] font-bold leading-snug text-[#0f2318] line-clamp-2 md:text-base">
                    {article.title}
                  </h3>

                  <p className="mt-2 text-sm leading-6 text-[#4d675f] line-clamp-2">{article.excerpt}</p>

                  <div className="mt-3 flex items-center justify-between gap-3 border-t border-[#edf1ee] pt-3">
                    <span className="inline-flex items-center gap-1.5 text-[11px] text-[#4d675f]">
                      <Clock3 className="h-3.5 w-3.5 text-[#15803d]" />
                      {article.readTime}
                    </span>

                    <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#15803d]">
                      Read article
                      <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </div>
              </Link>
            )
          })}
        </div>
      )}

      {!loading && !error && nextCursor ? (
        <div className="mt-5 flex flex-col items-center gap-2">
          {loadMoreError ? (
            <p role="status" className="text-sm text-[#8a3c32]">
              Could not load more articles. Please try again.
            </p>
          ) : null}
          <button
            type="button"
            onClick={() => void loadMoreArticles()}
            disabled={loadingMore}
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-full border border-[#cfe0d5] bg-white px-5 py-2 text-sm font-semibold text-[#15803d] transition hover:border-[#15803d] hover:bg-[#f0fdf4] disabled:cursor-wait disabled:opacity-60"
          >
            {loadingMore ? 'Loading articles…' : loadMoreError ? 'Try again' : 'Load more articles'}
            {!loadingMore ? <ArrowRight className="h-4 w-4" /> : null}
          </button>
        </div>
      ) : null}
    </section>
  )
}
