import { Link } from 'react-router-dom'
import { useWatchlist } from '../context/WatchlistContext'
import MovieGrid from '../components/MovieGrid'
import styles from './WatchlistPage.module.css'

export default function WatchlistPage() {
  const { list, clear } = useWatchlist()

  return (
    <div className={styles.page}>
      {/* Header */}
      <div className={styles.header}>
        <div className={styles.headerLeft}>
          <div className={styles.headerIcon} aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="currentColor" width="22" height="22">
              <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.27 2 8.5 2 5.41 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.08C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.41 22 8.5c0 3.77-3.4 6.86-8.55 11.53L12 21.35z"/>
            </svg>
          </div>
          <div>
            <h1 className={styles.title}>My Watchlist</h1>
            <p className={styles.subtitle}>
              {list.length === 0
                ? 'No titles saved yet'
                : `${list.length} ${list.length === 1 ? 'title' : 'titles'} saved`}
            </p>
          </div>
        </div>

        {list.length > 0 && (
          <button
            className={styles.clearBtn}
            onClick={() => {
              if (window.confirm('Clear your entire watchlist?')) clear()
            }}
            aria-label="Clear watchlist"
          >
            Clear all
          </button>
        )}
      </div>

      {/* Content */}
      {list.length === 0 ? (
        <div className={styles.empty}>
          <div className={styles.emptyHeart} aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" width="56" height="56">
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
            </svg>
          </div>
          <p className={styles.emptyTitle}>Your watchlist is empty</p>
          <p className={styles.emptyDesc}>
            Tap the ♥ on any card to save movies and shows here.
          </p>
          <Link to="/" className={styles.browseBtn}>Browse content</Link>
        </div>
      ) : (
        <MovieGrid items={list} title="Saved titles" />
      )}
    </div>
  )
}
