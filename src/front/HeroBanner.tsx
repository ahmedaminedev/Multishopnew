import React, { useEffect, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, Sparkles } from 'lucide-react';
import { useApp } from '../lib/appContext.tsx';
import { useRouter } from '../lib/router.tsx';

export function HeroBanner() {
  const [slideIdx, setSlideIdx] = useState(0);
  const { navigate } = useRouter();
  const { storeSettings } = useApp();

  const slides = Array.isArray(storeSettings?.heroSlides) ? storeSettings.heroSlides : [];

  useEffect(() => {
    if (slideIdx >= slides.length) {
      setSlideIdx(0);
    }
  }, [slides.length, slideIdx]);

  if (!storeSettings) {
    return (
      <section className="rounded-3xl bg-slate-100/80 border border-slate-200/60 min-h-[340px] animate-pulse" />
    );
  }

  if (slides.length === 0) {
    return (
      <section className="relative rounded-3xl overflow-hidden bg-gradient-to-br from-[#F3F6FA] via-[#F9FAFC] to-[#E8EEF5] border border-slate-200/70 shadow-sm px-6 sm:px-12 lg:px-16 py-12">
        <div className="max-w-xl space-y-4">
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
            {storeSettings.storeName}
          </h1>
          {storeSettings.aboutText && (
            <p className="text-slate-600 text-base leading-relaxed">{storeSettings.aboutText}</p>
          )}
          <button
            type="button"
            onClick={() => navigate('/produits')}
            className="inline-flex items-center gap-2.5 px-6 py-3 rounded-full bg-[#0F62FE] hover:bg-blue-700 text-white font-semibold text-sm shadow-sm transition-colors cursor-pointer"
          >
            <span>Voir nos produits</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>
    );
  }

  const slide = slides[slideIdx] || slides[0];
  const prev = () => setSlideIdx((i) => (i - 1 + slides.length) % slides.length);
  const next = () => setSlideIdx((i) => (i + 1) % slides.length);

  return (
    <section className="relative rounded-3xl overflow-hidden bg-gradient-to-br from-[#F3F6FA] via-[#F9FAFC] to-[#E8EEF5] border border-slate-200/70 shadow-sm">
      <div
        className="hidden md:block absolute right-0 bottom-0 w-[32%] h-[58%] bg-[#0F62FE] pointer-events-none"
        style={{ clipPath: 'polygon(100% 0, 0 100%, 100% 100%)' }}
        aria-hidden="true"
      />

      <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 items-center gap-6 px-6 sm:px-12 lg:px-16 py-10 lg:py-14 min-h-[340px]">
        <div className="lg:col-span-6 space-y-5 text-left">
          {slide.badge && (
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-50 border border-blue-100 text-[#0F62FE] text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{slide.badge}</span>
            </div>
          )}

          <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-extrabold text-slate-900 leading-[1.12] tracking-tight text-balance">
            {slide.titleStart}
            {slide.titleHighlight && (
              <span className="text-[#0F62FE] relative inline-block">
                {slide.titleHighlight}
                <svg
                  viewBox="0 0 220 14"
                  className="absolute -bottom-2 left-0 w-full h-3 text-[#0F62FE]"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M3 10C55 3 135 2 217 8"
                    stroke="currentColor"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
            )}
          </h1>

          {slide.subtitle && (
            <p className="text-slate-600 text-base sm:text-lg max-w-md leading-relaxed pt-1">
              {slide.subtitle}
            </p>
          )}

          <div className="pt-1 flex items-center gap-4">
            <button
              type="button"
              onClick={() => navigate(slide.ctaTo || '/produits')}
              className="inline-flex items-center gap-2.5 px-6 py-3 rounded-full bg-[#0F62FE] hover:bg-blue-700 text-white font-semibold text-sm shadow-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>{slide.ctaLabel || 'Voir nos produits'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="lg:col-span-6 flex items-center justify-center relative">
          {slide.image ? (
            <div className="relative w-full max-w-[460px] aspect-[16/10] rounded-2xl overflow-hidden bg-white/90 border border-white shadow-[0_24px_48px_-18px_rgba(15,23,42,0.22)]">
              <img
                src={slide.image}
                alt={slide.titleHighlight || slide.badge || storeSettings.storeName}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          ) : (
            <div className="relative w-full max-w-[420px] h-[230px] sm:h-[260px] flex items-end justify-center">
              <svg
                viewBox="0 0 420 260"
                className="w-full h-full drop-shadow-sm"
                fill="none"
                aria-hidden="true"
              >
                <ellipse cx="95" cy="195" rx="45" ry="12" fill="#CBD5E1" opacity="0.35" />
                <path
                  d="M95 190C95 150 75 120 62 100M95 190C102 145 112 115 128 96M95 190C90 155 95 125 95 88"
                  stroke="#15803D"
                  strokeWidth="4"
                  strokeLinecap="round"
                  opacity="0.7"
                />
                <ellipse cx="62" cy="96" rx="14" ry="8" transform="rotate(-30 62 96)" fill="#22C55E" opacity="0.65" />
                <ellipse cx="128" cy="94" rx="14" ry="8" transform="rotate(28 128 94)" fill="#16A34A" opacity="0.65" />
                <ellipse cx="95" cy="84" rx="10" ry="16" fill="#16A34A" opacity="0.7" />

                <ellipse cx="220" cy="222" rx="115" ry="22" fill="#E2E8F0" />
                <rect x="105" y="182" width="230" height="40" fill="#FFFFFF" />
                <ellipse cx="220" cy="182" rx="115" ry="22" fill="#F8FAFC" stroke="#E2E8F0" strokeWidth="1.5" />

                <path
                  d="M148 135C148 82 185 52 215 52C245 52 278 82 278 135"
                  stroke="#1E293B"
                  strokeWidth="16"
                  strokeLinecap="round"
                />
                <path
                  d="M152 135C152 86 186 58 215 58C244 58 274 86 274 135"
                  stroke="#334155"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
                <rect x="132" y="118" width="32" height="58" rx="16" fill="#0F172A" />
                <rect x="156" y="124" width="12" height="46" rx="6" fill="#334155" />
                <rect x="262" y="118" width="32" height="58" rx="16" fill="#0F172A" />
                <rect x="258" y="124" width="12" height="46" rx="6" fill="#334155" />

                <rect x="284" y="42" width="94" height="176" rx="18" fill="#0F172A" />
                <rect x="290" y="48" width="82" height="164" rx="13" fill="url(#phoneScreen)" />
                <rect x="318" y="53" width="26" height="6" rx="3" fill="#0F172A" />
                <circle cx="331" cy="128" r="24" stroke="#E0E7FF" strokeWidth="1.5" opacity="0.7" />
                <defs>
                  <linearGradient id="phoneScreen" x1="290" y1="48" x2="372" y2="212" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#818CF8" />
                    <stop offset="0.5" stopColor="#4338CA" />
                    <stop offset="1" stopColor="#0F172A" />
                  </linearGradient>
                </defs>
              </svg>
            </div>
          )}
        </div>
      </div>

      {slides.length > 1 && (
        <>
          <button
            type="button"
            onClick={prev}
            aria-label="Diapositive précédente"
            className="hidden sm:flex absolute left-4 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-slate-700 shadow-sm border border-slate-200 items-center justify-center transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={next}
            aria-label="Diapositive suivante"
            className="hidden sm:flex absolute right-4 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-slate-700 shadow-sm border border-slate-200 items-center justify-center transition-colors cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          <div className="absolute bottom-4 left-6 sm:left-12 z-20 flex items-center gap-1.5">
            {slides.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setSlideIdx(idx)}
                aria-label={`Aller à la diapositive ${idx + 1}`}
                className={`h-2 rounded-full transition-all cursor-pointer ${
                  idx === slideIdx ? 'w-5 bg-[#0F62FE]' : 'w-2 bg-slate-300 hover:bg-slate-400'
                }`}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
