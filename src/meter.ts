// Time in seconds advances only between playing and pause/waiting/seek/exit.
class PlaybackMeter {
  private since?: number
  private played = 0

  constructor(public remaining: number) {}

  start(now: number) {
    this.since ??= now
  }

  stop(now: number) {
    const seconds = this.since === undefined ? 0 : Math.max(0, (now - this.since) / 1000)
    this.since = undefined
    this.remaining -= seconds
    const qualifies = this.played < 3 && this.played + seconds >= 3
    this.played += seconds
    return { seconds, qualifies }
  }

  get total() { return this.played }

  replay() {
    this.played = 0
  }

  nextDelay() {
    const next = this.remaining > 10 ? this.remaining - 10
      : this.remaining > 0 ? this.remaining : Math.max(0, this.remaining + 30)
    return this.played < 3 ? Math.min(3 - this.played, next) : next
  }
}
