import MovieCard from './MovieCard'
import styles from './MovieGrid.module.css'

const SKELETON_COUNT_GRID = 12
const SKELETON_COUNT_ROW  = 8

export default function MovieGrid({
  items    = [],
  title,
  loading  = false,
  variant  = 'grid',   /* 'grid' | 'row' */
}) {
  const isRow = variant === 'row'
  const skeletonN = isRow ? SKELETON_COUNT_ROW : SKELETON_COUNT_GRID

  if (!loading && !items.length) return null

  return (
    <section className={`${styles.section} ${isRow ? styles.sectionRow : ''}`}>
      {title && (
        <div className={styles.headingRow}>
          <h2 className={styles.heading}>
            <span className={styles.headingBar} aria-hidden="true" />
            {title}
          </h2>
        </div>
      )}

      <div className={isRow ? styles.row : styles.grid}>
        {loading
          ? Array.from({ length: skeletonN }).map((_, i) => (
              <div key={`skel-${i}`} className={isRow ? styles.rowCardWrap : undefined}>
                <MovieCard item={null} skeleton index={i} />
              </div>
            ))
          : items.map((item, i) => (
              <div
                key={`${item.subjectId || item.id || 'item'}-${i}`}
                className={isRow ? styles.rowCardWrap : undefined}
              >
                <MovieCard item={item} index={i} />
              </div>
            ))
        }
      </div>
    </section>
  )
}
