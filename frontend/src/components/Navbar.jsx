import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import styles from './Navbar.module.css'

export default function Navbar() {
  const [q, setQ] = useState('')
  const [scrolled, setScrolled] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const handleSearch = (e) => {
    e.preventDefault()
    const trimmed = q.trim()
    if (trimmed) navigate(`/search?q=${encodeURIComponent(trimmed)}`)
  }

  return (
    <nav className={`${styles.nav} ${scrolled ? styles.navScrolled : ''}`}>
      <Link to="/" className={styles.brand}>
        <div className={styles.logoMark}>
          <svg viewBox="0 0 20 20" fill="none" width="14" height="14">
            <polygon points="4,2 18,10 4,18" fill="#fff"/>
          </svg>
        </div>
        <span className={styles.brandName}>MovieBox</span>
      </Link>

      <form className={styles.searchForm} onSubmit={handleSearch}>
        <div className={styles.inputWrap}>
          <svg className={styles.searchIcon} viewBox="0 0 20 20" fill="none">
            <circle cx="9" cy="9" r="6" stroke="currentColor" strokeWidth="1.5"/>
            <path d="M14 14L17.5 17.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
          </svg>
          <input
            className={styles.input}
            type="text"
            placeholder="Search movies, series, music…"
            value={q}
            onChange={e => setQ(e.target.value)}
            autoComplete="off"
          />
          {q && (
            <button
              type="button"
              className={styles.clearBtn}
              onClick={() => setQ('')}
              aria-label="Clear"
            >×</button>
          )}
        </div>
        <button className={styles.searchBtn} type="submit">Search</button>
      </form>

      <div className={styles.links}>
        <Link to="/" className={styles.link}>Home</Link>
        <Link to="/search" className={styles.link}>Browse</Link>
      </div>
    </nav>
  )
}
