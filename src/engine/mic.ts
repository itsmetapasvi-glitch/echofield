/** The room as energy. Every start gets a ticket, so a stream granted after the user has moved on is closed at once. */
export class Mic {
  level = 0
  tone = 0
  peak = 0
  private ticket = 0
  private stream: MediaStream | null = null
  private ctx: AudioContext | null = null
  private analyser: AnalyserNode | null = null
  private bins = new Uint8Array(128)
  readonly samples = new Uint8Array(256)

  get live() {
    return this.analyser !== null
  }

  async start() {
    if (this.stream) return true
    const ticket = ++this.ticket
    if (!navigator.mediaDevices?.getUserMedia) return false
    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch {
      return ticket !== this.ticket
    }
    if (ticket !== this.ticket) {
      stream.getTracks().forEach(track => track.stop())
      return true
    }
    this.stream = stream
    this.ctx = new AudioContext()
    this.analyser = new AnalyserNode(this.ctx, { fftSize: 256, smoothingTimeConstant: 0.72 })
    this.ctx.createMediaStreamSource(stream).connect(this.analyser)
    return true
  }

  stop() {
    this.ticket++
    this.stream?.getTracks().forEach(track => track.stop())
    void this.ctx?.close()
    this.stream = this.ctx = this.analyser = null
    this.level = this.tone = this.peak = 0
  }

  read(frames: number) {
    if (!this.analyser) return
    this.analyser.getByteFrequencyData(this.bins)
    this.analyser.getByteTimeDomainData(this.samples)
    let squares = 0
    for (const sample of this.samples) squares += ((sample - 128) / 128) ** 2
    let sum = 0
    let weighted = 0
    this.bins.forEach((value, i) => {
      sum += value
      weighted += value * i
    })
    const rms = Math.sqrt(squares / this.samples.length)
    const loud = Math.min(1, rms * 5.2 + (sum / (this.bins.length * 255)) * 0.35)
    const pitch = weighted / Math.max(1, sum * (this.bins.length - 1))
    this.level += (loud - this.level) * (1 - Math.pow(0.76, frames))
    this.tone += (pitch - this.tone) * (1 - Math.pow(0.86, frames))
    this.peak = Math.max(this.level, this.peak * Math.pow(0.92, frames))
  }
}
