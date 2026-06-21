export function getMediaType(url, format) {
  if (!url) return null
  const clean = url.toLowerCase().split('?')[0].split('#')[0]
  if (clean.endsWith('.mp4') || clean.endsWith('.m4v') || clean.endsWith('.mov')) return 'video'
  if (clean.endsWith('.m4a') || clean.endsWith('.mp3') || clean.endsWith('.aac') || clean.endsWith('.ogg') || clean.endsWith('.flac')) return 'audio'
  if (format) {
    const f = format.toLowerCase()
    if (f === 'mp4' || f === 'm4v' || f === 'mov') return 'video'
    if (f === 'm4a' || f === 'mp3' || f === 'aac' || f === 'audio') return 'audio'
  }
  return null
}
