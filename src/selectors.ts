const selectors = {
  controlHosts:
    'ytd-search, ytm-search, ytd-guide-renderer, ytd-masthead, #chips-wrapper, #header.ytd-rich-grid-renderer',
  controls:
    'ytd-feed-filter-chip-bar-renderer, yt-chip-cloud-renderer, yt-chip-cloud-view-model, ytd-mini-guide-renderer, ytd-guide-section-renderer',
  control:
    'button[role="tab"], yt-chip-cloud-chip-renderer, ytd-guide-entry-renderer, ytd-mini-guide-entry-renderer',
  evidence: 'link[rel="canonical"],meta[property="og:url"]',
  activePlayer: 'ytd-reel-video-renderer[is-active] video',
  shortsPlayer: '#shorts-player video',
  player: '#movie_player video'
}

function currentPlayer() {
  if (location.pathname.startsWith('/shorts/')) {
    const short =
      document.querySelector<HTMLVideoElement>(selectors.activePlayer) ??
      document.querySelector<HTMLVideoElement>(selectors.shortsPlayer)
    if (short) return short
  }
  return document.querySelector<HTMLVideoElement>(selectors.player) ?? document.querySelector('video')
}
