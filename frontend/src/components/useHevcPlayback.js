import { useState, useEffect } from 'react'

const WASM_JS  = '/hevcjs/hevc-decode.js'
const WASM_BIN = '/hevcjs/hevc-decode.wasm'
const HEVC_RE  = /^(hvc1|hev1)/i

function nativeHEVCSupport() {
  try {
    return (
      MediaSource.isTypeSupported('video/mp4; codecs="hvc1.1.6.L93.B0"') ||
      MediaSource.isTypeSupported('video/mp4; codecs="hev1.1.6.L93.B0"')
    )
  } catch { return false }
}

function sbAppend(sb, data) {
  const buf = data instanceof Uint8Array
    ? data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength)
    : data
  return new Promise((resolve, reject) => {
    const onEnd = () => { sb.removeEventListener('updateend', onEnd); resolve() }
    sb.addEventListener('updateend', onEnd)
    sb.addEventListener('error', reject, { once: true })
    try { sb.appendBuffer(buf) } catch (e) { reject(e) }
  })
}

async function importMP4Box() {
  const m = await import('mp4box')
  return m.default ?? m
}

async function detectHEVCInBuffer(arrayBuffer) {
  const MP4Box = await importMP4Box()
  return new Promise((resolve) => {
    const mp4 = MP4Box.createFile()
    const timer = setTimeout(() => resolve(false), 3000)
    mp4.onReady = (info) => {
      clearTimeout(timer)
      resolve(info.tracks.some(t => HEVC_RE.test(t.codec)))
    }
    mp4.onError = () => { clearTimeout(timer); resolve(false) }
    arrayBuffer.fileStart = 0
    mp4.appendBuffer(arrayBuffer)
    mp4.flush()
  })
}

async function fragmentMP4(buffer) {
  const MP4Box = await importMP4Box()
  return new Promise((resolve, reject) => {
    const mp4 = MP4Box.createFile()
    const initMap = {}
    const segMap  = { video: [], audio: [] }
    let tracksLeft = 0
    let audioCodec = null

    mp4.onReady = (info) => {
      const vt = info.tracks.find(t => HEVC_RE.test(t.codec))
      if (!vt) { resolve({ isHEVC: false }); return }

      tracksLeft++
      mp4.setSegmentOptions(vt.id, 'video', { nbSamples: 60 })

      const at = info.audioTracks?.[0]
      if (at) {
        tracksLeft++
        audioCodec = at.codec
        mp4.setSegmentOptions(at.id, 'audio', { nbSamples: 200 })
      }

      const inits = mp4.initializeSegmentation()
      for (const s of inits) initMap[s.user] = new Uint8Array(s.buffer)
      mp4.start()
    }

    mp4.onSegment = (_id, user, buf, _sn, last) => {
      if (user === 'video' || user === 'audio') {
        segMap[user].push(new Uint8Array(buf))
      }
      if (last) {
        tracksLeft--
        if (tracksLeft <= 0) {
          resolve({ isHEVC: true, initMap, segMap, audioCodec })
        }
      }
    }

    mp4.onError = (e) => reject(new Error(String(e)))

    buffer.fileStart = 0
    mp4.appendBuffer(buffer)
    mp4.flush()
  })
}

/**
 * Hook that transparently handles HEVC/H.265 video playback by:
 *  1. Probing the codec (512 KB range request — fast, no full download for H.264)
 *  2. Downloading the full file if HEVC is detected
 *  3. Fragmenting it with mp4box.js and transcoding HEVC → H.264 via @hevcjs/core WASM
 *  4. Feeding H.264 fMP4 segments (+ pass-through AAC) into an MSE-backed <video>
 *
 * Returns:
 *   status   — 'probing' | 'native' | 'fetching' | 'transcoding' | 'ready' | 'error'
 *   progress — 0-100
 *   error    — string | null
 */
export function useHevcPlayback(videoRef, url, isVideo) {
  const [status,      setStatus]      = useState('probing')
  const [progress,    setProgress]    = useState(0)
  const [error,       setError]       = useState(null)
  const [seekStalled, setSeekStalled] = useState(false)

  useEffect(() => {
    if (!isVideo || !url) { setStatus('native'); return }
    if (nativeHEVCSupport()) { setStatus('native'); return }

    let cancelled = false
    const disposers = []

    ;(async () => {
      try {
        /* ── 1. Probe codec (partial range request) ───── */
        setStatus('probing'); setProgress(2)

        let isHEVC = false
        try {
          const probeResp = await fetch(url, {
            headers: { Range: 'bytes=0-524287' },
            signal: AbortSignal.timeout(8000),
          })
          const probeBuf = await probeResp.arrayBuffer()
          if (cancelled) return
          isHEVC = await detectHEVCInBuffer(probeBuf)
        } catch {
          isHEVC = false
        }

        if (cancelled) return

        if (!isHEVC) {
          setStatus('native')
          return
        }

        /* ── 2. Download full file with progress ────────── */
        setStatus('fetching'); setProgress(6)

        const resp = await fetch(url)
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`)

        const total = parseInt(resp.headers.get('content-length') || '0', 10)
        const reader = resp.body.getReader()
        const chunks = []
        let loaded = 0

        while (true) {
          const { done, value } = await reader.read()
          if (done) break
          if (cancelled) return
          chunks.push(value)
          loaded += value.byteLength
          if (total > 0) setProgress(6 + Math.round(loaded / total * 32))
        }
        if (cancelled) return

        const totalBytes = chunks.reduce((a, c) => a + c.byteLength, 0)
        const buffer = new ArrayBuffer(totalBytes)
        const view = new Uint8Array(buffer)
        let off = 0
        for (const c of chunks) { view.set(c, off); off += c.byteLength }

        /* ── 3. Fragment MP4 into fMP4 segments ─────────── */
        setStatus('transcoding'); setProgress(40)

        const frag = await fragmentMP4(buffer)
        if (cancelled) return
        if (!frag.isHEVC) { setStatus('native'); return }

        /* ── 4. Transcode HEVC → H.264 via WASM ──────────── */
        setProgress(44)
        const { SegmentTranscoder } = await import('@hevcjs/core')

        const transcoder = new SegmentTranscoder({
          wasmUrl: WASM_JS,
          wasmBinaryUrl: WASM_BIN,
        })
        disposers.push(() => { try { transcoder.destroy() } catch {} })

        await transcoder.init()
        await transcoder.processInitSegment(frag.initMap.video)

        const h264Segs = []
        const vSegs = frag.segMap.video

        for (let i = 0; i < vSegs.length; i++) {
          if (cancelled) return
          const seg = await transcoder.processMediaSegment(vSegs[i])
          if (seg) h264Segs.push(seg)
          setProgress(44 + Math.round((i + 1) / vSegs.length * 46))
        }

        const tail = await transcoder.flush()
        if (tail) h264Segs.push(tail)

        const { initResult } = transcoder
        if (!initResult) throw new Error('WASM produced no H.264 init segment')
        if (cancelled) return

        /* ── 5. MSE: create source buffers & feed data ─────── */
        setProgress(92)
        const video = videoRef.current
        if (!video) throw new Error('Video element gone')

        const ms = new MediaSource()
        const blobURL = URL.createObjectURL(ms)
        disposers.push(() => { try { URL.revokeObjectURL(blobURL) } catch {} })

        video.src = blobURL

        await new Promise((res, rej) => {
          ms.addEventListener('sourceopen', res, { once: true })
          ms.addEventListener('error', rej, { once: true })
        })
        if (cancelled) { try { ms.endOfStream() } catch {}; return }

        const vSB = ms.addSourceBuffer(`video/mp4; codecs="${initResult.codec}"`)
        await sbAppend(vSB, initResult.initSegment)
        for (const seg of h264Segs) {
          if (cancelled) break
          await sbAppend(vSB, seg)
        }

        let aSB = null
        if (!cancelled && frag.initMap.audio && frag.segMap.audio.length > 0) {
          const aMime = `audio/mp4; codecs="${frag.audioCodec || 'mp4a.40.2'}"`
          if (MediaSource.isTypeSupported(aMime)) {
            try {
              aSB = ms.addSourceBuffer(aMime)
              await sbAppend(aSB, frag.initMap.audio)
              for (const seg of frag.segMap.audio) {
                if (cancelled) break
                await sbAppend(aSB, seg)
              }
            } catch (e) {
              console.warn('[hevc] audio pass-through failed:', e)
              aSB = null
            }
          }
        }

        if (!cancelled) {
          try { ms.endOfStream() } catch {}

          /* ── Buffer trim: free memory as playhead advances ─── */
          const KEEP_BEHIND_S = 30   // seconds to keep behind playhead
          const TRIM_THROTTLE_S = 8  // minimum interval between trims
          const activeSBs = [vSB, aSB].filter(Boolean)
          let lastTrimAt = 0
          let trimRunning = false

          async function trimBehindPlayhead(currentTime) {
            if (trimRunning || currentTime - lastTrimAt < TRIM_THROTTLE_S) return
            const trimTo = Math.max(0, currentTime - KEEP_BEHIND_S)
            trimRunning = true
            for (const sb of activeSBs) {
              if (sb.updating || !sb.buffered.length) continue
              const bufStart = sb.buffered.start(0)
              if (bufStart >= trimTo) continue
              await new Promise((res) => {
                const onEnd = () => { sb.removeEventListener('updateend', onEnd); res() }
                sb.addEventListener('updateend', onEnd)
                try { sb.remove(bufStart, trimTo) } catch { res() }
              })
            }
            lastTrimAt = currentTime
            trimRunning = false
          }

          /* ── Seek-into-trimmed-region detection ──────────────── */
          function isTrimmed(seekTarget) {
            for (const sb of activeSBs) {
              if (!sb.buffered.length) continue
              if (sb.buffered.start(0) > seekTarget + 0.5) return true
            }
            return false
          }

          const onTimeUpdate = () => {
            trimBehindPlayhead(video.currentTime)
          }
          const onSeeking = () => {
            if (isTrimmed(video.currentTime)) setSeekStalled(true)
          }
          const onSeeked  = () => setSeekStalled(false)
          const onPlaying = () => setSeekStalled(false)

          video.addEventListener('timeupdate', onTimeUpdate)
          video.addEventListener('seeking',    onSeeking)
          video.addEventListener('seeked',     onSeeked)
          video.addEventListener('playing',    onPlaying)
          disposers.push(() => {
            video.removeEventListener('timeupdate', onTimeUpdate)
            video.removeEventListener('seeking',    onSeeking)
            video.removeEventListener('seeked',     onSeeked)
            video.removeEventListener('playing',    onPlaying)
          })

          setStatus('ready')
          setProgress(100)
        }

      } catch (e) {
        if (!cancelled) {
          console.error('[HEVC pipeline]', e)
          setStatus('error')
          setError(e.message)
        }
      }
    })()

    return () => {
      cancelled = true
      disposers.forEach(d => d())
    }
  }, [url, isVideo])

  return { status, progress, error, seekStalled }
}
