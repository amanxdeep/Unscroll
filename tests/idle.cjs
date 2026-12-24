const assert = require('node:assert/strict')
const http = require('node:http')
const { once } = require('node:events')
const profile = require('./profile.cjs')
async function main() {
  const server = http.createServer((_, res) => res.end('<!doctype html><title>Idle</title><body>Idle'))
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  try {
    await profile(0, async ({ driver, page, install, lab }) => {
      await install('http://127.0.0.1:' + server.address().port, true)
      const before = await lab({ settings: { direct: 89, intentional: 36 } })
      assert.equal(before.session.active, true)
      const start = Date.now()
      await driver.switchTo().newWindow('tab')
      console.log(
        'Background since',
        new Date(start),
        'PID',
        (await driver.getCapabilities()).get('moz:processID')
      )
      await driver.sleep(305000)
      await driver.switchTo().window(page)
      const after = await lab()
      assert.equal(after.session.active, false)
      assert.deepEqual(after.local, before.local)
      console.log('PASS real five-minute idle restores Strict without changing balances')
    })
  } finally {
    server.close()
  }
}
main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
