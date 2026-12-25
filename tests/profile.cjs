const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const { Builder } = require('selenium-webdriver')
const { Command } = require('selenium-webdriver/lib/command')
const firefox = require('selenium-webdriver/firefox')

async function profile(autoplay, run) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'unscroll-'))
  let driver
  try {
    const options = new firefox.Options()
      .addArguments('-headless')
      .setPreference('dom.w3c_touch_events.enabled', 1)
      .setPreference('media.autoplay.default', autoplay)
      .setPreference('media.autoplay.blocking_policy', 0)
    if (process.env.FIREFOX_BINARY) options.setBinary(process.env.FIREFOX_BINARY)
    driver = await new Builder().forBrowser('firefox').setFirefoxOptions(options).build()
    console.log('Firefox', (await driver.getCapabilities()).get('browserVersion'), 'autoplay pref', autoplay)
    const page = await driver.getWindowHandle()
    const install = async (origin, allowPrivateBrowsing, popupTest, pageTest) => {
      fs.cpSync('dist', tmp, { recursive: true })
      const file = path.join(tmp, 'manifest.json')
      const manifest = JSON.parse(fs.readFileSync(file))
      manifest.host_permissions = manifest.content_scripts[0].matches = ['http://127.0.0.1/*']
      manifest.permissions.push('sessions')
      fs.writeFileSync(file, JSON.stringify(manifest))
      // Firefox disallows WebDriver executeScript on extension pages.
      if (pageTest)
        for (const name of ['settings', 'history']) {
          fs.appendFileSync(
            path.join(tmp, name + '.js'),
            '\n;(' +
              pageTest +
              ')().then(result => { if (result !== undefined) return browser.storage.session.set({pageResult:result}) }, error => browser.storage.session.set({pageResult:String(error)}))'
          )
        }
      if (popupTest) fs.appendFileSync(path.join(tmp, 'popup.js'), '\n;(' + popupTest + ')()')
      fs.appendFileSync(
        path.join(tmp, 'policy.js'),
        `
        onYouTube = url => url.origin === ${JSON.stringify(origin)}
        if (typeof youtubeHome === 'function') youtubeHome = () => ${JSON.stringify(origin + '/')}
      `
      )
      // Only this disposable loopback copy exposes the test controls.
      fs.appendFileSync(
        path.join(tmp, 'content.js'),
        `
        if (location.pathname === '/shorts/first') document.addEventListener('DOMContentLoaded',async()=>{
          document.body.dataset.replayTiming=JSON.stringify(await browser.runtime.sendMessage('timing'))
        })
        if (location.pathname === '/lab') document.addEventListener('request', async () => {
          const el = document.body
          const answer = await browser.runtime.sendMessage({lab:JSON.parse(el.dataset.request)})
          el.dataset.result = JSON.stringify(answer)
        })
      `
      )
      fs.appendFileSync(
        path.join(tmp, 'background.js'),
        `
        let replayTiming
        const originalEntry=entry
        entry=(tab,id,start)=>{
          const hint=links.get(tab.id)
          if(hint?.replay) replayTiming={delay:start-hint.created,elapsed:Date.now()-hint.created}
          return originalEntry(tab,id,start)
        }
        browser.runtime.onMessage.addListener((msg,sender) => {
          if(msg==='timing') return Promise.resolve(replayTiming??null)
          if (!msg.lab || sender.url !== ${JSON.stringify(origin + '/lab')}) return
          return (async () => {
            const {settings,open,restore,openPage} = msg.lab
            if (['settings.html','history.html'].includes(openPage)) await browser.tabs.create({url:browser.runtime.getURL(openPage),active:false})
            if (msg.lab.popup) await browser.tabs.create({url:browser.runtime.getURL('popup.html'),active:false})
            if (msg.lab.restart) await browser.storage.session.clear()
            if (msg.lab.expire) browser.alarms.create(idleAlarm, {when:Date.now()+100})
            if (settings) {
              await serial(balances)
              const {direct,intentional,nextWarning,views} = settings
              if (settings.matureDirect) await browser.storage.local.set({
                limits:{direct:60}, pendingLimits:{direct:{limit:120,at:Date.now()-1}}
              })
              if (views !== undefined) await browser.storage.local.set({views})
              if (nextWarning !== undefined) await browser.storage.local.set({nextWarning})
              if (direct !== undefined) await browser.storage.local.set({direct,directOverrun:0})
              if (intentional !== undefined) {
                await browser.storage.local.set({intentional})
                await serial(() => changeMode(true))
              }
            }
            if (open) await browser.windows.create({incognito:true,url:open})
            if (restore) await browser.sessions.restore()
            // Read after previously submitted playback receipts have committed.
            await serial(async () => {})
            return {alarm:await browser.alarms.get(idleAlarm),allowed:await browser.extension.isAllowedIncognitoAccess(),
              badge:await browser.action?.getBadgeText({}),
              session:await browser.storage.session.get(null),local:await browser.storage.local.get(null)}
          })()
        })
      `
      )
      // Keep the fixture readable for Firefox 140, which can lose the driver-uploaded temporary XPI.
      const extension = await driver.execute(
        new Command('install addon')
          .setParameter('path', tmp)
          .setParameter('temporary', true)
          .setParameter('allowPrivateBrowsing', allowPrivateBrowsing)
      )
      await driver.get(origin + '/lab')
      return extension
    }
    const lab = async (message = {}) => {
      await driver.executeScript(
        "delete document.body.dataset.result;document.body.dataset.request=arguments[0];document.dispatchEvent(new Event('request'))",
        JSON.stringify(message)
      )
      return JSON.parse(
        await driver.wait(
          () => driver.executeScript('return document.body.dataset.result'),
          5000,
          'Lab failed'
        )
      )
    }
    await run({ driver, page, install, lab })
  } finally {
    if (driver) await driver.quit()
    fs.rmSync(tmp, { recursive: true, force: true })
  }
}
module.exports = profile
