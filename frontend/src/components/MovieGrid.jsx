import MovieCard from './MovieCard'
import styles from './MovieGrid.module.css'

export default function MovieGrid({ items = [], title }) {
  if (!items.length) return null

  return (
    <section className={styles.section}>
      {title && (
        <h2 className={styles.heading}>
          <span className={styles.headingBar} />
          {title}
        </h2>
      )}
      <div className={styles.grid}>
        {items.map((item, i) => (
          <MovieCard key={`${item.subjectId || item.id || 'item'}-${i}`} item={item} />
        ))}
      </div>
    </section>
  )
}
