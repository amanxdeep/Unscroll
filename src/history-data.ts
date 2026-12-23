// Only normal-window Shorts are eligible for history. Keep the original day
// boundary; split watch time by allowance while deduplicating across sources.
type HistoryDay = {intentional:number,direct:number,unique:string[]}
type ActivityDays = Record<string,HistoryDay>
function recordHistory(history:ActivityDays | undefined, due:number, bucket:Allowance,
  seconds:number, id:string | undefined, qualifies:boolean): ActivityDays {
  const key = String(due)
  const previous = history?.[key] ?? {intentional:0,direct:0,unique:[]}
  const unique = qualifies && id && !previous.unique.includes(id) ? [...previous.unique,id] : previous.unique
  return {...history,[key]:{...previous,[bucket]:previous[bucket]+seconds,unique}}
}
type Summary = {intentional:number,direct:number,unique:number}
function historySummary(history:ActivityDays | undefined, due:number) {
  const rows = Object.entries(history ?? {}).map(([key,value])=>({due:Number(key),
    intentional:value.intentional,direct:value.direct,unique:value.unique.length})).sort((a,b)=>b.due-a.due)
  const boundary = new Date(due)
  const week = new Date(boundary)
  week.setHours(0,0,0,0)
  week.setDate(week.getDate()-(week.getDay()+6)%7)
  const month = new Date(boundary)
  month.setDate(1)
  month.setHours(0,0,0,0)
  const sum = (start:number): Summary => rows.filter(row=>row.due>=start && row.due<=due)
    .reduce((r,row)=>({intentional:r.intentional+row.intentional,direct:r.direct+row.direct,
      unique:r.unique+row.unique}),{intentional:0,direct:0,unique:0})
  return {rows,day:sum(due),week:sum(+week),month:sum(+month)}
}
