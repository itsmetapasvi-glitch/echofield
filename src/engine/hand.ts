type Point = { x: number; y: number }
type Results = { multiHandLandmarks?: Point[][] }
type Tracker = {
  setOptions(options: object): void
  onResults(fn: (results: Results) => void): void
  send(input: { image: HTMLVideoElement }): Promise<void>
  close(): Promise<void>
}
declare global {
  interface Window { Hands?: new (config: { locateFile: (file: string) => string }) => Tracker }
}

export type TrackerLabel = 'Searching' | 'Holding' | 'Locked' | 'Model offline'

const CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4.1675469240/'
const BONES = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12], [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [0, 17], [17, 18], [18, 19], [19, 20]]
const clamp01 = (n: number) => Math.max(0, Math.min(1, n))
const towards = (from: number, to: number, k: number) => from + (to - from) * k

let loading: Promise<void> | null = null
/** The tracking model is only fetched once someone chooses Hand. */
function loadModel() {
  if (window.Hands) return Promise.resolve()
  loading ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = `${CDN}hands.js`
    script.crossOrigin = 'anonymous'
    script.onload = () => resolve()
    script.onerror = () => {
      loading = null
      script.remove()
      reject(new Error('Hand tracking model did not load'))
    }
    document.head.append(script)
  })
  return loading
}

export class HandTracker {
  target = { x: 0.5, y: 0.5 }
  motion = { x: 0, y: 0, speed: 0 }
  confidence = 0
  locked = false
  lost = 0
  smoothing = 0.08
  threshold = 18
  private last = { x: 0.5, y: 0.5 }
  private ticket = 0
  private stream: MediaStream | null = null
  private tracker: Tracker | null = null
  private raf = 0

  constructor(private onLabel: (label: TrackerLabel) => void) {}

  async start(video: HTMLVideoElement, overlay: HTMLCanvasElement) {
    if (this.stream) return true
    const ticket = ++this.ticket
    let stream: MediaStream | null = null
    try {
      await loadModel()
      if (ticket !== this.ticket) return true
      stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' }, audio: false })
      if (ticket !== this.ticket) {
        stream.getTracks().forEach(track => track.stop())
        return true
      }
      this.stream = stream
      video.srcObject = stream
      const tracker = new window.Hands!({ locateFile: file => CDN + file })
      this.tracker = tracker
      tracker.setOptions({ maxNumHands: 1, modelComplexity: 0, minDetectionConfidence: 0.72, minTrackingConfidence: 0.68 })
      tracker.onResults(results => ticket === this.ticket && this.receive(results, video, overlay))
      await video.play()
      const tick = async () => {
        if (ticket !== this.ticket) return
        if (video.readyState >= 2) await tracker.send({ image: video }).catch(error => console.warn('Hand frame failed', error))
        if (ticket === this.ticket) this.raf = requestAnimationFrame(tick)
      }
      void tick()
      return true
    } catch (error) {
      if (ticket !== this.ticket) return true
      console.warn('Hand tracking unavailable', error)
      this.stop(video, overlay)
      this.onLabel('Model offline')
      return false
    }
  }

  stop(video?: HTMLVideoElement | null, overlay?: HTMLCanvasElement | null) {
    this.ticket++
    cancelAnimationFrame(this.raf)
    this.stream?.getTracks().forEach(track => track.stop())
    void this.tracker?.close()
    if (video) video.srcObject = null
    overlay?.getContext('2d')?.clearRect(0, 0, overlay.width, overlay.height)
    this.stream = this.tracker = null
    this.confidence = this.lost = 0
    this.locked = false
    this.motion = { x: 0, y: 0, speed: 0 }
    this.last = { x: 0.5, y: 0.5 }
    this.onLabel('Searching')
  }

  settle(frames: number) {
    if (this.locked) return
    this.motion.x *= Math.pow(0.88, frames)
    this.motion.y *= Math.pow(0.88, frames)
    this.motion.speed *= Math.pow(0.86, frames)
  }

  private receive(results: Results, video: HTMLVideoElement, overlay: HTMLCanvasElement) {
    const hand = results.multiHandLandmarks?.[0]
    this.draw(hand, video, overlay)
    if (!hand) {
      this.lost++
      this.confidence = towards(this.confidence, 0, 0.12)
      if (this.locked && this.lost < 18) this.onLabel('Holding')
      else {
        this.locked = false
        this.onLabel('Searching')
      }
      return
    }
    const palm = { x: (hand[0].x + hand[5].x + hand[9].x) / 3, y: (hand[0].y + hand[5].y + hand[9].y) / 3 }
    const x = 1 - clamp01(hand[8].x * 0.72 + palm.x * 0.28)
    const y = clamp01(hand[8].y * 0.72 + palm.y * 0.28)
    const response = 0.18 + (0.5 - this.smoothing) * 0.42
    const still = this.threshold / 10000
    const dx = Math.abs(x - this.last.x) > still ? x - this.last.x : 0
    const dy = Math.abs(y - this.last.y) > still ? y - this.last.y : 0
    this.motion.x = towards(this.motion.x, dx, 0.42)
    this.motion.y = towards(this.motion.y, dy, 0.42)
    this.motion.speed = towards(this.motion.speed, Math.hypot(dx, dy), 0.36)
    this.last = { x, y }
    this.target = { x: towards(this.target.x, x, response), y: towards(this.target.y, y, response) }
    this.confidence = towards(this.confidence, 1, 0.2)
    this.lost = 0
    this.locked = true
    this.onLabel('Locked')
  }

  private draw(hand: Point[] | undefined, video: HTMLVideoElement, overlay: HTMLCanvasElement) {
    const { videoWidth: w, videoHeight: h } = video
    const ctx = overlay.getContext('2d')
    if (!ctx || !w) return
    if (overlay.width !== w || overlay.height !== h) Object.assign(overlay, { width: w, height: h })
    ctx.clearRect(0, 0, w, h)
    if (!hand) return
    // The video is mirrored in CSS, so its overlay is mirrored here.
    ctx.save()
    ctx.translate(w, 0)
    ctx.scale(-1, 1)
    ctx.strokeStyle = 'rgba(120, 232, 255, 0.95)'
    ctx.lineWidth = Math.max(2, w / 180)
    ctx.beginPath()
    for (const [a, b] of BONES) {
      ctx.moveTo(hand[a].x * w, hand[a].y * h)
      ctx.lineTo(hand[b].x * w, hand[b].y * h)
    }
    ctx.stroke()
    hand.forEach((point, i) => {
      ctx.beginPath()
      ctx.fillStyle = i === 8 ? '#ff9500' : '#c9f6ff'
      ctx.arc(point.x * w, point.y * h, i === 8 ? w / 38 : w / 70, 0, Math.PI * 2)
      ctx.fill()
    })
    ctx.restore()
  }
}
