// Dynamic YouTube surfaces and same-document transitions, without network access.
const assert = require('node:assert/strict')
const http = require('node:http')
const { once } = require('node:events')
const { By } = require('selenium-webdriver')
const { Pointer } = require('selenium-webdriver/lib/input')
const profile = require('./profile.cjs')

async function swipe(driver) {
  const finger = new Pointer('touchscreen', Pointer.Type.TOUCH)
  await driver
    .actions()
    .insert(
      finger,
      finger.move({ x: 150, y: 330, duration: 0 }),
      finger.press(),
      finger.move({ x: 150, y: 80, duration: 350 }),
      finger.release()
    )
    .perform()
}

let slowReplay = false
const server = http.createServer(async (req, res) => {
  if (slowReplay && req.url === '/shorts/first') {
    slowReplay = false
    await new Promise((resolve) => setTimeout(resolve, 5500))
  }
  res.setHeader('Content-Type', 'text/html; charset=utf-8')
  res.end(`<!doctype html><body>
    <ytd-guide-entry-renderer id="nav"><a href="/shorts">Shorts</a></ytd-guide-entry-renderer>
    <ytd-mini-guide-entry-renderer id="mini"><a title="Shorts">Shorts</a></ytd-mini-guide-entry-renderer>
    <yt-tab-shape role="tab" tab-title="Shorts" id="tab">Shorts</yt-tab-shape>
    <yt-tab-shape role="tab" tab-title="Videos" id="videos">Videos</yt-tab-shape>
    <ytd-feed-filter-chip-bar-renderer><button role="tab" id="chip">Shorts</button>
      <button role="tab" id="other">Videos</button></ytd-feed-filter-chip-bar-renderer>
    <ytd-compact-video-renderer id="suggestion"><a href="https://www.youtube.com/shorts/first">Short</a></ytd-compact-video-renderer>
    <ytd-rich-item-renderer id="card"><a href="/shorts/first">Short</a></ytd-rich-item-renderer>
    <ytd-rich-item-renderer id="lesson"><a href="/watch?v=lecture">Course</a></ytd-rich-item-renderer>
    <ytd-comment-thread-renderer><a id="comment" href="/shorts/first">Shared in a comment</a></ytd-comment-thread-renderer>
    <ytd-search><grid-shelf-view-model><h2 id=shortLogo>Shorts</h2><ytm-shorts-lockup-view-model><a href=/shorts/demo>Demo</a></ytm-shorts-lockup-view-model></grid-shelf-view-model><grid-shelf-view-model><a id=ordinaryShelf href=/watch?v=lesson>Lesson</a></grid-shelf-view-model><ytd-reel-shelf-renderer id="shelf"><a href="/shorts/first">Short</a></ytd-reel-shelf-renderer>
      <ytd-video-renderer id="result"><a href="/shorts/second">Search Short</a></ytd-video-renderer>
    </ytd-search>
    <div id="movie_player"><video controls></video></div>
    <button id="navigation-button-down">Next Short</button>
    <button id="navigation-button-up">Previous Short</button>
    <script>
      window.swipes = 0
      document.addEventListener('touchmove', () => window.swipes++, {passive:true})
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
      await install(origin, false)
      const visit = (route) => driver.get(origin + route)
      const js = (script) => driver.executeScript('return ' + script)
      const visible = (id) => js(`!!document.getElementById('${id}')?.getClientRects().length`)
      const change = (route) =>
        driver.executeScript(
          `
        history.pushState({}, '', arguments[0])
        document.dispatchEvent(new Event('yt-navigate-finish'))
      `,
          route
        )
      const title = () => js('document.querySelector("#unscroll-gate[open] h2")?.textContent')
      const video = 'document.querySelector("video")'
      for (const route of [
        '/',
        '/feed/subscriptions',
        '/@course',
        '/watch?v=lecture',
        '/results?search_query=x'
      ]) {
        await visit(route)
        for (const id of [
          'card',
          'nav',
          'mini',
          'tab',
          'chip',
          'suggestion',
          'shortLogo',
          'shelf',
          'result',
          'unscroll-reveal'
        ])
          assert.equal(await visible(id), false, route + ' ' + id)
        assert.ok(await visible('ordinaryShelf'))
        assert.ok((await visible('other')) && (await visible('videos')))
        assert.ok((await visible('lesson')) && (await visible('comment')))
      }
      console.log('PASS M2 Strict mode hides Shorts shelves, cards, search results and navigation')
      await swipe(driver)
      assert.ok(await js('window.swipes > 0'), 'positive touch control')
      await visit('/lab')
      await lab({ settings: { intentional: 60, autoplay: true } })
      await visit('/results?search_query=one')
      await driver.wait(() => visible('result'), 5000, 'Automatic search results')
      assert.equal(await visible('unscroll-reveal'), false)
      await driver.executeScript(`
        document.querySelector('ytd-search').insertAdjacentHTML('beforeend',
          '<ytd-video-renderer id=mobile><a href="https://m.youtube.com/shorts/hello">Short</a></ytd-video-renderer>'+
          '<ytd-video-renderer id=bare><a href="https://youtube.com/shorts/hi">Short</a></ytd-video-renderer>'+
          '<grid-shelf-view-model><ytm-shorts-lockup-view-model>Short</ytm-shorts-lockup-view-model><a id=mixed href="https://m.youtube.com/watch?v=lesson">Lecture</a></grid-shelf-view-model>')
      `)
      assert.ok((await visible('mobile')) && (await visible('bare')))
      assert.ok(await visible('mixed'))
      for (const pass of [1, 2]) {
        await driver.executeScript(`
          const bar=document.createElement('yt-chip-cloud-renderer')
          bar.innerHTML='<button role=tab id=newShorts>Shorts</button><button role=tab id=newVideos>Videos</button>'
          const old=document.querySelector('yt-chip-cloud-renderer')
          if(old)old.replaceWith(bar);else document.querySelector('ytd-search').append(bar)
        `)
        await driver.wait(async () => !(await visible('newShorts')), 3000, 'New filter bar ' + pass)
        assert.ok(await visible('newVideos'))
      }
      assert.ok(await visible('result'))
      assert.ok(await visible('shortLogo'))
      assert.ok((await visible('mobile')) && (await visible('bare')))
      assert.ok((await visible('shelf')) && (await visible('result')))
      assert.equal(await visible('nav'), false)
      assert.equal(await visible('card'), false)
      await change('/results?search_query=two')
      assert.ok(await visible('result'))
      await driver.executeScript(
        "document.querySelector('ytd-search').insertAdjacentHTML('beforeend','<ytd-video-renderer id=late><a href=/shorts/later>Later</a></ytd-video-renderer>')"
      )
      assert.ok(await visible('late'))
      await driver.executeScript("document.getElementById('other').textContent='Shorts'")
      await driver.wait(async () => !(await visible('other')), 3000, 'Reused filter still visible')
      await driver.executeScript("document.getElementById('other').textContent='Videos'")
      await driver.wait(() => visible('other'), 3000, 'Reused non-Shorts filter hidden')
      await change('/')
      await driver.wait(() => visible('card'), 5000, 'Automatic Home cards')
      assert.equal(await visible('nav'), false)
      await change('/feed/subscriptions')
      for (const id of ['card', 'mobile', 'bare', 'result', 'shortLogo'])
        assert.equal(await visible(id), false, id)
      assert.ok(await visible('mixed'))
      await change('/')
      await driver.wait(() => visible('card'), 5000, 'Back to Home')
      console.log('PASS Intentional Mode shows Shorts on Home and search only')
      await change('/shorts/first')
      await driver.wait(async () => (await title()) === 'Play this Short?', 10000)
      assert.ok(await js(video + '.paused'))
      await driver.findElement(By.xpath('//button[text()="Play"]')).click()
      await driver.wait(() => js('!' + video + '.paused'), 5000)
      assert.equal(await visible('navigation-button-down'), false)
      await driver.executeScript(video + '.loop=true')
      await driver.wait(() => js('!' + video + '.loop'), 3000, 'Site re-enabled looping')
      await swipe(driver)
      assert.equal(await js('window.swipes'), 0, 'Swipe reached the feed')
      console.log('PASS WebDriver touch blocked on Short and allowed on regular page')
      await change('/shorts/second')
      await driver.wait(async () => (await title()) === 'End of Short', 5000, 'Feed advanced')
      assert.ok(await js(video + '.paused'))
      const replay = async () => {
        await driver.findElement(By.xpath('//button[text()="Replay"]')).click()
        await driver
          .wait(
            () => js('location.pathname === "/shorts/first" && !document.querySelector("video").paused'),
            15000,
            'Replay failed to start original clip'
          )
          .catch(async (error) => {
            console.error(
              'Replay state',
              await js(`({route:location.pathname,gate:document.querySelector('#unscroll-gate[open] h2')?.textContent,
            ready:document.querySelector('video')?.readyState,navigation:performance.getEntriesByType('navigation')[0]?.type,
            timing:document.body.dataset.replayTiming})`)
            )
            throw error
          })
      }
      await replay()
      await change('/watch?v=lecture')
      await driver.executeScript(video + '.play()')
      await driver.wait(() => js('!' + video + '.paused && !document.querySelector("#unscroll-gate")'), 5000)
      assert.equal(await js('window.dispatchEvent(new WheelEvent("wheel",{cancelable:true}))'), true)
      await visit('/shorts/first')
      await driver.wait(async () => (await title()) === 'Watch this one Short?', 10000)
      await driver.executeScript(
        "Array.from(document.querySelectorAll('#unscroll-gate button')).find(b=>b.textContent==='Watch').click()"
      )
      assert.equal(
        await js('document.querySelector("video").paused'),
        true,
        'Synthetic consent must not start playback'
      )
      await driver.findElement(By.xpath('//button[text()="Watch"]')).click()
      await driver.wait(() => js('!' + video + '.paused'), 5000)
      await change('/shorts/second')
      await driver.wait(async () => (await title()) === 'End of Short', 5000)
      await driver.executeScript(video + ".dispatchEvent(new Event('durationchange'))")
      assert.deepEqual(
        await js('Array.from(document.querySelectorAll("#unscroll-gate button"), b=>b.textContent)'),
        ['Replay', 'Return to Strict Mode']
      )
      slowReplay = true
      await replay()
      assert.equal(slowReplay, false)
      console.log('PASS M2 new Shorts blocked on in-page navigation, regular playback and scrolling restored')
    })
  } finally {
    server.close()
  }
}
main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
