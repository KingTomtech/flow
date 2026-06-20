import { useState, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { api } from '../api'
import MovieGrid from '../components/MovieGrid'
import Spinner from '../components/Spinner'
import styles from './Search.module.css'

const SUBJECT_TYPES = [
  { label: 'All',      value: 0 },
  { label: 'Movies',   value: 1 },
  { label: 'TV',       value: 2 },
  { label: 'Music',    value: 3 },
]

const API_VERSIONS = [
  { label: 'v3 Latest', value: 'v3' },
  { label: 'v2',        value: 'v2' },
  { label: 'v1',        value: 'v1' },
]

export default function SearchPage() {
  const [params] = useSearchParams()
  const initialQ = params.get('q') || ''

  const [query, setQuery]           = useState(initialQ)
  const [subjectType, setSubjectType] = useState(0)
  const [apiVersion, setApiVersion] = useState('v3')
  const [page, setPage]             = useState(1)

  useEffect(() => {
    setQuery(params.get('q') || '')
    setPage(1)
  }, [params])

  const enabled = query.trim().length > 0

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['search', apiVersion, query, subjectType, page],
    queryFn: () => {
      if (apiVersion === 'v1') return api.v1.search(query, subjectType, page)
      if (apiVersion === 'v2') return api.v2.search(query, subjectType, page)
      return api.v3.search(query, subjectType, page)
    },
    enabled,
    keepPreviousData: true,
  })

  const items   = data?.items || []
  const pager   = data?.pager || {}
  const hasMore = pager.hasMore || pager.has_more || false
  const total   = pager.totalCount || pager.total_count || 0

  return (
    <div className={styles.page}>
      <div className={styles.topBar}>
        <div className={styles.titleRow}>
          <h1 className={styles.title}>
            {query
              ? <><span className={styles.titleLabel}>Results for</span> <span className={styles.q}>"{query}"</span></>
              : 'Browse'}
          </h1>
          {total > 0 && <span className={styles.count}>{total.toLocaleString()} results</span>}
        </div>

        {/* Filters glass bar */}
        <div className={styles.filtersBar}>
          <div className={styles.filterGroup}>
            <span className={styles.filterLabel}>Source</span>
            <div className={styles.pills}>
              {API_VERSIONS.map(v => (
                <button
                  key={v.value}
                  className={`${styles.pill} ${apiVersion === v.value ? styles.pillActive : ''}`}
                  onClick={() => { setApiVersion(v.value); setPage(1) }}
                >{v.label}</button>
              ))}
            </div>
          </div>

          <div className={styles.separator} />

          <div className={styles.filterGroup}>
            <span className={styles.filterLabel}>Type</span>
            <div className={styles.pills}>
              {SUBJECT_TYPES.map(t => (
                <button
                  key={t.value}
                  className={`${styles.pill} ${subjectType === t.value ? styles.pillActive : ''}`}
                  onClick={() => { setSubjectType(t.value); setPage(1) }}
                >{t.label}</button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* States */}
      {!enabled && (
        <div className={styles.empty}>
          <div className={styles.emptyIcon}>🔍</div>
          <p>Enter a search term to get started.</p>
        </div>
      )}

      {isLoading && <Spinner />}

      {isError && (
        <div className={styles.error}>
          ⚠ {error?.message || 'Something went wrong. The API may be unavailable.'}
        </div>
      )}

      {!isLoading && !isError && enabled && items.length === 0 && (
        <div className={styles.empty}>
          <div className={styles.emptyIcon}>🎬</div>
          <p>No results for "<strong>{query}</strong>". Try another keyword or API version.</p>
        </div>
      )}

      {items.length > 0 && (
        <>
          <MovieGrid
            items={items}
            title={`${items.length} items — page ${pager.page || page}`}
          />

          <div className={styles.pagination}>
            <button
              className={styles.pageBtn}
              disabled={page <= 1}
              onClick={() => { setPage(p => p - 1); window.scrollTo({ top: 0, behavior: 'smooth' }) }}
            >← Prev</button>
            <span className={styles.pageInfo}>Page {page}</span>
            <button
              className={styles.pageBtn}
              disabled={!hasMore}
              onClick={() => { setPage(p => p + 1); window.scrollTo({ top: 0, behavior: 'smooth' }) }}
            >Next →</button>
          </div>
        </>
      )}
    </div>
  )
}
