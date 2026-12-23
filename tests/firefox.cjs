// Run against a temporary extension copy and an isolated, headless Firefox profile.
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const http = require('node:http')
const assert = require('node:assert/strict')
const { Builder, By } = require('selenium-webdriver')
const firefox = require('selenium-webdriver/firefox')

function silence(seconds) {
  const bytes = 8000 * seconds
  const buffer = Buffer.alloc(bytes + 44, 128)
  buffer.write('RIFF')
  buffer.writeUInt32LE(bytes + 36, 4)
  buffer.write('WAVEfmt ', 8)
  buffer.writeUInt32LE(16, 16)
  buffer.writeUInt16LE(1, 20)
  buffer.writeUInt16LE(1, 22)
  buffer.writeUInt32LE(8000, 24)
  buffer.writeUInt32LE(8000, 28)
  buffer.writeUInt16LE(1, 32)
  buffer.writeUInt16LE(8, 34)
  buffer.write('data', 36)
  buffer.writeUInt32LE(bytes, 40)
  return buffer
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1')
  if (url.pathname === '/media') {
    const data = silence(url.searchParams.has('long') ? 91 : 90)
    res.writeHead(200, {'Content-Type':'audio/wav','Content-Length':data.length})
    return res.end(data)
  }
  res.setHeader('Content-Type','text/html; charset=utf-8')
  res.end(`<!doctype html><meta charset="utf-8">
    ${url.searchParams.has('proof') ? '<link rel="canonical" href="/shorts/a">' : ''}
    <a href="/shorts/a" target="_blank">New tab</a>
    <a href="/shorts/a">Same tab</a>
    <video autoplay controls src="/media${url.search}"></video>
    <script>window.starts=0;document.querySelector('video').onplaying=()=>window.starts++</script>`)
})

async function main() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'unscroll-'))
  let driver
  try {
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
    const origin = 'http://127.0.0.1:' + server.address().port
    fs.cpSync('dist', tmp, {recursive:true})
    const manifestPath = path.join(tmp,'manifest.json')
    const manifest = JSON.parse(fs.readFileSync(manifestPath))
    manifest.host_permissions = manifest.content_scripts[0].matches = ['http://127.0.0.1/*']
    fs.writeFileSync(manifestPath, JSON.stringify(manifest))
    // Substitute the test origin and a known 60-second balance only in this copy.
    fs.appendFileSync(path.join(tmp,'policy.js'), '\nonYouTube = url => url.origin === ' + JSON.stringify(origin))
    const bg = path.join(tmp, 'background.js')
    fs.appendFileSync(bg, '\nbrowser.storage.session.set({direct:60})')
    const options = new firefox.Options().addArguments('-headless').setPreference('media.autoplay.default', 0)
    if (process.env.FIREFOX_BINARY) options.setBinary(process.env.FIREFOX_BINARY)
    driver = await new Builder().forBrowser('firefox').setFirefoxOptions(options).build()
    console.log('Firefox', (await driver.getCapabilities()).get('browserVersion'))
    await driver.installAddon(tmp, true)
    const visit = route => driver.get(origin + route)
    const js = script => driver.executeScript('return ' + script)
    const prompt = async text => {
      const title = () => js('document.querySelector("#unscroll-gate[open] h2")?.textContent')
      await driver.wait(async () => (await title()) === text, 6000,
        'Expected '+text)
      assert.deepEqual(await js('[document.querySelector("video").paused,document.querySelector("video").muted,window.starts]'), [true,true,0])
      console.log('PASS',text)
    }
    const watch = 'Watch this one Short?'
    const blocked = 'Intentional Mode required'
    await visit('/shorts/a')
    await prompt(watch)
    await driver.findElement(By.xpath('//button[text()="Watch"]')).click()
    await driver.wait(() => js('window.starts === 1 && !document.querySelector("video").muted'), 5000)
    console.log('PASS Watch starts playback')
    assert.equal(await js('window.dispatchEvent(new WheelEvent("wheel",{cancelable:true}))'),false)
    assert.equal(await js('window.dispatchEvent(new KeyboardEvent("keydown",{key:"ArrowDown",cancelable:true}))'),false)
    await driver.executeScript('document.querySelector("video").currentTime=89.95')
    await driver.wait(() => js('document.querySelector("#unscroll-gate[open] h2")?.textContent === "End of Short"'), 5000)
    assert.deepEqual(await js('Array.from(document.querySelectorAll("#unscroll-gate button"), b=>b.textContent)'),['Replay'])
    console.log('PASS wheel and Down blocked, Replay only at end')
    await driver.navigate().refresh()
    await prompt(watch)
    await visit('/shorts/b?long')
    await prompt('This Short is too long for today’s limit.')
    await visit('/watch?v=a&proof')
    await prompt(watch)
    await visit('/watch?v=a')
    await driver.wait(() => js('window.starts > 0'),5000)
    assert.equal(await js('!!document.querySelector("#unscroll-gate")'),false)
    console.log('PASS regular player unaffected')
    const parent = await driver.getWindowHandle()
    await driver.findElement(By.linkText('New tab')).click()
    await driver.wait(async () => (await driver.getAllWindowHandles()).length === 2,5000)
    await driver.switchTo().window((await driver.getAllWindowHandles()).find(id => id !== parent))
    await prompt(blocked)
    await driver.close()
    await driver.switchTo().window(parent)
    await driver.findElement(By.linkText('Same tab')).click()
    await prompt(blocked)
  } finally {
    server.close()
    if (driver) await driver.quit()
    fs.rmSync(tmp,{recursive:true,force:true})
  }
}
main().catch(error => { console.error(error); process.exitCode = 1 })
