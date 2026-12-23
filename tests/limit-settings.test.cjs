const test = require('node:test')
const assert = require('node:assert/strict')
const {runInNewContext} = require('node:vm')
const {readFileSync} = require('node:fs')
const {changeLimit,cancelLimit,applyDueLimits,usedTime,limitFor,nextAccountingDue} = runInNewContext(
  readFileSync('dist/allowances.js','utf8')+'\n;({changeLimit,cancelLimit,applyDueLimits,usedTime,limitFor,nextAccountingDue})')
const start = () => ({due:0,intentional:20,direct:120,views:9,nextWarning:11,intentionalOverrun:0,directOverrun:0})
const day = 24*3600000
test('F03 increase matures after 24 hours, not at next reset', () => {
  const state = changeLimit(start(),'intentional',5,1000)
  assert.equal(state.intentional,20)
  assert.equal(limitFor(state,'intentional'),60)
  assert.equal(applyDueLimits(state,day),state)
  const after = applyDueLimits(state,day+1000)
  assert.equal(after.intentional,260)
  assert.equal(usedTime(after,'intentional'),40)
  assert.equal(after.direct,120)
  assert.equal(after.pendingLimits.intentional,undefined)
})
test('F03 cancellation and lowered limit preserve actual usage and other bucket', () => {
  const state = changeLimit(start(),'direct',1,1000)
  assert.equal(state.direct,0)
  assert.equal(usedTime(state,'direct'),180)
  assert.equal(state.directOverrun,120)
  assert.equal(state.intentional,20)
  const pending = changeLimit(state,'direct',5,1000)
  assert.equal(applyDueLimits(cancelLimit(pending,'direct'),day+1000).direct,0)
  assert.equal(applyDueLimits(pending,day+1000).direct,120)
  assert.equal(pending.views,9)
})
test('F03 repeat request retains deadline and unsupported limit is refused', () => {
  const state = changeLimit(start(),'intentional',10,1000)
  assert.equal(changeLimit(state,'intentional',10,3000).pendingLimits.intentional.at,1000+day)
  assert.throws(()=>changeLimit(state,'direct',10,1000),/Invalid daily limit/)
})

test('F03 next accounting alarm chooses reset or pending maturity without polling',()=>{
  const morning=+new Date(2026,11,23,4)
  const state={...start(),due:morning}
  const tomorrow=new Date(morning);tomorrow.setDate(tomorrow.getDate()+1)
  assert.equal(nextAccountingDue(state),+tomorrow)
  const pending={...state,pendingLimits:{intentional:{limit:120,at:morning+8*3600000}}}
  assert.equal(nextAccountingDue(pending),morning+8*3600000)
})
