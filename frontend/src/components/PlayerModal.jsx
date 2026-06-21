import { useEffect, useRef } from 'react'
import Plyr from 'plyr'
import 'plyr/dist/plyr.css'
import { useHevcPlayback } from './useHevcPlayback'
import styles from './PlayerModal.module.css'

const PLYR_OPTS = {
  controls: [
    'play-large', 'play', 'rewind', 'fast-forward',
    'progress', 'current-time', 'duration',
    'mute', 'volume', 'captions', 'settings', 'pip', 'airplay', 'fullscreen',
  ],
  settings: ['quality', 'speed'],
  speed:    { selected: 1, options: [0.5, 0.75, 1, 1.25, 1.5, 2] },
  keyboard: { focused: true, global: true },
  tooltips: { controls: true, seek: true },
  autoplay: true,
}

const STATUS_LABEL = {
  probing:     'Detecting codec…',
  fetching:    'Downloading…',
  transcoding: 'Transcoding HEVC → H.264…',
}

export default function PlayerModal({ url, title, format, onClose }) {
  const mediaRef = useRef(null)
  const plyrRef  = useRef(null)
  const type     = getMediaType(url, format)
  const isVideo  = type === 'video'

  const { status, progress, error: hevcError, seekStalled } = useHevcPlayback(mediaRef, url, isVideo)

  /* ── HEVC states that block native Plyr init ── */
  const isProcessing = isVideo && ['probing', 'fetching', 'transcoding'].includes(status)
  /* Show native <source> only when HEVC pipeline is not active */
  const useNativeSrc = !isVideo || status === 'native'
  /* Plyr can attach when native OR MSE is ready */
  const canInitPlyr  = !isVideo || status === 'native' || status === 'ready'

  /* ── Plyr lifecycle ── */
  useEffect(() => {
    if (!canInitPlyr || !mediaRef.current) return

    plyrRef.current = new Plyr(mediaRef.current, PLYR_OPTS)

    return () => {
      plyrRef.current?.destroy()
      plyrRef.current = null
    }
  // Re-init when url changes OR when HEVC pipeline finishes (status flips to 'ready')
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, canInitPlyr])

  /* ── Keyboard / scroll lock ── */
  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [onClose])

  if (!type) return null

  const mimeMap = {
    '.mp4': 'video/mp4',
    '.m4v': 'video/mp4',
    '.mov': 'video/quicktime',
    '.m4a': 'audio/mp4',
    '.mp3': 'audio/mpeg',
    '.aac': 'audio/aac',
    '.ogg': 'audio/ogg',
    '.flac': 'audio/flac',
  }
  const ext  = '.' + (url.toLowerCase().split('?')[0].split('.').pop())
  const mime = mimeMap[ext] || (isVideo ? 'video/mp4' : 'audio/mp4')

  return (
    <div className={styles.backdrop} onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className={styles.modal}>

        {/* Header */}
        <div className={styles.header}>
          <div className={styles.titleWrap}>
            <span className={styles.typeTag}>
              {isVideo ? '▶ Video' : '♪ Audio'}
              {isVideo && status === 'ready' && (
                <span className={styles.hevcBadge}>HEVC→H264</span>
              )}
            </span>
            {title && <span className={styles.title}>{title}</span>}
          </div>
          <button className={styles.closeBtn} onClick={onClose} aria-label="Close player">
            <svg viewBox="0 0 14 14" width="12" height="12" fill="none">
              <path d="M1 1l12 12M13 1L1 13" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
            </svg>
          </button>
        </div>

        {/* Player */}
        <div className={styles.playerWrap}>
          {isVideo ? (
            <div className={styles.videoShell}>
              {/* The <video> element is always mounted so the ref stays stable */}
              <video
                ref={mediaRef}
                className={styles.media}
                crossOrigin="anonymous"
                playsInline
              >
                {useNativeSrc && <source src={url} type={mime} />}
              </video>

              {/* HEVC processing overlay */}
              {isProcessing && (
                <div className={styles.hevcOverlay}>
                  <div className={styles.hevcSpinner} />
                  <p className={styles.hevcLabel}>{STATUS_LABEL[status]}</p>
                  {status === 'fetching' && progress > 6 && (
                    <div className={styles.hevcBarTrack}>
                      <div
                        className={styles.hevcBarFill}
                        style={{ width: `${Math.min(100, Math.round((progress - 6) / 32 * 100))}%` }}
                      />
                    </div>
                  )}
                  {status === 'transcoding' && progress > 40 && (
                    <div className={styles.hevcBarTrack}>
                      <div
                        className={styles.hevcBarFill}
                        style={{ width: `${Math.min(100, Math.round((progress - 40) / 52 * 100))}%` }}
                      />
                    </div>
                  )}
                  <p className={styles.hevcSub}>
                    {status === 'probing'     && 'Checking video codec…'}
                    {status === 'fetching'    && 'Downloading video for client-side HEVC decoding'}
                    {status === 'transcoding' && 'WebAssembly HEVC decoder active — transcoding in background'}
                  </p>
                </div>
              )}

              {/* Seek-into-trimmed-region warning */}
              {seekStalled && (
                <div className={styles.seekWarn}>
                  <span>⚠ Seeked past trimmed buffer — memory optimisation keeps only the last 30 s.</span>
                  <span className={styles.seekWarnSub}>Resume play or download for full scrubbing.</span>
                </div>
              )}

              {/* HEVC error overlay */}
              {status === 'error' && (
                <div className={styles.hevcOverlay}>
                  <p className={styles.hevcErrorTitle}>HEVC transcoding failed</p>
                  <p className={styles.hevcSub}>{hevcError}</p>
                  <a href={url} download className={styles.hevcDownloadBtn}>⬇ Download file instead</a>
                </div>
              )}
            </div>
          ) : (
            <div className={styles.audioWrap}>
              <div className={styles.audioArt}>♪</div>
              <audio
                ref={mediaRef}
                className={styles.media}
                crossOrigin="anonymous"
              >
                <source src={url} type={mime} />
              </audio>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className={styles.footer}>
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.externalLink}
          >
            Open in new tab ↗
          </a>
        </div>
      </div>
    </div>
  )
}
