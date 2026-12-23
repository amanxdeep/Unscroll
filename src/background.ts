// Only permitted opener hosts expose a URL. Keep the URL out of the response.
browser.runtime.onMessage.addListener(async (message, sender) => {
  if (message !== 'entry' || !sender.tab) return
  const opener = sender.tab.openerTabId
  const parent = opener === undefined ? undefined : await browser.tabs.get(opener).catch(() => undefined)
  const settings = await browser.storage.session.get(['intentional', 'direct', 'autoplay'])
  return {
    youtubeOpener: !!parent?.url && onYouTube(new URL(parent.url)),
    intentional: settings.intentional,
    direct: settings.direct ?? 300,
    autoplay: settings.autoplay === true
  }
})
