// Dynamic YouTube surfaces and same-document transitions, without network access.
const assert = require('node:assert/strict')
const http = require('node:http')
const { once } = require('node:events')
const { By } = require('selenium-webdriver')
const profile = require('./profile.cjs')

const server = http.createServer((req, res) => {
  res.setHeader('Content-Type','text/html; charset=utf-8')
  res.end(`<!doctype html><body>
    <ytd-guide-entry-renderer id="nav"><a href="/shorts">Shorts</a></ytd-guide-entry-renderer>
    <ytd-rich-item-renderer id="card"><a href="/shorts/first">Short</a></ytd-rich-item-renderer>
    <ytd-rich-item-renderer id="lesson"><a href="/watch?v=lecture">Course</a></ytd-rich-item-renderer>
    <ytd-comment-thread-renderer><a id="comment" href="/shorts/first">Shared in a comment</a></ytd-comment-thread-renderer>
    <ytd-search><ytd-reel-shelf-renderer id="shelf"><a href="/shorts/first">Short</a></ytd-reel-shelf-renderer>
      <ytd-video-renderer id="result"><a href="/shorts/second">Search Short</a></ytd-video-renderer>
    </ytd-search>
    <div id="movie_player"><video controls></video></div>
    <button id="navigation-button-down">Next Short</button>
    <button id="navigation-button-up">Previous Short</button>
    <script>
      const video = document.querySelector('video')
      const canvas = document.createElement('canvas')
      video.srcObject = canvas.captureStream(10)
      setInterval(()=> canvas.getContext('2d').fillRect(0,0,10,10),100)
    </script>`)
})

async function main() {
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const origin = 'http://127.0.0.1:' + server.address().port
  try {
    await profile(0, async ({ driver, install, lab }) => {
      await install(origin,false)
      const visit = route => driver.get(origin+route)
      const js = script => driver.executeScript('return '+script)
      const visible = id => js(`!!document.getElementById('${id}')?.getClientRects().length`)
      const change = route => driver.executeScript(`
        history.pushState({}, '', arguments[0])
        document.dispatchEvent(new Event('yt-navigate-finish'))
      `,route)
      const title = () => js('document.querySelector("#unscroll-gate[open] h2")?.textContent')
      const video = 'document.querySelector("video")'
      for (const route of ['/', '/feed/subscriptions', '/@course', '/watch?v=lecture','/results?search_query=x']) {
        await visit(route)
        for (const id of ['card','nav','shelf','result','unscroll-reveal']) assert.equal(await visible(id),false, route+' '+id)
        assert.ok(await visible('lesson') && await visible('comment'))
      }
      console.log('PASS M2 Strict mode hides Shorts shelves, cards, search results and navigation')
      await visit('/lab')
      await lab({settings:{intentional:60, autoplay:true}})
      await visit('/results?search_query=one')
      await driver.wait(()=>visible('unscroll-reveal'),5000)
      assert.equal(await visible('result'),false)
      await driver.findElement(By.id('unscroll-reveal')).click()
      assert.ok(await visible('shelf') && await visible('result'))
      assert.equal(await visible('nav'),false)
      assert.equal(await visible('card'),false)
      await change('/results?search_query=two')
      assert.equal(await visible('result'),false)
      await driver.executeScript("document.querySelector('ytd-search').insertAdjacentHTML('beforeend','<ytd-video-renderer id=late><a href=/shorts/later>Later</a></ytd-video-renderer>')")
      assert.equal(await visible('late'),false)
      console.log('PASS M2 Intentional reveal is search-only and resets for new queries and late results')
      await change('/shorts/first')
      await driver.wait(async()=>await title()==='Play this Short?',10000)
      assert.ok(await js(video+'.paused'))
      await driver.findElement(By.xpath('//button[text()="Play"]')).click()
      await driver.wait(()=>js('!'+video+'.paused'),5000)
      assert.equal(await visible('navigation-button-down'),false)
      await driver.executeScript(video+'.loop=true')
      await driver.wait(()=>js('!'+video+'.loop'),3000,'Site re-enabled looping')
      await change('/shorts/second')
      await driver.wait(async()=>await title()==='End of Short',5000,'Feed advanced')
      assert.ok(await js(video+'.paused'))
      await change('/watch?v=lecture')
      await driver.executeScript(video+'.play()')
      await driver.wait(()=>js('!'+video+'.paused && !document.querySelector("#unscroll-gate")'),5000)
      assert.equal(await js('window.dispatchEvent(new WheelEvent("wheel",{cancelable:true}))'),true)
      console.log('PASS M2 new Shorts blocked on in-page navigation, regular playback and scrolling restored')
    })
  } finally { server.close() }
}
main().catch(error => {console.error(error);process.exitCode=1})
