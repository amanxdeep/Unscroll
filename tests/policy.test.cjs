const { test } = require('node:test')
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const { runInNewContext } = require('node:vm')
const { identify, gate, internal } = runInNewContext(
  readFileSync('dist/policy.js', 'utf8') + '\n;({identify,gate,internal})', { URL }
)
const root = 'https://www.youtube.com'
test('only matching explicit Shorts evidence classifies a regular-player video', () => {
  const short = root + '/shorts/abc?feature=share'
  assert.equal(identify(short, []), 'abc')
  for (const url of [root+'/watch?v=abc', 'https://youtu.be/abc?t=1']) {
    assert.equal(identify(url, []), null)
    assert.equal(identify(url, [root+'/shorts/other']), null)
    assert.equal(identify(url, [short]), 'abc')
  }
  assert.equal(identify(root+'/playlist?list=abc', [short]), null)
  assert.equal(identify('https://youtube.com.example.org/shorts/abc', []), null)
})
test('source and destination are independent', () => {
  const same = root + '/shorts/abc'
  assert.equal(internal(same, false, false, 'abc'), false)
  assert.equal(internal(same, true, false, 'abc'), true)
  assert.equal(internal(same, false, true, 'abc'), true)
  assert.equal(internal(same, false, false, 'other'), true)
  assert.equal(internal('', false, false), false)
  assert.equal(internal('https://example.org', false, false), false)
  assert.equal(internal(root+'/watch?v=a', false, false), true)
  assert.equal(internal('', true, false), true)
  assert.equal(internal('', false, true), true)
})
test('check balance first, allow at most 30 seconds of predicted overrun', () => {
  for (const seconds of [60,300]) {
    assert.equal(gate(seconds, seconds+30), 'allow')
    assert.equal(gate(seconds, seconds+30.01), 'too-long')
    assert.equal(gate(seconds, NaN), 'allow')
  }
  assert.equal(gate(0, NaN), 'stop')
  assert.equal(gate(0, 91), 'stop')
})

test('watch self-referrals preserve the original entry route', () => {
  const self = root + '/watch?v=abc&feature=share'
  assert.equal(internal(self, false, false, 'abc'), false)
  assert.equal(internal(self, false, false, 'other'), true)
  assert.equal(internal(self, true, false, 'abc'), true)
  assert.equal(internal(root+'/results?v=abc', false, false, 'abc'), true)
})
