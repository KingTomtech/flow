import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { api } from '../api'
import Spinner from '../components/Spinner'
import MovieGrid from '../components/MovieGrid'
import PlayerModal from '../components/PlayerModal'
import { getMediaType } from '../components/playerUtils'
import styles from './Details.module.css'

const RESOLUTIONS = ['best', '1080P', '720P', '480P', '360P', 'worst']

function formatSize(bytes) {
  if (!bytes) return ''
  const mb = bytes / 1024 / 1024
  return mb >= 1024 ? `${(mb / 1024).toFixed(1)} GB` : `${mb.toFixed(0)} MB`
}

function formatDuration(secs) {
  if (!secs) return ''
  const h = Math.floor(secs / 3600)
  const m = Math.floor((secs % 3600) / 60)
  const s = secs % 60
  return h > 0 ? `${h}h ${m}m` : `${m}m ${s}s`
}

function buildFilename(title, year, resolution, ext = 'mp4') {
  const safe = (title || 'video').replace(/[^a-z0-9]/gi, '_').replace(/_+/g, '_')
  const res = resolution ? `_${resolution}p` : ''
  const yr = year ? `_${year}` : ''
  return `${safe}${yr}${res}.${ext}`
}

function extractStreamLinks(streamData, itemResourceDetectors) {
  const streams = streamData?.streams
  if (Array.isArray(streams) && streams.length > 0) {
    return streams
      .filter(s => s.url)
      .sort((a, b) => (b.resolution || 0) - (a.resolution || 0))
      .map(s => ({
        label: s.resolution ? `${s.resolution}p` : (s.format || 'Stream'),
        url: s.url,
        size: s.size,
        duration: s.duration,
        codec: s.codecName,
        format: s.format,
      }))
  }
  if (Array.isArray(itemResourceDetectors) && itemResourceDetectors.length > 0) {
    const links = []
    for (const det of itemResourceDetectors) {
      for (const r of (det.resolutionList || [])) {
        if (r.resourceLink) {
          links.push({
            label: r.resolution ? `${r.resolution}p` : (det.codecName || 'Stream'),
            url: r.resourceLink,
            size: r.size ? Number(r.size) : null,
            duration: r.duration,
            codec: r.codecName || det.codecName,
            format: 'MP4',
          })
        }
      }
    }
    if (links.length > 0) return links
  }
  return []
}

/* ─── Panel wrapper with glass effect ──────────────────── */
function Panel({ title, onClose, children }) {
  return (
    <section className={styles.panel}>
      <div className={styles.panelHeader}>
        <h2 className={styles.panelTitle}>{title}</h2>
        {onClose && (
          <button className={styles.panelClose} onClick={onClose} aria-label="Close">
            <svg viewBox="0 0 12 12" width="10" height="10" fill="currentColor">
              <path d="M1 1l10 10M11 1L1 11" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
            </svg>
          </button>
        )}
      </div>
      {children}
    </section>
  )
}

/* ─── Details Page ──────────────────────────────────────── */
export default function DetailsPage() {
  const { subjectId } = useParams()
  const navigate = useNavigate()
  const [resolution, setResolution] = useState('best')
  const [showDownloads, setShowDownloads] = useState(false)
  const [showSeasons, setShowSeasons] = useState(false)
  const [streamSe, setStreamSe] = useState(1)
  const [streamEp, setStreamEp] = useState(1)
  const [fetchStream, setFetchStream] = useState(false)
  const [player, setPlayer] = useState(null) // { url, title, format }

  /* Item details */
  const { data: item, isLoading, isError } = useQuery({
    queryKey: ['item-details', subjectId],
    queryFn: () => api.v3.itemDetails(subjectId, false),
    enabled: !!subjectId,
  })

  /* Similar titles */
  const { data: similar } = useQuery({
    queryKey: ['search-similar', item?.title],
    queryFn: () => api.v3.search(item.title, 0, 1),
    enabled: !!item?.title,
  })

  /* Downloads — only fetch when panel is open */
  const { data: downloads, isLoading: dlLoading } = useQuery({
    queryKey: ['downloads', subjectId, resolution],
    queryFn: () => api.v3.downloads(subjectId, resolution),
    enabled: showDownloads,
  })

  /* Seasons — FIX: use enabled:true + staleTime so toggling doesn't break it */
  const { data: seasons, isLoading: seasonLoading } = useQuery({
    queryKey: ['seasons', subjectId],
    queryFn: () => api.v3.seasons(subjectId),
    enabled: showSeasons,          // fetches on first open
    staleTime: 5 * 60 * 1000,     // cached for 5 min — toggling hide/show won't re-fetch
  })

  /* Stream — only when user clicks the button, needs item loaded for detailPath */
  const detailPath = item?.detailPath || item?.slug || item?.path || ''
  const {
    data: streamData,
    isLoading: streamLoading,
    isError: streamError,
    error: streamRawError,
  } = useQuery({
    queryKey: ['stream', subjectId, streamSe, streamEp, detailPath],
    queryFn: () => api.v1.stream(subjectId, streamSe, streamEp, detailPath),
    enabled: fetchStream && !!item,
    retry: false,
  })

  /* ── Auto-fallback: open Downloads when stream is blocked ── */
  useEffect(() => {
    if (streamError) {
      setShowDownloads(true)
    }
  }, [streamError])

  /* ── Render states ───────────────────────── */
  if (isLoading) return <div className={styles.page}><Spinner /></div>

  if (isError || !item) return (
    <div className={styles.page}>
      <div className={styles.errorState}>
        <p>Could not load details for this item.</p>
        <button className={styles.backBtn} onClick={() => navigate(-1)}>← Go Back</button>
      </div>
    </div>
  )

  /* ── Data ───────────────────────────────── */
  const cover     = item.cover?.url || null
  const year      = item.releaseDate ? new Date(item.releaseDate).getFullYear() : ''
  const rating    = item.imdbRatingValue ? Number(item.imdbRatingValue).toFixed(1) : null
  const genres    = item.genre || []
  const desc      = item.description || ''
  const country   = item.countryName || ''
  const duration  = item.durationSeconds ? formatDuration(item.durationSeconds) : (item.duration || null)
  const staff     = item.staffList || []
  const isTV      = item.subjectType === 2

  const similarItems = (similar?.items || [])
    .filter(s => s.subjectId !== subjectId)
    .slice(0, 12)

  const downloadList         = downloads?.list || []
  const collectionResolutions = downloads?.collectionResolutions || []
  const seasonList           = seasons?.seasons || []
  const streamLinks          = extractStreamLinks(streamData, item.resourceDetectors)

  return (
    <div className={styles.page}>
      {/* Player modal */}
      {player && (
        <PlayerModal
          url={player.url}
          title={player.title}
          format={player.format}
          onClose={() => setPlayer(null)}
        />
      )}

      {/* Back button */}
      <button className={styles.backBtn} onClick={() => navigate(-1)}>
        <svg viewBox="0 0 12 12" width="11" height="11" fill="none">
          <path d="M8 1L3 6l5 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
        Back
      </button>

      {/* ── Hero header ──────────────────────── */}
      <div className={styles.header}>
        {cover && (
          <div
            className={styles.backdrop}
            style={{ backgroundImage: `url(${cover})` }}
          />
        )}
        <div className={styles.backdropScrim} />

        <div className={styles.headerInner}>
          {cover && (
            <div className={styles.posterWrap}>
              <img className={styles.poster} src={cover} alt={item.title} />
              <div className={styles.posterSheen} />
            </div>
          )}

          <div className={styles.meta}>
            <div className={styles.metaBadges}>
              {year    && <span className={styles.badge}>{year}</span>}
              {country && <span className={styles.badge}>{country}</span>}
              {duration && <span className={styles.badge}>{duration}</span>}
              {item.subjectType === 1 && <span className={`${styles.badge} ${styles.badgeMovie}`}>Movie</span>}
              {item.subjectType === 2 && <span className={`${styles.badge} ${styles.badgeTV}`}>TV Series</span>}
              {item.contentRating   && <span className={styles.badge}>{item.contentRating}</span>}
            </div>

            <h1 className={styles.title}>{item.title}</h1>

            {rating && (
              <div className={styles.ratingRow}>
                <span className={styles.star}>⭐</span>
                <span className={styles.ratingVal}>{rating}</span>
                <span className={styles.ratingLabel}>IMDB</span>
              </div>
            )}

            {genres.length > 0 && (
              <div className={styles.genres}>
                {genres.map(g => <span key={g} className={styles.genre}>{g}</span>)}
              </div>
            )}

            {desc && <p className={styles.desc}>{desc}</p>}

            <div className={styles.actions}>
              <button
                className={styles.primaryBtn}
                onClick={() => setFetchStream(true)}
              >
                <svg viewBox="0 0 12 12" width="11" height="11" fill="currentColor">
                  <polygon points="2,1 11,6 2,11"/>
                </svg>
                Stream Links
              </button>

              <button
                className={`${styles.secondaryBtn} ${showDownloads ? styles.btnActive : ''}`}
                onClick={() => setShowDownloads(v => !v)}
              >
                {showDownloads ? '▲' : '⬇'} Downloads
              </button>

              {isTV && (
                <button
                  className={`${styles.secondaryBtn} ${showSeasons ? styles.btnActive : ''}`}
                  onClick={() => setShowSeasons(v => !v)}
                >
                  {showSeasons ? '▲' : '📋'} Seasons
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className={styles.body}>

        {/* ── Stream Links ────────────────────── */}
        {fetchStream && (
          <Panel title="Stream Links" onClose={() => setFetchStream(false)}>
            {isTV && (
              <div className={styles.epPicker}>
                <label className={styles.epLabel}>
                  Season
                  <input
                    type="number" min="0" value={streamSe}
                    className={styles.epInput}
                    onChange={e => { setStreamSe(Number(e.target.value)); setFetchStream(false) }}
                  />
                </label>
                <label className={styles.epLabel}>
                  Episode
                  <input
                    type="number" min="1" value={streamEp}
                    className={styles.epInput}
                    onChange={e => { setStreamEp(Number(e.target.value)); setFetchStream(false) }}
                  />
                </label>
                <button className={styles.loadBtn} onClick={() => setFetchStream(true)}>Load</button>
              </div>
            )}

            {streamLoading ? (
              <Spinner size={28} />
            ) : streamLinks.length > 0 ? (
              <div className={styles.listStack}>
                {streamLinks.map((s, i) => (
                  <div key={i} className={styles.listRow}>
                    <div className={styles.rowLeft}>
                      <span className={styles.resBadge}>{s.label}</span>
                      {s.codec && <span className={styles.codecBadge}>{s.codec}</span>}
                      {s.duration > 0 && <span className={styles.rowMeta}>{formatDuration(s.duration)}</span>}
                      {s.size > 0 && <span className={styles.rowMeta}>{formatSize(s.size)}</span>}
                    </div>
                    <div className={styles.rowActions}>
                      {getMediaType(s.url, s.format) ? (
                        <button
                          className={styles.btnPrimary}
                          onClick={() => setPlayer({ url: s.url, title: `${item.title} — ${s.label}`, format: s.format })}
                        >▶ Play</button>
                      ) : (
                        <a
                          className={styles.btnPrimary}
                          href={s.url}
                          target="_blank"
                          rel="noopener noreferrer"
                        >↗ Open</a>
                      )}
                      <a
                        className={styles.btnSecondary}
                        href={s.url}
                        download={buildFilename(item.title, year, s.label?.replace('p', ''))}
                        title="Download"
                      >⬇</a>
                    </div>
                  </div>
                ))}
              </div>
            ) : streamError ? (
              <div className={styles.errorBanner}>
                {(() => {
                  const status = streamRawError?.response?.status
                  if (status === 403) return (
                    <>
                      <strong>Stream blocked (403).</strong>{' '}
                      This title's direct stream requires region access or authentication.{' '}
                      Download links have been opened below — they work without restrictions.
                    </>
                  )
                  if (status === 502 || status === 503) return (
                    <>
                      <strong>Upstream unavailable ({status}).</strong>{' '}
                      The streaming server is temporarily down. Download links are available below.
                    </>
                  )
                  return (
                    <>
                      <strong>Stream unavailable{status ? ` (${status})` : ''}.</strong>{' '}
                      The upstream server could not be reached.{' '}
                      Download links have been opened below.
                    </>
                  )
                })()}
              </div>
            ) : streamData ? (
              <p className={styles.noData}>
                No playable stream links found for this title.{' '}
                <button className={styles.errorLink} onClick={() => setShowDownloads(true)}>Try Downloads ↓</button>
              </p>
            ) : null}
          </Panel>
        )}

        {/* ── Downloads ────────────────────────── */}
        {showDownloads && (
          <Panel title="Download Links" onClose={() => setShowDownloads(false)}>
            {/* Resolution picker */}
            <div className={styles.resPicker}>
              {RESOLUTIONS.map(r => (
                <button
                  key={r}
                  className={`${styles.resPill} ${resolution === r ? styles.resPillActive : ''}`}
                  onClick={() => setResolution(r)}
                >{r}</button>
              ))}
            </div>

            {collectionResolutions.length > 0 && (
              <div className={styles.collectionBar}>
                <span className={styles.collectionLabel}>Available:</span>
                {collectionResolutions.map(cr => (
                  <span key={cr.resolution} className={styles.collectionBadge}>
                    {cr.resolution}p · {cr.epNum} ep{cr.epNum !== 1 ? 's' : ''}
                  </span>
                ))}
              </div>
            )}

            {dlLoading ? <Spinner size={28} /> : downloadList.length > 0 ? (
              <div className={styles.listStack}>
                {downloadList.map((d, i) => (
                  <div key={`dl-${d.resourceId || ''}-${i}`} className={styles.listRow}>
                    <div className={styles.rowLeft}>
                      <span className={styles.resBadge}>{d.resolution ? `${d.resolution}p` : '—'}</span>
                      {d.codecName && <span className={styles.codecBadge}>{d.codecName}</span>}
                      {isTV && d.se != null && (
                        <span className={styles.epLabel2}>S{d.se}E{d.ep}{d.title ? ` — ${d.title}` : ''}</span>
                      )}
                      {!isTV && d.title && <span className={styles.epLabel2}>{d.title}</span>}
                      <span className={styles.rowMeta}>
                        {formatSize(d.size)}{d.duration ? ` · ${formatDuration(d.duration)}` : ''}{d.uploadBy ? ` · ${d.uploadBy}` : ''}
                      </span>
                    </div>
                    <div className={styles.rowActions}>
                      {d.resourceLink && getMediaType(d.resourceLink, d.codecName) && (
                        <button
                          className={styles.btnPrimary}
                          onClick={() => setPlayer({
                            url: d.resourceLink,
                            title: isTV && d.se != null
                              ? `${item.title} S${d.se}E${d.ep}${d.title ? ` — ${d.title}` : ''}`
                              : (d.title || item.title),
                            format: d.codecName,
                          })}
                        >▶ Play</button>
                      )}
                      {d.resourceLink && (
                        <a
                          className={getMediaType(d.resourceLink, d.codecName) ? styles.btnSecondary : styles.btnPrimary}
                          href={d.resourceLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          download={buildFilename(
                            isTV && d.se != null
                              ? `${item.title}_S${String(d.se).padStart(2,'0')}E${String(d.ep).padStart(2,'0')}`
                              : (d.title || item.title),
                            year,
                            d.resolution
                          )}
                        >⬇ Download</a>
                      )}
                      {d.sourceUrl && (
                        <a className={styles.btnSecondary} href={d.sourceUrl} target="_blank" rel="noopener noreferrer">Info</a>
                      )}
                    </div>
                  </div>
                ))}
                {downloads?.pager?.hasMore && (
                  <p className={styles.noData} style={{ marginTop: 8 }}>
                    Page {downloads.pager.page} · {downloads.pager.totalCount} total files
                  </p>
                )}
              </div>
            ) : (
              <p className={styles.noData}>No download links found for this resolution.</p>
            )}
          </Panel>
        )}

        {/* ── Seasons ──────────────────────────── */}
        {showSeasons && (
          <Panel title="Seasons" onClose={() => setShowSeasons(false)}>
            {seasonLoading ? <Spinner size={28} /> : seasonList.length > 0 ? (
              <div className={styles.seasonGrid}>
                {seasonList.map(s => (
                  <div key={s.se} className={styles.seasonCard}>
                    <div className={styles.seasonNum}>Season {s.se}</div>
                    <div className={styles.seasonEps}>{s.maxEp} episodes</div>
                    {s.resolutions?.length > 0 && (
                      <div className={styles.seasonRes}>
                        {s.resolutions.map(r => (
                          <span key={r.resolution} className={styles.collectionBadge}>{r.resolution}p</span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className={styles.noData}>No season info available.</p>
            )}
          </Panel>
        )}

        {/* ── Available Sources ─────────────────── */}
        {item.resourceDetectors?.length > 0 && (
          <Panel title="Available Sources">
            <div className={styles.listStack}>
              {item.resourceDetectors.map((rd, i) => (
                <div key={`rd-${rd.resourceId || ''}-${i}`} className={styles.listRow}>
                  <div className={styles.rowLeft}>
                    <span className={styles.resBadge}>{rd.codecName || `Source ${i + 1}`}</span>
                    <span className={styles.rowMeta}>
                      {rd.totalEpisode ? `${rd.totalEpisode} eps` : ''}
                      {rd.totalSize ? ` · ${formatSize(Number(rd.totalSize))}` : ''}
                      {rd.uploadBy ? ` · ${rd.uploadBy}` : ''}
                    </span>
                    {rd.resolutionList?.length > 0 && (
                      <span className={styles.rowMeta}>
                        {rd.resolutionList.map(r => `${r.resolution}p`).join(' / ')}
                      </span>
                    )}
                  </div>
                  <div className={styles.rowActions}>
                    {rd.resourceLink && (
                      <a className={styles.btnPrimary} href={rd.resourceLink} target="_blank" rel="noopener noreferrer">Open</a>
                    )}
                    {rd.downloadUrl && (
                      <a className={styles.btnSecondary} href={rd.downloadUrl} target="_blank" rel="noopener noreferrer" download>⬇</a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </Panel>
        )}

        {/* ── Cast & Crew ───────────────────────── */}
        {staff.length > 0 && (
          <Panel title="Cast & Crew">
            <div className={styles.staffScroll}>
              {staff.slice(0, 20).map((s, i) => (
                <div key={`staff-${s.staffId || ''}-${i}`} className={styles.staffCard}>
                  {s.avatarUrl ? (
                    <img
                      src={s.avatarUrl}
                      alt={s.name}
                      className={styles.staffAvatar}
                      onError={e => { e.target.style.display = 'none' }}
                    />
                  ) : (
                    <div className={styles.staffAvatarPlaceholder}>
                      {s.name?.charAt(0) || '?'}
                    </div>
                  )}
                  <p className={styles.staffName}>{s.name}</p>
                  {s.character && <p className={styles.staffRole}>{s.character}</p>}
                </div>
              ))}
            </div>
          </Panel>
        )}

        {/* ── Languages & Dubs ─────────────────── */}
        {item.dubs?.length > 0 && (
          <Panel title="Languages">
            <div className={styles.genres}>
              {item.dubs.map((d, i) => (
                <span
                  key={`dub-${d.subjectId || d.lanCode || ''}-${i}`}
                  className={`${styles.genre} ${d.original ? styles.genreOriginal : ''}`}
                >
                  {d.lanName || d.lanCode}{d.original ? ' (Original)' : ''}
                </span>
              ))}
            </div>
          </Panel>
        )}

        {/* ── Similar Titles ────────────────────── */}
        {similarItems.length > 0 && (
          <div className={styles.similarSection}>
            <MovieGrid items={similarItems} title="Similar Titles" />
          </div>
        )}
      </div>
    </div>
  )
}
