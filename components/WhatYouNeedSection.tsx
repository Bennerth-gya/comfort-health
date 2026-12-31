"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  BandageAdhesive,
  EmergencyPost,
  Headache,
  Mosquito,
  Pills2,
  WashHands,
  Woman,
  type HealthIcon,
} from "@healthicons/react";
import {
  ArrowRight,
  ArrowUpRight,
  LayoutGrid,
} from "lucide-react";

type NeedItem = {
  label: string;
  description: string;
  href: string;
  icon: HealthIcon;
  iconBg: string;
  iconColor: string;
  accentGlow: string;
  hoverBorder: string;
};

const HEALTH_NEEDS: NeedItem[] = [
  {
    label: "First Aid",
    description: "Antiseptics, plasters & home emergency basics",
    href: "/shop-page?q=first+aid",
    icon: EmergencyPost,
    iconBg: "bg-[#eaf7ef]",
    iconColor: "text-[#15803d]",
    accentGlow: "from-[#dcfce7]/70 via-transparent to-transparent",
    hoverBorder: "hover:border-[#86efac]",
  },
  {
    label: "Personal Care",
    description: "Daily hygiene, skincare & gentle body essentials",
    href: "/shop-page?q=personal+care",
    icon: WashHands,
    iconBg: "bg-[#ecf8f6]",
    iconColor: "text-[#0f766e]",
    accentGlow: "from-[#ccfbf1]/65 via-transparent to-transparent",
    hoverBorder: "hover:border-[#99f6e4]",
  },
  {
    label: "Malaria Care",
    description: "Rapid test kits, treatments & prevention",
    href: "/shop-page?q=malaria",
    icon: Mosquito,
    iconBg: "bg-[#fef7e6]",
    iconColor: "text-[#b45309]",
    accentGlow: "from-[#fef3c7]/75 via-transparent to-transparent",
    hoverBorder: "hover:border-[#fde68a]",
  },
  {
    label: "Pain Relief",
    description: "Fast relief for headaches, fever & body aches",
    href: "/shop-page?q=pain+relief",
    icon: Headache,
    iconBg: "bg-[#fef0ef]",
    iconColor: "text-[#c2410c]",
    accentGlow: "from-[#ffedd5]/75 via-transparent to-transparent",
    hoverBorder: "hover:border-[#fdba74]",
  },
  {
    label: "Women's Care",
    description: "Discreet feminine hygiene & wellness essentials",
    href: "/shop-page?q=women",
    icon: Woman,
    iconBg: "bg-[#fdf1f5]",
    iconColor: "text-[#be185d]",
    accentGlow: "from-[#fce7f3]/75 via-transparent to-transparent",
    hoverBorder: "hover:border-[#f9a8d4]",
  },
  {
    label: "Vitamins",
    description: "Daily multivitamins, energy & immune support",
    href: "/shop-page?q=vitamins",
    icon: Pills2,
    iconBg: "bg-[#fefae8]",
    iconColor: "text-[#a16207]",
    accentGlow: "from-[#fef9c3]/75 via-transparent to-transparent",
    hoverBorder: "hover:border-[#fde047]",
  },
  {
    label: "Wound Care",
    description: "Sterile gauze, dressings & healing ointments",
    href: "/shop-page?q=wound",
    icon: BandageAdhesive,
    iconBg: "bg-[#eef6ff]",
    iconColor: "text-[#1d4ed8]",
    accentGlow: "from-[#dbeafe]/75 via-transparent to-transparent",
    hoverBorder: "hover:border-[#93c5fd]",
  },
];

export default function WhatYouNeedSection() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const carouselRef = useRef<HTMLDivElement | null>(null);
  const pauseCarouselRef = useRef(false);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    const carousel = carouselRef.current;
    if (!carousel || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let frame = 0;
    let lastTime = 0;
    let direction = 1;
    let visible = true;
    const previousSnapType = carousel.style.scrollSnapType;
    carousel.style.scrollSnapType = "none";
    const mobile = window.matchMedia("(max-width: 767px)");
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    observer.observe(carousel);

    const animate = (time: number) => {
      if (visible && !pauseCarouselRef.current) {
        const elapsed = lastTime ? Math.min(time - lastTime, 40) : 0;
        const maxScroll = carousel.scrollWidth - carousel.clientWidth;
        if (maxScroll > 0) {
          carousel.scrollLeft += direction * elapsed * 0.055;
          if (carousel.scrollLeft >= maxScroll - 1) direction = -1;
          if (carousel.scrollLeft <= 1) direction = 1;
        }
      }
      lastTime = time;
      frame = requestAnimationFrame(animate);
    };

    const updateAnimation = () => {
      if (mobile.matches && !frame) {
        frame = requestAnimationFrame(animate);
      } else if (!mobile.matches && frame) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
      lastTime = 0;
    };
    mobile.addEventListener("change", updateAnimation);
    updateAnimation();
    return () => {
      cancelAnimationFrame(frame);
      mobile.removeEventListener("change", updateAnimation);
      observer.disconnect();
      carousel.style.scrollSnapType = previousSnapType;
    };
  }, []);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReducedMotion) {
      const id = window.setTimeout(() => setRevealed(true), 0);
      return () => window.clearTimeout(id);
    }

    const node = sectionRef.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      const id = window.setTimeout(() => setRevealed(true), 0);
      return () => window.clearTimeout(id);
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setRevealed(true);
          observer.disconnect();
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -30px 0px" },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <section
      ref={sectionRef}
      aria-labelledby="what-you-need-heading"
      className="px-3 pt-6 pb-2 md:mx-auto md:max-w-7xl md:px-6 md:pt-9 md:pb-4"
    >
      {/* Editorial Section Header */}
      <div className="mb-4 flex flex-col gap-2 md:mb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#15803d]">
              Browse by Need
            </p>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#ecfdf5] px-2.5 py-0.5 text-[11px] font-semibold text-[#15803d] md:hidden">
              Swipe to see more
              <ArrowRight className="swipe-hint-nudge h-3 w-3" />
            </span>
          </div>
          <h2
            id="what-you-need-heading"
            className="mt-1 text-[22px] font-bold tracking-tight text-[#0f2318] md:text-[28px]"
          >
            What do you need today?
          </h2>
          <p className="mt-1 text-[13px] leading-relaxed text-[#4d675f] md:text-[15px]">
            Select a care area to find trusted, pharmacist-stocked products quickly.
          </p>
        </div>

        <Link
          href="/shop-page"
          className="group hidden w-fit items-center gap-1.5 rounded-full border border-[#d4e7da] bg-white px-4 py-2 text-[13px] font-semibold text-[#15803d] shadow-2xs transition hover:border-[#15803d] hover:bg-[#f0fdf4] md:inline-flex"
        >
          <span>View full catalog</span>
          <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
        </Link>
      </div>

      {/* Swipeable Care Carousel on Mobile, 2x4 / 4x2 Care Grid on Desktop */}
      <div
        ref={carouselRef}
        onPointerEnter={() => { pauseCarouselRef.current = true; }}
        onPointerLeave={() => { pauseCarouselRef.current = false; }}
        onFocus={() => { pauseCarouselRef.current = true; }}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
            pauseCarouselRef.current = false;
          }
        }}
        className="scrollbar-hide -mx-3 flex snap-x snap-mandatory scroll-pl-3 gap-3 overflow-x-auto px-3 pb-2 md:mx-0 md:grid md:grid-cols-2 md:gap-4 md:overflow-visible md:px-0 md:pb-0 lg:grid-cols-4"
        style={{ WebkitOverflowScrolling: "touch" }}
        aria-label="Browse by need"
      >
        {HEALTH_NEEDS.map((need, index) => {
          const Icon = need.icon;
          return (
            <Link
              key={need.label}
              href={need.href}
              style={{
                transitionDelay: revealed ? `${index * 55}ms` : "0ms",
              }}
              className={`group relative flex min-h-[156px] w-[66vw] min-w-[210px] max-w-[250px] shrink-0 snap-start flex-col justify-between overflow-hidden rounded-2xl border border-[#e3ebe5] bg-white p-4 shadow-[0_4px_16px_-8px_rgba(15,35,24,0.08)] transition-all duration-500 ease-out md:min-h-[162px] md:w-auto md:min-w-0 md:max-w-none md:shrink md:p-5 ${need.hoverBorder} hover:-translate-y-1 hover:shadow-[0_16px_30px_-14px_rgba(15,35,24,0.16)] active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803d] focus-visible:ring-offset-2 ${
                revealed
                  ? "translate-y-0 opacity-100"
                  : "translate-y-4 opacity-0"
              }`}
            >
              {/* Soft botanical radial wash on hover */}
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${need.accentGlow} opacity-50 transition-opacity duration-300 group-hover:opacity-100`}
              />

              {/* Top row: custom tinted icon + subtle diagonal arrow */}
              <div className="relative z-10 flex items-start justify-between gap-2">
                <div
                  className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl ${need.iconBg} ${need.iconColor} ring-1 ring-black/5 transition-transform duration-300 ease-out group-hover:scale-110 group-hover:-rotate-3`}
                >
                  <Icon aria-hidden="true" className="shrink-0" size={32} variant="outline" />
                </div>

                <span
                  aria-hidden="true"
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-[#f8faf8] text-[#6a7e72] transition-all duration-300 group-hover:bg-[#0f2318] group-hover:text-white"
                >
                  <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </span>
              </div>

              {/* Bottom row: clear title + human description */}
              <div className="relative z-10 mt-auto pt-4">
                <h3 className="min-h-6 text-[15px] font-bold leading-snug text-[#0f2318] sm:text-[17px]">
                  {need.label}
                </h3>
                <p className="mt-1 min-h-10 line-clamp-2 text-[12px] leading-relaxed text-[#556d60] sm:text-[13px]">
                  {need.description}
                </p>
              </div>
            </Link>
          );
        })}

        {/* 8th Spotlight Card: Browse Full Catalog */}
        <Link
          href="/shop-page"
          style={{
            transitionDelay: revealed ? `${HEALTH_NEEDS.length * 55}ms` : "0ms",
          }}
          className={`group relative flex min-h-[156px] w-[66vw] min-w-[210px] max-w-[250px] shrink-0 snap-start flex-col justify-between overflow-hidden rounded-2xl border border-[#1f4730] bg-gradient-to-br from-[#0f2318] via-[#133322] to-[#15803d] p-4 text-white shadow-[0_12px_28px_-12px_rgba(15,35,24,0.45)] transition-all duration-500 ease-out md:min-h-[162px] md:w-auto md:min-w-0 md:max-w-none md:shrink md:p-5 hover:-translate-y-1 hover:shadow-[0_18px_36px_-12px_rgba(21,128,61,0.4)] active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803d] focus-visible:ring-offset-2 ${
            revealed ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0"
          }`}
        >
          {/* Ambient softly floating highlight */}
          <div
            aria-hidden="true"
            className="need-ambient-float pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full bg-[#4ade80]/20 blur-2xl"
          />

          <div className="relative z-10 flex items-start justify-between gap-2">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-[#86efac] backdrop-blur-xs transition-transform duration-300 group-hover:scale-110">
              <LayoutGrid aria-hidden="true" className="h-8 w-8 shrink-0" strokeWidth={2} />
            </div>

            <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-[#bbf7d0] transition-colors group-hover:bg-white group-hover:text-[#0f2318]">
              Shop all
              <ArrowRight className="h-3 w-3 transition-transform duration-300 group-hover:translate-x-0.5" />
            </span>
          </div>

          <div className="relative z-10 mt-auto pt-4">
            <h3 className="min-h-6 text-[15px] font-bold leading-snug text-white sm:text-[17px]">
              Browse All
            </h3>
            <p className="mt-1 min-h-10 line-clamp-2 text-[12px] leading-relaxed text-[#bbf7d0]/85 sm:text-[13px]">
              Explore every medicine, vitamin & daily health essential
            </p>
          </div>
        </Link>
      </div>
    </section>
  );
}
