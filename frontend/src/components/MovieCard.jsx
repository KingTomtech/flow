import { useNavigate } from 'react-router-dom'
import styles from './MovieCard.module.css'

const TYPE_LABELS = { 1: 'Movie', 2: 'TV', 3: 'Music', 5: 'Anime', 6: 'Edu' }
const TYPE_COLORS = {
  1: styles.typeMovie,
  2: styles.typeTV,
  3: styles.typeMusic,
  5: styles.typeAnime,
  6: styles.typeEdu,
}

/* ── Skeleton placeholder ──────────────────────────────────── */
function SkeletonCard({ index }) {
  return (
    <div
      className={`${styles.card} ${styles.skeletonCard}`}
      style={{ animationDelay: `${Math.min(index * 35, 350)}ms` }}
      aria-hidden="true"
    >
      <div className={styles.poster}>
        <div className={styles.posterSkeleton} />
      </div>
      <div className={styles.info}>
        <div className={styles.titleSkeleton} />
        <div className={styles.yearSkeleton} />
      </div>
    </div>
  )
}

/* ── Real card ─────────────────────────────────────────────── */
export default function MovieCard({ item, skeleton = false, index = 0 }) {
  const navigate = useNavigate()

  if (skeleton || !item) return <SkeletonCard index={index} />

  const cover    = item.cover?.url || item.image?.url || item.coverUrl || null
  const title    = item.title || 'Untitled'
  const year     = item.releaseDate
    ? new Date(item.releaseDate).getFullYear()
    : item.year || ''
  const rating   = item.imdbRatingValue ? Number(item.imdbRatingValue).toFixed(1) : null
  const type     = TYPE_LABELS[item.subjectType] || ''
  const typeClass = TYPE_COLORS[item.subjectType] || ''
  const subjectId = item.subjectId || item.id

  const go = () => subjectId && navigate(`/details/${subjectId}`)

  return (
    <div
      className={styles.card}
      style={{ animationDelay: `${Math.min(index * 35, 350)}ms` }}
      onClick={go}
      role="button"
      tabIndex={0}
      onKeyDown={e => e.key === 'Enter' && go()}
      aria-label={`${title}${year ? `, ${year}` : ''}`}
    >
      <div className={styles.poster}>
        {cover ? (
          <img
            src={cover}
            alt={title}
            loading="lazy"
            width="154"
            height="231"
            decoding="async"
          />
        ) : (
          <div className={styles.placeholder} aria-hidden="true">🎬</div>
        )}

        <div className={styles.gradient} />
        <div className={styles.hoverOverlay} />

        {type && (
          <span className={`${styles.typeBadge} ${typeClass}`}>{type}</span>
        )}

        {rating && (
          <span className={styles.rating}>
            <svg viewBox="0 0 10 10" width="8" height="8" fill="#facc15" aria-hidden="true">
              <polygon points="5,0.5 6.2,3.6 9.5,3.8 7.1,6 7.9,9.3 5,7.5 2.1,9.3 2.9,6 0.5,3.8 3.8,3.6"/>
            </svg>
            {rating}
          </span>
        )}

        <div className={styles.playHint} aria-hidden="true">
          <svg viewBox="0 0 12 12" width="10" height="10" fill="currentColor" aria-hidden="true">
            <polygon points="2,1 11,6 2,11"/>
          </svg>
          View
        </div>
      </div>

      <div className={styles.info}>
        <p className={styles.title}>{title}</p>
        {year && <p className={styles.year}>{year}</p>}
      </div>
    </div>
  )
}
