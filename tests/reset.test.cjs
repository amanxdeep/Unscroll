const test = require('node:test')
const assert = require('node:assert/strict')
const { runInNewContext } = require('node:vm')
const { readFileSync } = require('node:fs')
const reset = runInNewContext(readFileSync('dist/modes.js','utf8').split('async function balances')[0] + '\nresetDue')
const hour = 3600000
const morning = +new Date(2026, 0, 12, 4)

test('late opening records scheduled reset, keeping tomorrow at 4 AM', () => {
  const due = reset(morning + 19*hour, morning - 24*hour)
  assert.equal(due, morning)
  assert.equal(reset(morning + 24*hour,due), morning + 24*hour)
})

test('eastward travel delays the reset until 20 elapsed hours', () => {
  const previous = morning - 18*hour
  assert.equal(reset(morning,previous),previous)
  assert.equal(reset(morning + 2*hour,previous),morning + 2*hour)
})
