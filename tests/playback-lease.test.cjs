const test = require('node:test')
const assert = require('node:assert/strict')
const {runInNewContext} = require('node:vm')
const {readFileSync} = require('node:fs')
function setup() {
  const storage = seed => {
    const data = {...seed}
    return {data,get:async key=>key === null ? structuredClone(data) :
      key in data ? {[key]:structuredClone(data[key])} : {},
      set:async values=>Object.assign(data,structuredClone(values)),
      remove:async key=>{delete data[key]}}
  }
  const local = storage({}), session = storage({active:true})
  const tabs = new Map([[1,{id:1,active:true,windowId:1}], [2,{id:2,active:true,windowId:2,incognito:true}]])
  let focused = 1, finalTotal = 0, failPause = false, time = Date.now()
  const alarms = new Map()
  const alarmEvents = []
  class Clock extends Date {static now(){return time}}
  const event = () => ({addListener(){}})
  const browser = {
    storage:{local,session},
    tabs:{onCreated:event(),onUpdated:event(),onRemoved:event(),onActivated:event(),
      query:async()=>[...tabs.values()],
      get:async id=>{if(!tabs.has(id)) throw Error('closed');return tabs.get(id)},
      sendMessage:async(id,message)=>{
        if(failPause) throw Error('no response')
        return message.type==='pauseLease'?{token:message.token,total:finalTotal}:undefined
      }},
    windows:{onFocusChanged:event(),get:async id=>({focused:id===focused}),getLastFocused:async()=>({id:focused,focused:true})},
    alarms:{onAlarm:{addListener:fn=>alarmEvents.push(fn)},create:(name,options)=>alarms.set(name,{...options,scheduledTime:options.when}),clear:async name=>alarms.delete(name),get:async name=>alarms.get(name)},
    runtime:{onMessage:event(),getManifest:()=>({host_permissions:['https://www.youtube.com/*']})},
    extension:{isAllowedIncognitoAccess:async()=>true},
    action:{setBadgeText:async()=>{},setTitle:async()=>{}}
  }
  const source=['policy','allowances','modes','playback','warnings','warning-session','background']
    .map(name=>readFileSync('dist/'+name+'.js','utf8')).join('\n')
  const api=runInNewContext(source+'\n;({claimPlayback,acceptReceipt,enforceForeground,balances,serial,continueViewing,projection})',
    {browser,console,URL,setTimeout,Date:Clock})
  const claim=(tab,token,bucket='direct',total=0,resume=false)=>
    api.serial(()=>api.claimPlayback(tab,{token,bucket,total,resume,duration:1}))
  const receipt=(tab,token,total,release=false)=>
    api.serial(()=>api.acceptReceipt(tab,{token,total},release))
  return {claim,receipt,local:local.data,session:session.data,
    focus:id=>{focused=id},pauseTotal:t=>{finalTotal=t},blockPause:()=>{failPause=true},
    enforce:()=>api.serial(api.enforceForeground),
    advance:ms=>{time+=ms}, continue:(id,token)=>api.serial(()=>api.continueViewing(id,token)),
    fire:async name=>{for(const fn of alarmEvents) fn({name});await api.serial(async()=>{})},
    project:api.projection}
}
test('F07 only focused tab can claim; pause receipt settles before another claim',async()=>{
  const a=setup()
  assert.equal((await a.claim(1,'first')).ok,true)
  assert.equal((await a.claim(2,'second')).ok,false)
  assert.equal((await a.receipt(1,'first',2)).remaining,298)
  a.focus(2);a.pauseTotal(4)
  assert.equal((await a.claim(2,'second')).remaining,296)
  assert.equal((await a.receipt(1,'first',4)).ok,false)
  assert.equal((await a.receipt(2,'second',3)).remaining,293)
  assert.equal(a.local.intentional,60)
  assert.equal(a.session.playbackLease.tab,2)
  assert.doesNotMatch(JSON.stringify(a.session),/videoId|title|https:/)
})
test('F07 duplicate or reordered cumulative receipts do not charge twice',async()=>{
  const a=setup()
  await a.claim(1,'one','intentional')
  await a.receipt(1,'one',3)
  await a.receipt(1,'one',3)
  await a.receipt(1,'one',2)
  assert.equal(a.local.intentional,57)
  assert.equal(a.local.views,1)
  await a.receipt(1,'one',5,true)
  assert.equal(a.local.intentional,55)
  assert.equal(a.session.playbackLease,undefined)
})
test('F07 another tab cannot claim while the existing player cannot acknowledge pause',async()=>{
  const a=setup()
  await a.claim(1,'first')
  a.focus(2);a.blockPause()
  const result=await a.claim(2,'second')
  assert.equal(result.ok,false)
  assert.equal(result.reason,'busy')
  assert.equal(a.session.playbackLease.tab,1)
})
test('F09 original play can resume remaining grace but replay cannot',async()=>{
  const a=setup()
  await a.claim(1,'one','intentional')
  await a.receipt(1,'one',72)
  assert.equal(a.local.intentional,0)
  assert.equal(a.local.intentionalOverrun,12)
  const r=await a.claim(1,'one','intentional',72,true)
  assert.equal(r.ok,true)
  assert.equal(r.remaining,-12)
  await a.receipt(1,'one',90,true)
  assert.equal((await a.claim(1,'two','intentional')).reason,'stop')
  assert.equal(a.local.direct,300)
})
test('F07 focus loss settles playback without resetting its grace or count',async()=>{
  const a=setup()
  await a.claim(1,'one','intentional')
  a.focus(2);a.pauseTotal(3);await a.enforce()
  assert.equal(a.local.intentional,57)
  assert.equal(a.local.views,1)
  a.focus(1);assert.equal((await a.claim(1,'one','intentional',3,true)).remaining,57)
  await a.receipt(1,'one',5)
  assert.equal(a.local.views,1)
})

test('F11 warning interval counts Intentional replays; direct receipt is exempt', async()=>{
  const a=setup()
  await a.claim(1,'intent','intentional')
  a.local.nextWarning=2
  await a.receipt(1,'intent',3,true)
  await a.claim(1,'direct','direct')
  await a.receipt(1,'direct',3,true)
  assert.equal(a.local.views,1)
  await a.claim(1,'replay','intentional')
  await a.receipt(1,'replay',3)
  assert.equal(a.local.views,2)
  assert.ok(a.local.nextWarning>=4 && a.local.nextWarning<=7)
  assert.equal(a.session.viewingWarning.count,2)
  assert.equal(await a.continue(1,'replay'),false)
  a.advance(4999)
  assert.equal(await a.continue(1,'replay'),false)
  a.advance(1)
  assert.equal(await a.continue(1,'replay'),true)
  assert.equal(a.session.viewingWarning,undefined)
  await a.receipt(1,'replay',5)
  assert.equal(a.local.views,2)
})
test('F12 ignored warning restores Strict on background alarm while retaining usage',async()=>{
  const a=setup()
  await a.claim(1,'one','intentional')
  a.local.views=1; a.local.nextWarning=2
  await a.receipt(1,'one',3)
  assert.equal(a.session.active,true)
  a.advance(30000)
  await a.fire('viewing-warning-timeout')
  assert.equal(a.session.active,false)
  assert.equal(a.local.intentional,57)
  assert.equal(a.local.views,2)
})
test('F13 projection computes annual cost from unrounded seconds',()=>{
  const a=setup()
  let draws=[0.999999,46/99]
  const p=a.project(3,()=>draws.shift())
  assert.equal(p.hypothetical,347)
  assert.equal(p.daily,'2 hours 53 minutes')
  assert.equal(p.yearly,'43 days 23 hours 27 minutes')
})
