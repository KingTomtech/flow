import { useState, useEffect, useCallback } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { api } from '../api'
import MovieGrid from '../components/MovieGrid'
import Spinner from '../components/Spinner'
import styles from './Home.module.css'

const TABS = [
  { label: 'All',       value: 0, icon: '✦' },
  { label: 'Movies',    value: 1, icon: '🎬' },
  { label: 'TV',        value: 2, icon: '📺' },
  { label: 'Music',     value: 3, icon: '🎵' },
  { label: 'Education', value: 5, icon: '📚' },
]

const API_VERSIONS = [
  { label: 'v3', value: 'v3' },
  { label: 'v1', value: 'v1' },
  { label: 'v2', value: 'v2' },
]

/* ─── Hero ────────────────────────────────────────────────── */
function Hero({ item, heroIdx, total, onDot, onPrev, onNext }) {
  const navigate = useNavigate()
  if (!item) return null

  function handleKey(e) {
    if (e.key === 'ArrowLeft')  { e.preventDefault(); onPrev?.() }
    if (e.key === 'ArrowRight') { e.preventDefault(); onNext?.() }
  }

  const cover  = item.cover?.url || item.image?.url || null
  const year   = item.releaseDate ? new Date(item.releaseDate).getFullYear() : ''
  const rating = item.imdbRatingValue ? Number(item.imdbRatingValue).toFixed(1) : null
  const genres = item.genre || []
  const desc   = item.description || ''

  return (
    <div
      className={styles.hero}
      onKeyDown={handleKey}
      tabIndex={-1}
      aria-label="Featured content carousel"
    >
      {/* Background image — key forces fade on change */}
      {cover && (
        <div
          key={`hero-bg-${heroIdx}`}
          className={styles.heroBg}
          style={{ backgroundImage: `url(${cover})` }}
        />
      )}
      <div className={styles.heroScrim} />
      <div className={styles.heroScrimBottom} />

      {/* Content — key triggers entrance animation on change */}
      <div key={`hero-content-${heroIdx}`} className={styles.heroContent}>
        {cover && (
          <div className={styles.heroPosterWrap}>
            <img
              className={styles.heroPoster}
              src={cover}
              alt={item.title}
              width="170"
              height="255"
              fetchPriority="high"
            />
            <div className={styles.heroPosterGlow} />
          </div>
        )}

        <div className={styles.heroInfo}>
          <div className={styles.heroBadges}>
            {year && <span className={styles.badge}>{year}</span>}
            {rating && (
              <span className={`${styles.badge} ${styles.badgeRating}`}>⭐ {rating}</span>
            )}
            {genres.slice(0, 3).map(g => (
              <span key={g} className={styles.badge}>{g}</span>
            ))}
          </div>

          <h1 className={styles.heroTitle}>{item.title}</h1>

          {desc && (
            <p className={styles.heroDesc}>
              {desc.slice(0, 220)}{desc.length > 220 ? '…' : ''}
            </p>
          )}

          <div className={styles.heroActions}>
            <button
              className={styles.watchBtn}
              onClick={() => item.subjectId && navigate(`/details/${item.subjectId}`)}
            >
              <svg viewBox="0 0 12 12" width="11" height="11" fill="currentColor" aria-hidden="true">
                <polygon points="2,1 11,6 2,11"/>
              </svg>
              View Details
            </button>
            <button
              className={styles.moreBtn}
              onClick={() => navigate(`/search?q=${encodeURIComponent(item.title)}`)}
            >
              Find Similar
            </button>
          </div>
        </div>
      </div>

      {/* Carousel dots + progress line */}
      {total > 1 && (
        <>
          <div className={styles.heroProgress} aria-hidden="true">
            <div key={`prog-${heroIdx}`} className={styles.heroProgressBar} />
          </div>
          <div className={styles.heroDots} role="tablist" aria-label="Hero items">
            {Array.from({ length: total }).map((_, i) => (
              <button
                key={i}
                role="tab"
                aria-selected={i === heroIdx}
                aria-label={`Item ${i + 1} of ${total}`}
                className={`${styles.heroDot} ${i === heroIdx ? styles.heroDotActive : ''}`}
                onClick={() => onDot(i)}
              />
            ))}
          </div>
        </>
      )}
    </div>
  )
}

/* ─── Home ────────────────────────────────────────────────── */
export default function Home() {
  const [heroIdx,     setHeroIdx]     = useState(0)
  const [activeTab,   setActiveTab]   = useState(0)
  const [apiVersion,  setApiVersion]  = useState('v3')
  const navigate = useNavigate()

  const { data: trending, isLoading: trendingLoading } = useQuery({
    queryKey: ['v1-trending'],
    queryFn:  () => api.v1.trending(0, 18),
  })

  const { data: hot, isLoading: hotLoading } = useQuery({
    queryKey: ['v1-hot'],
    queryFn:  () => api.v1.hot(),
  })

  const { data: popular } = useQuery({
    queryKey: ['v1-popular'],
    queryFn:  () => api.v1.popularSearch(),
  })

  const { data: v3Home, isLoading: v3Loading } = useQuery({
    queryKey: ['v3-homepage', activeTab],
    queryFn:  () => api.v3.homepage(activeTab),
    staleTime: 60_000,
  })

  const trendingItems = trending?.subjectList || []
  const heroItems     = trendingItems.slice(0, 5)
  const heroItem      = heroItems[heroIdx] || null
  const hotMovies     = hot?.movie || []
  const hotTV         = hot?.tv   || []
  const popularTerms  = popular   || []
  const v3Items       = v3Home?.data?.items || v3Home?.items || []

  /* Auto-cycle hero every 6 s */
  useEffect(() => {
    if (heroItems.length < 2) return
    const t = setTimeout(() => setHeroIdx(i => (i + 1) % heroItems.length), 6000)
    return () => clearTimeout(t)
  }, [heroIdx, heroItems.length])

  /* Full-page bg derived from current hero */
  const heroBgUrl = heroItem?.cover?.url || heroItem?.image?.url || null

  /* Genre pills extracted from all trending items */
  const genres = [...new Set(trendingItems.flatMap(item => item.genre || []))]
    .filter(Boolean)
    .slice(0, 16)

  return (
    <div className={styles.page}>

      {/* ── Full-page layered background (Apple-style depth) ── */}
      {heroBgUrl && (
        <div
          key={`page-bg-${heroIdx}`}
          className={styles.pageBg}
          style={{ backgroundImage: `url(${heroBgUrl})` }}
          aria-hidden="true"
        />
      )}
      <div className={styles.pageBgVignette} aria-hidden="true" />

      {/* ── Hero ── */}
      {trendingLoading ? (
        <div className={styles.heroSkeleton}><Spinner /></div>
      ) : (
        <Hero
          item={heroItem}
          heroIdx={heroIdx}
          total={heroItems.length}
          onDot={setHeroIdx}
          onPrev={() => setHeroIdx(i => (i - 1 + heroItems.length) % heroItems.length)}
          onNext={() => setHeroIdx(i => (i + 1) % heroItems.length)}
        />
      )}

      {/* ── Genre Browse Row ── */}
      {genres.length > 0 && (
        <div className={styles.genreRow}>
          <span className={styles.genreLabel}>Browse Genre</span>
          <div className={styles.genreScroll} role="list">
            {genres.map(g => (
              <button
                key={g}
                role="listitem"
                className={styles.genreChip}
                onClick={() => navigate(`/search?q=${encodeURIComponent(g)}`)}
              >
                {g}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ── Popular search chips ── */}
      {popularTerms.length > 0 && (
        <div className={styles.popularWrap}>
          <span className={styles.popularLabel}>Trending</span>
          <div className={styles.chips}>
            {popularTerms.slice(0, 12).map((t, i) => (
              <button
                key={i}
                className={styles.chip}
                onClick={() => navigate(`/search?q=${encodeURIComponent(t.title)}`)}
              >
                {t.title}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ── Controls glass bar ── */}
      <div className={styles.controlsBar} role="toolbar" aria-label="Content controls">
        <div className={styles.controlGroup}>
          <span className={styles.controlLabel} id="source-label">Source</span>
          <div className={styles.segmented} role="group" aria-labelledby="source-label">
            {API_VERSIONS.map(v => (
              <button
                key={v.value}
                className={`${styles.seg} ${apiVersion === v.value ? styles.segActive : ''}`}
                onClick={() => setApiVersion(v.value)}
                aria-pressed={apiVersion === v.value}
              >
                {v.label}
              </button>
            ))}
          </div>
        </div>

        {apiVersion === 'v3' && (
          <div className={styles.controlGroup}>
            <span className={styles.controlLabel} id="category-label">Category</span>
            <div className={styles.tabs} role="tablist" aria-labelledby="category-label">
              {TABS.map(tab => (
                <button
                  key={tab.value}
                  role="tab"
                  aria-selected={activeTab === tab.value}
                  className={`${styles.tab} ${activeTab === tab.value ? styles.tabActive : ''}`}
                  onClick={() => setActiveTab(tab.value)}
                >
                  <span className={styles.tabIcon} aria-hidden="true">{tab.icon}</span>
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* ── Content ── */}
      {apiVersion === 'v3' && (
        <MovieGrid
          items={v3Items}
          title={TABS.find(t => t.value === activeTab)?.label || 'All'}
          loading={v3Loading}
        />
      )}

      {apiVersion === 'v1' && (
        <>
          <MovieGrid items={trendingItems} title="Trending Now"   loading={trendingLoading} variant="row" />
          <MovieGrid items={hotMovies}     title="Hot Movies"     loading={hotLoading}      variant="row" />
          <MovieGrid items={hotTV}         title="Hot TV Series"  loading={hotLoading}      variant="row" />
        </>
      )}

      {apiVersion === 'v2' && <V2Home />}
    </div>
  )
}

/* ─── V2 Home ──────────────────────────────────────────────── */
function V2Home() {
  const { data, isLoading } = useQuery({
    queryKey: ['v2-homepage'],
    queryFn:  () => api.v2.homepage(),
  })

  if (isLoading) return <Spinner />

  const ops     = data?.operatingList || []
  const seenIds = new Set()

  const sections = ops
    .map(op => {
      let items = []
      if ((op.subjects || []).length > 0) items = op.subjects
      else if (op.type === 'BANNER') items = op.banner?.items || []

      const unique = items.filter(item => {
        const id = item.subjectId || item.id
        if (!id || seenIds.has(String(id))) return false
        seenIds.add(String(id))
        return true
      })
      return { title: op.title || op.type, items: unique }
    })
    .filter(s => s.items.length > 0)

  if (!sections.length) {
    return (
      <p style={{ padding: '64px 28px', color: 'var(--text-muted)', textAlign: 'center' }}>
        No v2 content available.
      </p>
    )
  }

  return (
    <>
      {sections.map((s, i) => (
        <MovieGrid key={i} items={s.items} title={s.title} variant="row" />
      ))}
    </>
  )
}
