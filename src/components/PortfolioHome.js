'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import {
  PORTFOLIO_CATEGORIES,
  PORTFOLIO_WORKS,
  STORY_DATA,
  STUDIO_PROFILE,
} from '@/data/portfolioData';
import '@/app/portfolio.css';

// 3 Hero slides: index 0 (left), index 1 (center cover — default), index 2 (right)
const HERO_LEFT_SLIDE = {
  id: 'hero-left',
  src: STUDIO_PROFILE.heroReveal.src,
  alt: STUDIO_PROFILE.heroReveal.alt,
  tag: 'SAMPLE · SLIDE 01 (16:9)',
  time: STUDIO_PROFILE.heroReveal.time,
  caption: STUDIO_PROFILE.heroReveal.caption,
  category: 'FEATURED',
  moodClass: 'pf-hero-mood-left',
};

const HERO_RIGHT_SLIDE = {
  id: 'hero-right',
  src: PORTFOLIO_WORKS[0].src,
  alt: PORTFOLIO_WORKS[0].title,
  tag: 'SAMPLE · SLIDE 03 (16:9)',
  time: PORTFOLIO_WORKS[0].time,
  caption: `${PORTFOLIO_WORKS[0].title} · ${PORTFOLIO_WORKS[0].location}`,
  category: PORTFOLIO_WORKS[0].category.toUpperCase(),
  moodClass: 'pf-hero-mood-right',
};

const HERO_TOTAL_SLIDES = 3;
const HERO_CENTER_INDEX = 1;

function EditorialPhoto({ src, alt, tag, moodIndex = 0, customMoodClass = '', eager = false, imgStyle = undefined }) {
  if (src) {
    return (
      <img
        src={src}
        alt={alt}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        className="pf-img-full"
        style={imgStyle}
      />
    );
  }

  const moodClass = customMoodClass || `pf-mood-${moodIndex % 6}`;
  return (
    <div className={`pf-demo-frame ${moodClass}`} role="img" aria-label={alt}>
      {tag && <span className="pf-demo-tag">{tag}</span>}
    </div>
  );
}

function getHeroImgStyle(slideStyle) {
  const fit = slideStyle?.fit === 'contain' ? 'contain' : 'cover';
  const posY = Number.isFinite(Number(slideStyle?.posY)) ? Number(slideStyle.posY) : 50;
  const zoom = Number.isFinite(Number(slideStyle?.zoom)) ? Number(slideStyle.zoom) : 100;
  return {
    objectFit: fit,
    objectPosition: `50% ${posY}%`,
    transform: zoom > 100 ? `scale(${zoom / 100})` : undefined,
    transformOrigin: `50% ${posY}%`,
  };
}

export default function PortfolioHome({ isAdmin = false, portfolio = null }) {
  const router = useRouter();

  const heroLeftSlide = portfolio?.heroLeft || HERO_LEFT_SLIDE;
  const heroRightSlide = portfolio?.heroRight || HERO_RIGHT_SLIDE;
  const worksList = portfolio?.works?.length ? portfolio.works : PORTFOLIO_WORKS;
  const worksStyle = portfolio?.worksStyle || { aspect: 'auto', focus: 'top' };
  const worksFocusY = worksStyle.focus === 'top' ? '20%' : worksStyle.focus === 'bottom' ? '80%' : '50%';
  const filmFrames = portfolio?.filmFrames?.length ? portfolio.filmFrames : STORY_DATA.filmFrames;
  const instagramReels = Array.isArray(portfolio?.instagramReels) ? portfolio.instagramReels : [];

  // Sticky Nav Background on Scroll
  const [navScrolled, setNavScrolled] = useState(false);

  // Scene 1: Hero 3 Horizontal Slides (0 = Left, 1 = Center Cover [Default], 2 = Right)
  const heroDragRef = useRef({ active: false, startX: 0 });
  const [heroSlide, setHeroSlide] = useState(HERO_CENTER_INDEX);
  const [heroDragX, setHeroDragX] = useState(0);
  const [isDraggingHero, setIsDraggingHero] = useState(false);

  // Scene 2: Selected Works Category, Lightbox & Per-Photo Parallax Refs
  const workCardRefs = useRef([]);
  const [activeCategory, setActiveCategory] = useState('All');
  const [lightboxWork, setLightboxWork] = useState(null);

  // Scene 3: Dedicated REEL Player (3 Side-by-Side 9:16 Reels + Drag-to-Scroll on Mobile)
  const reelGridRef = useRef(null);
  const reelDragRef = useRef({ active: false, startX: 0, startLeft: 0 });
  const [isDraggingReel, setIsDraggingReel] = useState(false);
  const [reelPage, setReelPage] = useState(0);
  const [playingSlot, setPlayingSlot] = useState(null);
  const [reelOffsets, setReelOffsets] = useState([0, 1, 2]);

  // Scene 4: 35mm Celluloid Film Strip Drag & Scroll (vertical desktop / horizontal mobile)
  const filmViewportRef = useRef(null);
  const filmDragRef = useRef({ active: false, startX: 0, startLeft: 0, startY: 0, startTop: 0 });
  const [activeFilmIdx, setActiveFilmIdx] = useState(1);

  // Floating Admin Login Modal
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);

  const filteredWorks =
    activeCategory === 'All'
      ? worksList
      : worksList.filter((item) => item.category === activeCategory);

  const hasInstagramReels = instagramReels.length > 0;
  const igTotalPages = Math.max(1, Math.ceil(instagramReels.length / 3));
  const safeReelPage = reelPage % igTotalPages;
  const visibleIgReels = instagramReels.slice(safeReelPage * 3, safeReelPage * 3 + 3);

  // Track window scroll for nav tint + per-photo GPU parallax on #works cards
  useEffect(() => {
    let rafId = 0;
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const syncScrollEffects = () => {
      rafId = 0;
      setNavScrolled(window.scrollY > 12);

      if (reducedMotion) return;
      const vh = window.innerHeight || 800;
      const denom = Math.max(1, vh * 0.7);

      workCardRefs.current.forEach((el) => {
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const centerY = rect.top + rect.height / 2;
        const raw = (centerY - vh / 2) / denom;
        const clamped = Math.min(1.2, Math.max(-1.2, raw));
        el.style.setProperty('--card-p', clamped.toFixed(4));
      });
    };

    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(syncScrollEffects);
    };

    syncScrollEffects();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [activeCategory, worksList.length]);

  // Fallback Reel autoplay loop for the active slot (respects reduced motion)
  useEffect(() => {
    if (playingSlot === null || hasInstagramReels) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const timer = setInterval(() => {
      setReelOffsets((prev) =>
        prev.map((val, idx) => (idx === playingSlot ? (val + 1) % worksList.length : val))
      );
    }, 2800);

    return () => clearInterval(timer);
  }, [playingSlot, hasInstagramReels, worksList.length]);

  // Keyboard shortcuts: Escape closes Login/Lightbox/Reel; ArrowLeft/Right switches Hero slides
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (showLoginModal) setShowLoginModal(false);
        else if (lightboxWork) setLightboxWork(null);
        else if (playingSlot !== null) setPlayingSlot(null);
      } else if (!showLoginModal && !lightboxWork && e.key === 'ArrowRight' && window.scrollY < 400) {
        setHeroSlide((prev) => Math.min(HERO_TOTAL_SLIDES - 1, prev + 1));
      } else if (!showLoginModal && !lightboxWork && e.key === 'ArrowLeft' && window.scrollY < 400) {
        setHeroSlide((prev) => Math.max(0, prev - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showLoginModal, lightboxWork, playingSlot]);

  // Smooth Window-Level Pointer Drag for Hero Slides (with soft edge resistance)
  useEffect(() => {
    if (!isDraggingHero) return;

    const onMove = (e) => {
      if (!heroDragRef.current.active) return;
      const rawDx = e.clientX - heroDragRef.current.startX;
      const atEdge =
        (heroSlide === 0 && rawDx > 0) ||
        (heroSlide === HERO_TOTAL_SLIDES - 1 && rawDx < 0);
      setHeroDragX(atEdge ? rawDx * 0.25 : rawDx);
    };

    const onUp = (e) => {
      const dx = e.clientX - heroDragRef.current.startX;
      heroDragRef.current.active = false;
      setIsDraggingHero(false);
      setHeroDragX(0);
      if (dx < -50) {
        setHeroSlide((prev) => Math.min(HERO_TOTAL_SLIDES - 1, prev + 1));
      } else if (dx > 50) {
        setHeroSlide((prev) => Math.max(0, prev - 1));
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [isDraggingHero, heroSlide]);

  const handleHeroPointerDown = (e) => {
    if (e.target.closest('a, button')) return;
    heroDragRef.current = { active: true, startX: e.clientX };
    setIsDraggingHero(true);
  };

  const stepHeroSlide = (delta) => {
    setHeroSlide((prev) => Math.min(HERO_TOTAL_SLIDES - 1, Math.max(0, prev + delta)));
  };

  const stepFallbackSlot = (slotIdx, delta) => {
    setReelOffsets((prev) =>
      prev.map((val, idx) =>
        idx === slotIdx ? (val + delta + worksList.length) % worksList.length : val
      )
    );
  };

  // Drag-to-scroll for the 3-card Reels row on narrow viewports
  const handleReelPointerDown = (e) => {
    if (e.target.closest('a, button, iframe')) return;
    const el = reelGridRef.current;
    if (!el || el.scrollWidth <= el.clientWidth + 4) return;
    if (e.pointerType === 'mouse') {
      e.preventDefault();
      if (el.setPointerCapture) el.setPointerCapture(e.pointerId);
    }
    reelDragRef.current = { active: true, startX: e.clientX, startLeft: el.scrollLeft };
    setIsDraggingReel(true);
  };

  const handleReelPointerMove = (e) => {
    const el = reelGridRef.current;
    if (!el || !reelDragRef.current.active) return;
    el.scrollLeft = reelDragRef.current.startLeft - (e.clientX - reelDragRef.current.startX);
  };

  const handleReelPointerUp = () => {
    reelDragRef.current.active = false;
    setIsDraggingReel(false);
  };

  // Film Strip Pointer Drag (supports both vertical desktop & horizontal mobile modes)
  const isFilmHorizontal = (el) => el && el.scrollWidth > el.clientWidth + 4;

  const handleFilmPointerDown = (e) => {
    const el = filmViewportRef.current;
    if (!el) return;
    if (e.pointerType === 'mouse') {
      e.preventDefault();
      if (el.setPointerCapture) el.setPointerCapture(e.pointerId);
    }
    filmDragRef.current = {
      active: true,
      startX: e.clientX,
      startLeft: el.scrollLeft,
      startY: e.clientY,
      startTop: el.scrollTop,
    };
  };

  const handleFilmPointerMove = (e) => {
    const el = filmViewportRef.current;
    if (!el || !filmDragRef.current.active) return;
    if (isFilmHorizontal(el)) {
      el.scrollLeft = filmDragRef.current.startLeft - (e.clientX - filmDragRef.current.startX);
    } else {
      el.scrollTop = filmDragRef.current.startTop - (e.clientY - filmDragRef.current.startY);
    }
  };

  const handleFilmPointerUp = () => {
    filmDragRef.current.active = false;
  };

  const handleFilmScroll = () => {
    const el = filmViewportRef.current;
    if (!el) return;
    const horizontal = isFilmHorizontal(el);
    const max = Math.max(
      1,
      horizontal ? el.scrollWidth - el.clientWidth : el.scrollHeight - el.clientHeight
    );
    const pos = horizontal ? el.scrollLeft : el.scrollTop;
    const ratio = pos / max;
    const total = filmFrames.length;
    setActiveFilmIdx(Math.min(total, Math.max(1, Math.round(ratio * (total - 1)) + 1)));
  };

  const nudgeFilm = (delta) => {
    const el = filmViewportRef.current;
    if (!el) return;
    if (isFilmHorizontal(el)) {
      el.scrollBy({ left: delta, behavior: 'smooth' });
    } else {
      el.scrollBy({ top: delta, behavior: 'smooth' });
    }
  };

  // Admin Entry
  const handleAdminClick = () => {
    if (isAdmin) router.push('/admin');
    else setShowLoginModal(true);
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setLoginLoading(true);
    setLoginError('');
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setShowLoginModal(false);
        router.push('/admin');
        router.refresh();
      } else {
        setLoginError(data.message || 'Sign in failed. Please check your username or PIN.');
      }
    } catch {
      setLoginError('Connection error. Please try again.');
    } finally {
      setLoginLoading(false);
    }
  };

  const waUrl = `https://wa.me/${STUDIO_PROFILE.whatsappNumber}?text=${encodeURIComponent(
    STUDIO_PROFILE.whatsappGreeting
  )}`;

  return (
    <div className="pf-root">
      {/* Minimal Transparent Navigation (Matches Video 00:12) */}
      <header className={`pf-nav ${navScrolled ? 'pf-nav-scrolled' : ''}`}>
        <div className="pf-nav-inner">
          <a href="#top" className="pf-brand-word">
            <Image
              src="/logo.png"
              alt="Logo Farhaaanhilmy"
              width={26}
              height={26}
              style={{ borderRadius: '6px', background: '#ffffff', padding: '2px' }}
            />
            <span>
              FARHAAAN<span style={{ color: 'var(--pf-accent)' }}>HILMY</span>
            </span>
          </a>

          <nav aria-label="Main Navigation" className="pf-nav-links">
            <a href="#works" className="pf-nav-link">
              Works
            </a>
            <a href="#reel" className="pf-nav-link">
              Reels
            </a>
            <a href="#story" className="pf-nav-link pf-hide-mobile">
              About
            </a>
            <a href="#contact" className="pf-nav-link pf-hide-mobile">
              Book Now
            </a>
            <button
              type="button"
              onClick={handleAdminClick}
              className="pf-nav-admin-link"
            >
              {isAdmin ? 'Dashboard' : 'Admin'}
            </button>
          </nav>
        </div>
      </header>

      <main id="top">
        {/* ================================================================
            SCENE 1: HERO 3 SEAMLESS SLIDES (COVER DI TENGAH — GESER KIRI & KANAN)
            ================================================================ */}
        <section
          onPointerDown={handleHeroPointerDown}
          onDragStart={(e) => e.preventDefault()}
          className="pf-hero-stage"
          aria-roledescription="carousel"
          aria-label="FARHAAANHILMY Photography hero carousel"
        >
          <div
            className="pf-hero-track"
            style={{
              transform: `translate3d(calc(-${heroSlide * 100}% + ${heroDragX}px), 0, 0)`,
              transition: isDraggingHero
                ? 'none'
                : 'transform 0.72s cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            {/* Slide 1 (Kiri): Featured Session */}
            <div className="pf-hero-slide pf-hero-slide-photo">
              <div className={`pf-hero-slide-inner ${heroSlide !== 0 ? 'pf-hero-slide-dim' : ''}`}>
                <div className={`pf-hero-photo-blend ${heroLeftSlide.style?.fit === 'contain' ? 'pf-hero-photo-contain' : 'pf-hero-blend-right'}`}>
                  <EditorialPhoto
                    src={heroLeftSlide.src}
                    alt={heroLeftSlide.alt}
                    tag={heroLeftSlide.tag}
                    customMoodClass={heroLeftSlide.moodClass}
                    imgStyle={getHeroImgStyle(heroLeftSlide.style)}
                  />
                </div>
                <div className="pf-hero-slide-hud">
                  <div>
                    {heroLeftSlide.time && (
                      <div className="pf-reel-big-clock">{heroLeftSlide.time}</div>
                    )}
                    <div className="pf-reel-serif-place">{heroLeftSlide.caption}</div>
                  </div>
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.76rem', opacity: 0.82 }}>
                    {heroLeftSlide.category}
                  </span>
                </div>
              </div>
            </div>

            {/* Slide 2 (Tengah — Default Saat Dibuka): Editorial Brand Cover */}
            <div className="pf-hero-slide">
              <div className={`pf-hero-slide-inner pf-hero-slide-cover ${heroSlide !== 1 ? 'pf-hero-slide-dim' : ''}`}>
                <div className="pf-hero-centerpiece">
                  <div className="pf-hero-wordmark-wrap">
                    <div className="pf-hero-brand-lockup">
                      <h1 className="pf-hero-giant-text">{STUDIO_PROFILE.brand}</h1>
                      <span className="pf-hero-serif-sig">Photography</span>
                    </div>

                    <div className="pf-hero-portrait-overlap">
                      <EditorialPhoto
                        src={STUDIO_PROFILE.heroPortrait.src}
                        alt={STUDIO_PROFILE.heroPortrait.alt}
                        tag="CONTOH · PORTRAIT"
                        moodIndex={0}
                        eager
                      />
                    </div>
                  </div>

                  <div className="pf-hero-subcopy">
                    <p className="pf-hero-tagline-line">{STUDIO_PROFILE.tagline}</p>
                    <p className="pf-hero-location-line">{STUDIO_PROFILE.location}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Slide 3 (Kanan): Highlight Work */}
            <div className="pf-hero-slide pf-hero-slide-photo">
              <div className={`pf-hero-slide-inner ${heroSlide !== 2 ? 'pf-hero-slide-dim' : ''}`}>
                <div className={`pf-hero-photo-blend ${heroRightSlide.style?.fit === 'contain' ? 'pf-hero-photo-contain' : 'pf-hero-blend-left'}`}>
                  <EditorialPhoto
                    src={heroRightSlide.src}
                    alt={heroRightSlide.alt}
                    tag={heroRightSlide.tag}
                    customMoodClass={heroRightSlide.moodClass}
                    imgStyle={getHeroImgStyle(heroRightSlide.style)}
                  />
                </div>
                <div className="pf-hero-slide-hud">
                  <div>
                    {heroRightSlide.time && (
                      <div className="pf-reel-big-clock">{heroRightSlide.time}</div>
                    )}
                    <div className="pf-reel-serif-place">{heroRightSlide.caption}</div>
                  </div>
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.76rem', opacity: 0.82 }}>
                    {heroRightSlide.category}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Slide Controls */}
          <div className="pf-hero-footer-wrap">
            <div className="pf-hero-footer-bar">
              <span className="pf-hero-footer-meta">WEDDING &middot; PREWEDDING &middot; GRADUATION</span>
              <div className="pf-hero-slide-controls">
                  <button
                    type="button"
                    onClick={() => stepHeroSlide(-1)}
                    disabled={heroSlide === 0}
                    className="pf-slide-arrow-btn"
                    aria-label="Previous slide"
                  >
                    &larr;
                  </button>
                  <div className="pf-slide-dots" aria-label="Select hero slide">
                    {['Left Slide', 'Main Cover', 'Right Slide'].map((label, idx) => (
                      <button
                        key={label}
                        type="button"
                        onClick={() => setHeroSlide(idx)}
                        className="pf-slide-dot-btn"
                        aria-label={label}
                        aria-current={heroSlide === idx ? 'true' : undefined}
                      >
                        <span className="pf-slide-dot-pill" />
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => stepHeroSlide(1)}
                    disabled={heroSlide === HERO_TOTAL_SLIDES - 1}
                    className="pf-slide-arrow-btn"
                    aria-label="Next slide"
                  >
                    &rarr;
                  </button>
              </div>
              <span className="pf-hero-footer-meta" style={{ textAlign: 'right' }}>
                {String(heroSlide + 1).padStart(2, '0')} / 03 &middot; YOGYAKARTA
              </span>
            </div>
          </div>
        </section>

        {/* ================================================================
            SCENE 2: SCATTERED WHITE-BORDERED WORKS ("KARYA" — PHOTO PARALLAX)
            ================================================================ */}
        <section id="works" className="pf-works-section">
          <div className="pf-container">
            <div className="pf-giant-word-bg" aria-hidden="true">
              WORKS
            </div>

            <div className="pf-works-topbar">
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.78rem', color: 'var(--pf-ink-soft)', letterSpacing: '0.1em' }}>
                SELECTED WORKS &middot; {filteredWorks.length} FRAMES
              </div>
              <div className="pf-cat-tabs" role="tablist" aria-label="Work Categories">
                {PORTFOLIO_CATEGORIES.map((cat) => {
                  const active = activeCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveCategory(cat)}
                      className={`pf-cat-tab ${active ? 'pf-cat-tab-active' : ''}`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pf-scatter-grid">
              {filteredWorks.map((work, idx) => {
                const isCustomWorksAspect = worksStyle.aspect !== 'auto' && work.source !== 'instagram';
                const spanClass = isCustomWorksAspect
                  ? worksStyle.aspect === '4:5'
                    ? 'pf-span-portrait-45'
                    : worksStyle.aspect === '2:3'
                      ? 'pf-span-portrait-23'
                      : 'pf-span-original'
                  : work.layout === 'wide'
                    ? 'pf-span-wide'
                    : work.layout === 'tall'
                      ? 'pf-span-tall'
                      : 'pf-span-std';
                const tagText = `SAMPLE · ${String(idx + 1).padStart(2, '0')}`;
                if (work.source === 'instagram' && work.embedUrl) {
                  return (
                    <div
                      key={work.id}
                      ref={(el) => {
                        workCardRefs.current[idx] = el;
                      }}
                      className={`pf-gallery-print ${spanClass}`}
                    >
                      <div className="pf-print-mat">
                        <div className="pf-print-img-wrap pf-print-ig-wrap">
                          <iframe
                            src={work.embedUrl}
                            title={work.title}
                            className="pf-work-ig-iframe"
                            scrolling="no"
                            loading="lazy"
                            allow="autoplay; clipboard-write; encrypted-media; picture-in-picture"
                            referrerPolicy="strict-origin-when-cross-origin"
                          />
                        </div>
                      </div>
                      <div className="pf-print-caption">
                        <span className="pf-print-name">{work.title}</span>
                        <a
                          href={work.watchUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="pf-print-loc"
                          style={{ textDecoration: 'underline' }}
                        >
                          Open on IG &rarr;
                        </a>
                      </div>
                    </div>
                  );
                }

                const isUncutOriginal = worksStyle.aspect === 'original' && Boolean(work.src);

                return (
                  <button
                    key={work.id}
                    ref={(el) => {
                      workCardRefs.current[idx] = el;
                    }}
                    type="button"
                    onClick={() => setLightboxWork(work)}
                    className={`pf-gallery-print ${spanClass}`}
                  >
                    <div className="pf-print-mat">
                      <div className="pf-print-img-wrap">
                        {isUncutOriginal ? (
                          <img
                            src={work.src}
                            alt={work.title}
                            loading="lazy"
                            decoding="async"
                            className="pf-img-original"
                          />
                        ) : (
                          <div className="pf-photo-parallax-inner">
                            <EditorialPhoto
                              src={work.src}
                              alt={work.title}
                              tag=""
                              moodIndex={idx + 1}
                              imgStyle={{ objectPosition: `50% ${worksFocusY}` }}
                            />
                          </div>
                        )}
                        {!work.src && (
                          <span className="pf-demo-tag pf-print-corner-tag">{tagText}</span>
                        )}
                      </div>
                    </div>
                    <div className="pf-print-caption">
                      <span className="pf-print-name">{work.title}</span>
                      <span className="pf-print-loc">{work.location}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* ================================================================
            SCENE 3: DEDICATED "REEL" — 3 VERTICAL 9:16 CARDS (Instagram Reels)
            ================================================================ */}
        <section id="reel" className="pf-reel-section">
          <div className="pf-container">
            <div className="pf-reel-wrapper">
              <div className="pf-reel-giant-behind" aria-hidden="true">
                REELS
              </div>

              {hasInstagramReels ? (
                <>
                  <div
                    ref={reelGridRef}
                    onPointerDown={handleReelPointerDown}
                    onPointerMove={handleReelPointerMove}
                    onPointerUp={handleReelPointerUp}
                    onPointerCancel={handleReelPointerUp}
                    onDragStart={(e) => e.preventDefault()}
                    className="pf-reel-grid"
                    style={isDraggingReel ? { scrollSnapType: 'none' } : undefined}
                  >
                    {visibleIgReels.map((reel, idx) => {
                      const number = safeReelPage * 3 + idx + 1;
                      return (
                        <div key={reel.embedUrl} className="pf-reel-card">
                          <div className="pf-reel-screen pf-reel-screen-ig">
                            <iframe
                              src={reel.embedUrl}
                              title={`Instagram Reel ${number} FARHAAANHILMY`}
                              className="pf-reel-ig-iframe"
                              scrolling="no"
                              loading="lazy"
                              allow="autoplay; clipboard-write; encrypted-media; picture-in-picture"
                              allowFullScreen
                              referrerPolicy="strict-origin-when-cross-origin"
                            />
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontFamily: 'var(--font-mono)', fontSize: '0.74rem', color: 'var(--pf-ink-soft)' }}>
                            <span>REEL {String(number).padStart(2, '0')}</span>
                            <a
                              href={reel.watchUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{ color: 'var(--pf-navy)', fontWeight: 700, textDecoration: 'underline' }}
                            >
                              Open on IG &rarr;
                            </a>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {igTotalPages > 1 && (
                    <div className="pf-reel-controls-row">
                      <button
                        type="button"
                        onClick={() => setReelPage((p) => (p - 1 + igTotalPages) % igTotalPages)}
                        className="pf-reel-nav-btn"
                        aria-label="Previous Reels page"
                      >
                        &larr; Prev
                      </button>
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.82rem', color: 'var(--pf-navy)', fontWeight: 700 }}>
                        {safeReelPage + 1} / {igTotalPages}
                      </span>
                      <button
                        type="button"
                        onClick={() => setReelPage((p) => (p + 1) % igTotalPages)}
                        className="pf-reel-nav-btn"
                        aria-label="Next Reels page"
                      >
                        Next &rarr;
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div
                    ref={reelGridRef}
                    onPointerDown={handleReelPointerDown}
                    onPointerMove={handleReelPointerMove}
                    onPointerUp={handleReelPointerUp}
                    onPointerCancel={handleReelPointerUp}
                    onDragStart={(e) => e.preventDefault()}
                    className="pf-reel-grid"
                    style={isDraggingReel ? { scrollSnapType: 'none' } : undefined}
                  >
                    {[0, 1, 2].map((slotIdx) => {
                      const workIdx = (reelOffsets[slotIdx] || 0) % worksList.length;
                      const item = worksList[workIdx] || worksList[0];
                      const isPlaying = playingSlot === slotIdx;
                      return (
                        <div key={slotIdx} className="pf-reel-card">
                          <div className="pf-reel-screen">
                            <div
                              className="pf-reel-track"
                              style={{ transform: `translate3d(-${workIdx * 100}%, 0, 0)` }}
                            >
                              {worksList.map((work, idx) => (
                                <div key={work.id} className="pf-reel-slide">
                                  <EditorialPhoto
                                    src={work.src}
                                    alt={work.title}
                                    tag={isPlaying ? '' : `REEL 0${slotIdx + 1}`}
                                    moodIndex={idx + slotIdx + 1}
                                  />
                                </div>
                              ))}
                            </div>

                            {!isPlaying && (
                              <button
                                type="button"
                                onClick={() => setPlayingSlot(slotIdx)}
                                className="pf-reel-play-orb"
                                aria-label={`Play Reel ${slotIdx + 1}`}
                              >
                                Play
                              </button>
                            )}

                            {isPlaying && (
                              <div className="pf-reel-top-pills">
                                <button
                                  type="button"
                                  onClick={() => stepFallbackSlot(slotIdx, -1)}
                                  className="pf-reel-white-pill"
                                  aria-label="Previous reel"
                                >
                                  Prev
                                </button>
                                <button
                                  type="button"
                                  onClick={() => stepFallbackSlot(slotIdx, 1)}
                                  className="pf-reel-white-pill"
                                  aria-label="Next reel"
                                >
                                  Next
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPlayingSlot(null)}
                                  className="pf-reel-white-pill"
                                >
                                  Close
                                </button>
                              </div>
                            )}

                            <div className="pf-reel-overlay-meta">
                              <div className="pf-reel-clock-row">
                                <span className="pf-reel-big-clock" style={{ fontSize: 'clamp(2rem, 3.6vw, 3rem)' }}>
                                  {item.time}
                                </span>
                                <span className="pf-reel-serif-place" style={{ fontSize: 'clamp(1.05rem, 1.6vw, 1.35rem)' }}>
                                  {item.location}
                                </span>
                              </div>
                              <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.72rem', opacity: 0.8 }}>
                                {item.category.toUpperCase()}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          </div>
        </section>

        {/* ================================================================
            SCENE 4: DEEP NAVY STORY + REALISTIC 35MM FILM CANISTER & STRIP
            ================================================================ */}
        <section id="story" className="pf-story-section">
          <div className="pf-container">
            <div className="pf-story-top-strip">
              <strong style={{ color: '#ffffff' }}>{STUDIO_PROFILE.brand}</strong>
              <span>Wedding</span>
              <span>Prewedding</span>
              <span>Graduation</span>
              <span>Studio &amp; Product</span>
            </div>

            <div className="pf-story-layout">
              <div>
                <h2 className="pf-story-giant-name">FARHAN</h2>
                <div className="pf-story-serif-sub">unhurried by design.</div>

                {STORY_DATA.paragraphs.map((text, idx) => (
                  <p key={idx} className="pf-story-body">
                    {text}
                  </p>
                ))}

                <div className="pf-story-footer-cols">
                  {STORY_DATA.details.map((item) => (
                    <div key={item.label}>
                      <div className="pf-story-col-k">{item.label}</div>
                      <div className="pf-story-col-v">{item.value}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Realistic Cylindrical 35mm Canister + Pullable Celluloid Strip */}
              <div className="pf-roll-stage">
                <div className="pf-roll-tilted">
                  <div className="pf-canister-3d">
                    <span className="pf-canister-spool" aria-hidden="true" />
                    <span className="pf-canister-cap" aria-hidden="true" />
                    <div className="pf-canister-body">
                      <span className="pf-canister-meta">
                        {filmFrames.length} Shots
                      </span>
                      <span className="pf-canister-title">
                        FH
                        <br />
                        400
                      </span>
                    </div>
                    <span className="pf-canister-cap" aria-hidden="true" />
                  </div>

                  <div
                    ref={filmViewportRef}
                    onScroll={handleFilmScroll}
                    onPointerDown={handleFilmPointerDown}
                    onPointerMove={handleFilmPointerMove}
                    onPointerUp={handleFilmPointerUp}
                    onPointerCancel={handleFilmPointerUp}
                    onDragStart={(e) => e.preventDefault()}
                    className="pf-celluloid-viewport"
                    aria-label="Interactive 35mm film roll, drag to browse photos"
                  >
                    <div className="pf-celluloid-strip">
                      {filmFrames.map((frame, idx) => (
                        <div key={frame.id} className="pf-celluloid-item">
                          <div className="pf-celluloid-frame">
                            <EditorialPhoto
                              src={frame.src}
                              alt={frame.caption}
                              tag={`35MM · ${frame.code}`}
                              moodIndex={idx}
                            />
                          </div>
                          <div className="pf-celluloid-code">
                            <span>{frame.code}</span>
                            <span>{frame.caption}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="pf-roll-hint">
                  <button
                    type="button"
                    onClick={() => nudgeFilm(-195)}
                    className="pf-roll-mini-btn"
                    aria-label="Previous film frame"
                  >
                    <span className="pf-only-desktop-arrow">&uarr;</span>
                    <span className="pf-only-mobile-arrow">&larr;</span>
                  </button>
                  <span>
                    Pull film &middot; {activeFilmIdx}/{filmFrames.length}
                  </span>
                  <button
                    type="button"
                    onClick={() => nudgeFilm(195)}
                    className="pf-roll-mini-btn"
                    aria-label="Next film frame"
                  >
                    <span className="pf-only-desktop-arrow">&darr;</span>
                    <span className="pf-only-mobile-arrow">&rarr;</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================
            SCENE 5: CLOSING BOOKING STAGE (Video 00:34 - 00:35)
            ================================================================ */}
        <section id="contact" className="pf-closing-section">
          <div className="pf-container">
            <h2 className="pf-closing-giant-text">LET&apos;S SHOOT</h2>
            <div className="pf-closing-serif-overlap">chase the light.</div>

            <div className="pf-closing-actions">
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="pf-btn-cta-orange"
              >
                Book via WhatsApp
              </a>
              <a
                href={STUDIO_PROFILE.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="pf-btn-cta-navy"
              >
                Instagram {STUDIO_PROFILE.instagramHandle}
              </a>
            </div>
            <p className="pf-closing-note">
              {STUDIO_PROFILE.whatsappDisplay} &middot; {STUDIO_PROFILE.location}
            </p>
          </div>
        </section>
      </main>

      {/* Studio Navy Footer */}
      <footer className="pf-footer">
        <div className="pf-container pf-footer-inner" style={{ justifyContent: 'center' }}>
          <span>
            &copy; {new Date().getFullYear()} {STUDIO_PROFILE.brand} {STUDIO_PROFILE.subtitle}
          </span>
        </div>
      </footer>

      {/* Works Lightbox Preview */}
      {lightboxWork && (
        <div
          className="pf-modal-backdrop"
          onClick={() => setLightboxWork(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={lightboxWork.title}
            className="pf-lightbox-card"
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
              <div>
                <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '1.05rem' }}>
                  {lightboxWork.title}
                </div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.76rem', color: 'var(--pf-navy-muted)' }}>
                  {lightboxWork.category} &middot; {lightboxWork.location}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLightboxWork(null)}
                aria-label="Close photo preview"
                className="pf-reel-white-pill"
              >
                Close
              </button>
            </div>
            {lightboxWork.src ? (
              <img src={lightboxWork.src} alt={lightboxWork.title} className="pf-lightbox-img" />
            ) : (
              <div style={{ width: '100%', aspectRatio: '16 / 10', borderRadius: '10px', overflow: 'hidden' }}>
                <EditorialPhoto src="" alt={lightboxWork.title} tag="SAMPLE · WORK" moodIndex={2} />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Floating White & Navy Admin Login Modal */}
      {showLoginModal && (
        <div
          className="pf-modal-backdrop"
          onClick={() => setShowLoginModal(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="pf-login-heading"
            className="pf-modal-card"
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h2 id="pf-login-heading" style={{ fontFamily: 'var(--font-display)', fontSize: '1.3rem', fontWeight: '800', color: 'var(--pf-navy)' }}>
                Studio Admin Login
              </h2>
              <button
                type="button"
                onClick={() => setShowLoginModal(false)}
                aria-label="Close login modal"
                className="btn-secondary"
                style={{ minWidth: '44px', minHeight: '44px', padding: 0 }}
              >
                &times;
              </button>
            </div>

            {loginError && (
              <div
                role="alert"
                style={{
                  padding: '10px 12px',
                  borderRadius: '8px',
                  backgroundColor: '#fee2e2',
                  color: '#991b1b',
                  fontSize: '0.88rem',
                  fontWeight: '500',
                  marginBottom: '14px',
                }}
              >
                {loginError}
              </div>
            )}

            <form onSubmit={handleLoginSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label htmlFor="pf-admin-username" className="form-label">
                  Username
                </label>
                <input
                  id="pf-admin-username"
                  type="text"
                  required
                  autoFocus
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="input-field"
                />
              </div>

              <div>
                <label htmlFor="pf-admin-password" className="form-label">
                  PIN / Password
                </label>
                <input
                  id="pf-admin-password"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="input-field"
                />
              </div>

              <div style={{ display: 'flex', gap: '10px', marginTop: '6px' }}>
                <button
                  type="button"
                  onClick={() => setShowLoginModal(false)}
                  className="btn-secondary"
                  style={{ flex: 1 }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loginLoading}
                  className="btn-primary"
                  style={{ flex: 1 }}
                >
                  {loginLoading ? 'Signing in...' : 'Sign In'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
