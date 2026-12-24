function onYouTube(url: URL): boolean {
  return (
    url.protocol === 'https:' && ['www.youtube.com', 'm.youtube.com', 'youtube.com'].includes(url.hostname)
  )
}

function identify(address: string, evidence: string[]): string | null {
  const url = new URL(address)
  const native = onYouTube(url)
  const short = native && /^\/shorts\/([\w-]+)\/?$/.exec(url.pathname)
  if (short) return short[1]
  const id =
    native && url.pathname === '/watch'
      ? url.searchParams.get('v')
      : url.origin === 'https://youtu.be'
        ? url.pathname.slice(1)
        : null
  if (!id) return null
  for (const value of evidence) {
    if (!URL.canParse(value, url)) continue
    const source = new URL(value, url)
    if (onYouTube(source) && source.pathname === '/shorts/' + id) return id
  }
  return null
}

function internal(referrer: string, youtubeOpener: boolean, sameDocument: boolean, id: string): boolean {
  if (sameDocument || youtubeOpener) return true
  if (!URL.canParse(referrer)) return false
  // A fresh Firefox visit may redirect through the very same Short.
  const source = new URL(referrer)
  return onYouTube(source) && routeVideo(source) !== id
}

function routeVideo(url: URL) {
  return url.pathname === '/watch' ? url.searchParams.get('v') : identify(url.href, [])
}

function gate(remaining: number, duration: number) {
  if (remaining <= 0) return 'stop'
  return duration > remaining + 30 && Number.isFinite(duration) ? 'too-long' : 'allow'
}
function youtubeHome() {
  return 'https://www.youtube.com/'
}
