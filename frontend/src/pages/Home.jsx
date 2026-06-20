import { useState } from 'react'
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

/* ─── Hero ────────────────────────────────────────────── */
function Hero({ item }) {
  const navigate = useNavigate()
  if (!item) return null

  const cover = item.cover?.url || item.image?.url || null
  const year = item.releaseDate ? new Date(item.releaseDate).getFullYear() : ''
  const rating = item.imdbRatingValue ? Number(item.imdbRatingValue).toFixed(1) : null
  const genres = item.genre || []
  const desc = item.description || ''

  return (
    <div className={styles.hero}>
      {cover && (
        <div
          className={styles.heroBg}
          style={{ backgroundImage: `url(${cover})` }}
        />
      )}
      {/* Multi-layer scrim for depth */}
      <div className={styles.heroScrim} />
      <div className={styles.heroScrimBottom} />

      <div className={styles.heroContent}>
        {cover && (
          <div className={styles.heroPosterWrap}>
            <img className={styles.heroPoster} src={cover} alt={item.title} />
            <div className={styles.heroPosterGlow} style={{ '--c': 'var(--red)' }} />
          </div>
        )}

        <div className={styles.heroInfo}>
          <div className={styles.heroBadges}>
            {year && <span className={styles.badge}>{year}</span>}
            {rating && (
              <span className={`${styles.badge} ${styles.badgeRating}`}>
                ⭐ {rating}
              </span>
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
              <svg viewBox="0 0 12 12" width="11" height="11" fill="currentColor">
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
    </div>
  )
}

/* ─── Home Page ───────────────────────────────────────── */
export default function Home() {
  const [activeTab, setActiveTab] = useState(0)
  const [apiVersion, setApiVersion] = useState('v3')
  const navigate = useNavigate()

  const { data: trending, isLoading: trendingLoading } = useQuery({
    queryKey: ['v1-trending'],
    queryFn: () => api.v1.trending(0, 18),
  })

  const { data: hot, isLoading: hotLoading } = useQuery({
    queryKey: ['v1-hot'],
    queryFn: () => api.v1.hot(),
  })

  const { data: popular } = useQuery({
    queryKey: ['v1-popular'],
    queryFn: () => api.v1.popularSearch(),
  })

  const { data: v3Home, isLoading: v3Loading } = useQuery({
    queryKey: ['v3-homepage', activeTab],
    queryFn: () => api.v3.homepage(activeTab),
    staleTime: 60_000,
  })

  const trendingItems = trending?.subjectList || []
  const heroItem = trendingItems[0] || null
  const hotMovies = hot?.movie || []
  const hotTV = hot?.tv || []
  const popularTerms = popular || []
  const v3Items = v3Home?.data?.items || v3Home?.items || []
  const isHeroLoading = trendingLoading

  return (
    <div className={styles.page}>
      {/* Hero */}
      {isHeroLoading ? (
        <div className={styles.heroSkeleton}><Spinner /></div>
      ) : (
        <Hero item={heroItem} />
      )}

      {/* Popular search chips */}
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

      {/* Controls glass bar */}
      <div className={styles.controlsBar}>
        {/* API version */}
        <div className={styles.controlGroup}>
          <span className={styles.controlLabel}>Source</span>
          <div className={styles.segmented}>
            {API_VERSIONS.map(v => (
              <button
                key={v.value}
                className={`${styles.seg} ${apiVersion === v.value ? styles.segActive : ''}`}
                onClick={() => setApiVersion(v.value)}
              >
                {v.label}
              </button>
            ))}
          </div>
        </div>

        {/* Tab filter — only for v3 */}
        {apiVersion === 'v3' && (
          <div className={styles.controlGroup}>
            <span className={styles.controlLabel}>Category</span>
            <div className={styles.tabs}>
              {TABS.map(tab => (
                <button
                  key={tab.value}
                  className={`${styles.tab} ${activeTab === tab.value ? styles.tabActive : ''}`}
                  onClick={() => setActiveTab(tab.value)}
                >
                  <span className={styles.tabIcon}>{tab.icon}</span>
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Content */}
      {apiVersion === 'v3' && (
        v3Loading
          ? <Spinner />
          : v3Items.length > 0
            ? <MovieGrid items={v3Items} title={`${TABS.find(t => t.value === activeTab)?.label || 'All'}`} />
            : <div className={styles.empty}>No content for this tab.</div>
      )}

      {apiVersion === 'v1' && (
        <>
          {trendingLoading ? <Spinner /> : <MovieGrid items={trendingItems} title="Trending Now" />}
          {hotLoading ? <Spinner /> : (
            <>
              <MovieGrid items={hotMovies} title="Hot Movies" />
              <MovieGrid items={hotTV} title="Hot TV Series" />
            </>
          )}
        </>
      )}

      {apiVersion === 'v2' && <V2Home />}
    </div>
  )
}

/* ─── V2 Home ─────────────────────────────────────────── */
function V2Home() {
  const { data, isLoading } = useQuery({
    queryKey: ['v2-homepage'],
    queryFn: () => api.v2.homepage(),
  })

  if (isLoading) return <Spinner />

  const ops = data?.operatingList || []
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
      <div className={styles.empty} style={{ padding: '64px 28px' }}>
        No v2 content available.
      </div>
    )
  }

  return (
    <>
      {sections.map((s, i) => (
        <MovieGrid key={i} items={s.items} title={s.title} />
      ))}
    </>
  )
}
