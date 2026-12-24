// F11-F13: the projection is deliberately hypothetical, independent of profiling.
function drawInt(low: number, high: number, random = Math.random) {
  return low + Math.floor(random() * (high - low + 1))
}
function durationWords(seconds: number) {
  const minutes = Math.floor(seconds / 60)
  const days = Math.floor(minutes / 1440)
  const hours = Math.floor((minutes % 1440) / 60)
  const mins = minutes % 60
  return [days && days + ' days', hours && hours + ' hours', mins + ' minutes'].filter(Boolean).join(' ')
}
function projection(views: number, random = Math.random) {
  const hypothetical = views * drawInt(80, 100, random) + drawInt(1, 99, random)
  const seconds = hypothetical * 30
  return { hypothetical, daily: durationWords(seconds), yearly: durationWords(seconds * 365) }
}
