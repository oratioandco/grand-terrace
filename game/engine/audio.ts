let ctx: AudioContext, master: GainNode, noise: AudioBuffer
export function init() {
  if (ctx) {
    ctx.resume()
    return
  }
  ctx = new AudioContext()
  master = ctx.createGain()
  master.connect(ctx.destination)
  noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate)
  let data = noise.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  hush(550, 0.021)
}
export function mute(value: boolean) {
  init()
  master.gain.value = value ? 0 : 1
}
function hush(freq: number, vol: number, duration?: number) {
  const s = ctx.createBufferSource(),
    f = ctx.createBiquadFilter(),
    g = ctx.createGain()
  s.buffer = noise
  s.loop = !duration
  f.type = 'bandpass'
  f.frequency.value = freq
  g.gain.value = vol
  s.connect(f).connect(g).connect(master)
  s.start()
  if (duration) {
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration)
    s.stop(ctx.currentTime + duration)
  }
}
function note(freq: number, end = freq, len = 0.17, vol = 0.14, delay = 0) {
  const o = ctx.createOscillator(),
    g = ctx.createGain(),
    t = ctx.currentTime + delay
  o.frequency.setValueAtTime(freq, t)
  o.frequency.exponentialRampToValueAtTime(end, t + len)
  g.gain.setValueAtTime(vol, t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + len)
  o.connect(g).connect(master)
  o.start(t)
  o.stop(t + len)
}
export function play(name: string, v = 0) {
  if (!ctx) return
  switch (name) {
    case 'pack':
      hush(3400, 0.14, 0.42)
      note(465, 720, 0.16, 0.07)
      break
    case 'melt':
      hush(2400, 0.085, 0.38)
      note(860, 410, 0.3, 0.085)
      break
    case 'snow':
      hush(1750, 0.31, 0.16)
      note(245, 84, 0.17, 0.19)
      break
    case 'thump':
      hush(460, 0.12, 0.1)
      note(175, 76, 0.23, 0.22)
      break
    case 'gust':
      hush(1900, 0.17, 0.48)
      note(335, 690, 0.19, 0.09)
      break
    case 'splash':
      hush(1090, 0.18, 0.33)
      note(260, 450, 0.14, 0.12)
      break
    case 'brass':
      note(990, 860, 0.28, 0.16)
      note(510, 505, 0.4, 0.12)
      break
    case 'launch':
      hush(1100, 0.29, 0.07)
      note(470, 135, 0.13, 0.14 + 0.21 * v)
      break
    case 'hop':
      note(220, 480, 0.09)
      break
    case 'water':
      hush(1450, 0.26, 0.4)
      note(340, 92, 0.23)
      break
    case 'portal':
      note(660, 660, 0.55)
      note(990, 990, 0.5, 0.13, 0.1)
      break
    case 'bounce':
      note(120, 500, 0.3, 0.28)
      break
    case 'cup':
      hush(850, 0.25, 0.16)
      ;[523, 659, 784, 988].forEach((f, i) =>
        note(f, f, 0.98, 0.12, i * 0.06 + 0.1),
      )
      break
    case 'flat':
      hush(2600, 0.3, 0.55)
      note(430, 110, 0.5, 0.12)
      break
    case 'helium':
      hush(3200, 0.12, 0.35)
      note(440, 1180, 0.42, 0.13)
      break
    case 'step':
      note(300, 190, 0.07, Math.min(0.16, 0.05 + v * 0.01))
      break
    case 'anchor':
      note(215, 60, 0.29, 0.31)
      break
    case 'float':
      note(420, 930, 0.38)
      break
    case 'pop':
      note(580, 90, 0.16, 0.28)
      hush(600, 0.25, 0.2)
      break
    default:
      note(550 + v * 24, 500 + v * 24, 0.16, Math.min(0.2, 0.05 + v * 0.013))
  }
}
