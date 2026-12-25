import { profiles, feel, kinds, type BallType } from './engine/balls.ts'
import type { Player } from './modes/round.ts'
import type { Ball } from './engine/toy.ts'
import { hydrate, type Point, type Hole } from './engine/course.ts'
import './style.css'
import definitions from './holes.json'
import { view, stripes } from './engine/view.ts'
import winterDefinition from './winter.json'
const summer = hydrate(definitions),
  winterCourses = hydrate([winterDefinition])
let winter = new URLSearchParams(location.search).get('season') === 'winter'
let holes = winter ? winterCourses : summer
const summerKinds: BallType[] = kinds.filter((k) => k !== 'snow')
const choices = summer.map((h) => h.ballType ?? 'golf')
const $ = (s: string) => document.querySelector<HTMLElement>(s)!
const icons: Record<string, string> = {
  winter:
    '<path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M9 4l3 3 3-3M9 20l3-3 3 3M3.5 10.5l4-1-1-4m-3 8 4 1-1 4m14-8-4-1 1-4m3 8-4 1 1 4"/>',
  summer:
    '<circle cx="12" cy="12" r="5"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1"/>',
  map: '<path d="M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2V5zm6-2v16m6-14v16"/>',
  focus:
    '<circle cx="12" cy="12" r="7"/><path d="M12 2v5m0 10v5M2 12h5m10 0h5"/><circle cx="12" cy="12" r="1"/>',
  jack: '<circle cx="12" cy="12" r="8" fill="#efb43e"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9a2.5 2.5 0 1 1 4 2c-1 .6-1.6 1-1.6 2m0 3v.1"/>',
  left: '<path d="M15 5l-7 7 7 7"/>',
  right: '<path d="M9 5l7 7-7 7"/>',
  arrow: '<path d="M3 12h18m-7-7 7 7-7 7"/>',
  sound: '<path d="M3 9h4l5-4v14l-5-4H3zm13-1q4 4 0 8m3-11q7 7 0 14"/>',
  mute: '<path d="M3 9h4l5-4v14l-5-4H3zm13 1 5 5m0-5-5 5"/>',
  reset: '<path d="M4 10a8 8 0 1 1 1 7M4 4v6h6"/>',
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  flag: '<path d="M5 22V2l15 5-15 5" fill="currentColor"/>',
}
const icon = (k: string) =>
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
  icons[k] +
  '</svg>'
document
  .querySelectorAll<HTMLElement>('[data-i]')
  .forEach((i) => (i.innerHTML = icon(i.dataset.i!)))
$('#rays').innerHTML = Array.from(
  { length: 17 },
  (_, i) =>
    '<path d="M47 10v-8" transform="rotate(' + (i - 8) * 11 + ' 47 36)"/>',
).join('')
$('#sound').innerHTML = icon('sound')
const tile = document.createElement('canvas')
tile.width = tile.height = 220
let ctx = tile.getContext('2d')!,
  noise = ctx.createImageData(220, 220)
for (let i = 0; i < noise.data.length; i += 4) {
  noise.data.fill(Math.random() * 255, i, i + 3)
  noise.data[i + 3] = 255
}
ctx.putImageData(noise, 0, 0)
$('#grain').style.backgroundImage = 'url(' + tile.toDataURL() + ')'
let config = [0, 0, 0],
  level = 0
function options() {
  $('#options').innerHTML = [
    ['Players', '1P', '2P', '3P', '4P'],
    ['Game mode', 'Mini-Golf', 'Terrace Bocce'],
    ['Turn style', 'Hot-Seat', 'Simultaneous'],
  ]
    .map(
      ([label, ...items], i) =>
        '<div><label>' +
        label +
        '</label><div class="row">' +
        items
          .map(
            (s, j) =>
              '<button data-row="' +
              i +
              '" data-id="' +
              j +
              '" class="' +
              (config[i] === j ? 'selected' : '') +
              '" aria-pressed="' +
              (config[i] === j) +
              '">' +
              s +
              '</button>',
          )
          .join('') +
        '</div></div>',
    )
    .join('')
}
options()
function caption(h: Hole) {
  return (
    '<small>' +
    icon('flag') +
    (winter ? 'Winter special' : 'Hole 0' + (level + 1)) +
    ' &nbsp;·&nbsp; Par ' +
    h.par +
    '</small><h2>' +
    h.name +
    '</h2>'
  )
}
import { Round } from './modes/round.ts'
import { controls } from './engine/input.ts'
import { step } from './engine/toy.ts'
import * as audio from './engine/audio.ts'
let round: Round,
  art: ReturnType<typeof view>,
  playing = false,
  muted = false,
  freeze = 0,
  history: number[][] = [],
  lastHud = '',
  flash = { text: '', until: 0 },
  transition = 0
const modal = $('#modal') as HTMLDialogElement
const desktop =
  location.protocol === 'file:' &&
  new URLSearchParams(location.search).has('desktop')
document.body.classList.toggle('desktop', desktop)
if (desktop) {
  $('#guide span').textContent = 'Controls'
  $('#guide').setAttribute('aria-label', 'Controls and settings')
  document
    .querySelector('main')!
    .insertAdjacentHTML(
      'beforeend',
      '<div id="padGuide"><b>A</b> Start &nbsp; <b>✚</b> Options &nbsp; <b>☰</b> Controls</div>',
    )
}
const swatch = (p: Player) =>
  '<b class="ball" style="--c:' + stripes[p.id] + '"></b>'
function feedback(name: string, b: Ball, v = 0) {
  const hit = name === 'launch' || name === 'contact' || name === 'wall'
  audio.play(
    hit && b.kind !== 'golf' ? (b.kind === 'beach' ? 'thump' : b.kind) : name,
    v,
  )
  if (name === 'contact' && v > 7) freeze = 0.025
  if (
    [
      'hop',
      'splash',
      'gust',
      'cup',
      'water',
      'pop',
      'bounce',
      'portal',
      'anchor',
      'float',
      'switch',
      'flat',
      'helium',
    ].includes(name)
  )
    art.effect(name, b)
  if (name === 'flat' || name === 'helium')
    flash = {
      text: name === 'flat' ? 'Pssst! Punctured' : 'Up, up! Helium',
      until: round.sim.time + 1.6,
    }
}
const mapButton = $('#map')
const marker = $('#marker')
let wide = false
function setWide(value: boolean) {
  wide = value
  mapButton.innerHTML =
    icon(wide ? 'focus' : 'map') +
    '<span>' +
    (wide ? 'Follow ball' : 'Full course') +
    '</span>'
  mapButton.setAttribute('aria-pressed', String(wide))
  mapButton.setAttribute(
    'aria-label',
    wide ? 'Follow ball' : 'Show full course',
  )
}
mapButton.onclick = () => setWide(!wide)
marker.onclick = () => setWide(true)
function followPlay(dt: number, dragging: boolean) {
  const balls = round.active.map((p) => p.ball)
  const jack = round.sim.balls.find((b) => b.jack)
  const goal = jack ? [jack.x, jack.y, jack.z] : round.hole.cupPosition
  art.track(
    balls,
    goal,
    dt,
    wide,
    dragging && !round.active.some((p) => p.fired),
  )
  const [x, y, z] = goal
  const [gx, gy] = art.screen({ x, y, z })
  const w = innerWidth,
    h = innerHeight
  const outside = gx < 16 || gx > w - 16 || gy < h * 0.13 || gy > h * 0.87
  marker.hidden =
    !outside ||
    wide ||
    dragging ||
    round.jack ||
    round.timer > 0 ||
    round.state === 'HOLE_SUMMARY'
  if (marker.hidden) return
  const current = balls.find((b) => !b.out) ?? balls[0]
  if (!current) {
    marker.hidden = true
    return
  }
  const [bx, by] = art.screen(current)
  const dx = gx - bx,
    dy = gy - by
  const a = Math.atan2(dy, dx)
  const limit = (v: number, lo: number, hi: number) =>
    Math.max(lo, Math.min(hi, v))
  const t = Math.min(
    1,
    dx ? (dx > 0 ? w - 53 - bx : 53 - bx) / dx : Infinity,
    dy ? (dy > 0 ? 0.77 * h - by : 0.25 * h - by) / dy : Infinity,
  )
  marker.style.left = limit(bx + t * dx, 53, w - 53) + 'px'
  marker.style.top =
    limit(
      by + t * dy + (Math.abs(dx) > Math.abs(dy) ? (dy > 0 ? 52 : -52) : 0),
      0.25 * h,
      0.77 * h,
    ) + 'px'
  marker.style.setProperty('--turn', a + 'rad')
  const distance = Math.ceil(Math.hypot(x - current.x, z - current.z)) + ' m'
  if (marker.dataset.distance !== distance) {
    marker.dataset.distance = distance
    marker.innerHTML = icon(jack ? 'jack' : 'flag') + distance
  }
}
function selectedKind(): BallType {
  return config[1] ? 'golf' : winter ? 'snow' : choices[level]
}
function ballOptions() {
  const kind = selectedKind()
  const profile = profiles[kind]
  const picker = $('#ballPicker') as HTMLButtonElement
  picker.hidden = !!config[1]
  picker.dataset.kind = kind
  picker.disabled = winter
  picker.title = winter
    ? 'Snowballs grow on powder and melt on heated tiles'
    : 'Change the ball for this hole'
  if (winter) {
    picker.innerHTML = '<i></i>' + profiles.snow.trait
    picker.setAttribute('aria-label', picker.title)
    return
  }
  picker.innerHTML =
    '<i></i>' +
    profile.name +
    ' · ' +
    profile.trait +
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 7h17m-4-4 4 4-4 4M21 17H4m4-4-4 4 4 4"/></svg>'
  picker.setAttribute(
    'aria-label',
    'Change ball for this hole. ' + profile.name + ', ' + profile.trait,
  )
}
function changeBall() {
  if (playing) return
  ballOptions()
  const time = round.sim.time
  round.sim.dispose()
  round = new Round(
    { ...holes[level], ballType: selectedKind() },
    [0, 0, 0],
    feedback,
  )
  round.sim.time = time
}
$('#ballPicker').onclick = () => {
  if (winter) return
  choices[level] =
    summerKinds[(summerKinds.indexOf(choices[level]) + 1) % summerKinds.length]
  changeBall()
}
$('#season').onclick = () => {
  winter = !winter
  holes = winter ? winterCourses : summer
  level = 0
  if (location.protocol.startsWith('http')) {
    const url = new URL(location.href)
    if (winter) url.searchParams.set('season', 'winter')
    else url.searchParams.delete('season')
    window.history.replaceState(null, '', url)
  }
  load()
}
function load() {
  document.body.classList.toggle('winter', winter)
  const label = winter ? 'Summer' : 'Winter'
  $('#season').innerHTML =
    icon(label.toLowerCase()) + '<span>' + label + '</span>'
  $('#season').setAttribute('aria-label', 'Switch to ' + label)
  if (round) input.clear()
  round?.sim.dispose()
  art?.dispose()
  const h = {
    ...holes[level],
    ballType: selectedKind(),
  }
  art = view(h, level)
  art.frame(!playing)
  setWide(false)
  marker.hidden = true
  marker.dataset.distance = ''
  document.body.classList.toggle('playing', playing)
  const glow = ['#fff5d9', '#ffffff', '#ffd599'][level]
  const sky = ['#d9e7e9', '#d1eced', '#f5c2a3'][level]
  document.body.style.background = `radial-gradient(ellipse at 38% 0%, ${glow}, transparent 56%), radial-gradient(ellipse at 90% 9%, ${sky},transparent 65%), ${h.palette[0]}`
  $('#course').innerHTML = $('#hud').innerHTML = caption(h)
  ballOptions()
  round = new Round(h, playing ? config : [0, 0, 0], feedback)
  if (!round.bocce)
    $('#hud').insertAdjacentHTML(
      'beforeend',
      '<div class="ball-trait">' +
        profiles[round.kind].name +
        ' · ' +
        profiles[round.kind].trait +
        '</div>',
    )
  lastHud = ''
  flash = { text: '', until: 0 }
  transition = 0
  freeze = 0
  $('#notice').textContent = ''
}
function start() {
  audio.init()
  playing = true
  history = []
  load()
}
$('#options').onclick = (e) => {
  let b = (e.target as Element).closest('button')
  if (!b) return
  config[Number(b.dataset.row)] = Number(b.dataset.id)
  options()
  if (b.dataset.row === '1') changeBall()
}
$('#start').onclick = start
$('#prev').onclick = () => {
  level = (level + holes.length - 1) % holes.length
  load()
}
$('#next').onclick = () => {
  level = (level + 1) % holes.length
  load()
}
$('#sound').onclick = () => {
  muted = !muted
  audio.mute(muted)
  $('#sound').innerHTML = icon(muted ? 'mute' : 'sound')
  $('#sound').setAttribute('aria-pressed', String(muted))
}
$('#reset').onclick = load
$('#home').onclick = () => {
  playing = false
  load()
}
window.onresize = () => {
  input.clear()
  art.frame(!playing)
  if (playing) followPlay(1, false)
}
function dialog(html: string, label: string, fn?: () => void) {
  modal.classList.remove('pause')
  modal.innerHTML =
    html + '<button class="primary">' + label + icon('arrow') + '</button>'
  modal.showModal()
  modal.querySelector('button')!.onclick = () => {
    modal.close()
    fn?.()
  }
}
$('#guide').onclick = () =>
  dialog(
    `<h2>How to play</h2>
<p><strong>Mini-Golf</strong> · Fewest strokes wins. Tap the ball name under the course title to change it for that hole. Beach balls float and can shoot from water. Golf and brass balls take a penalty in water. Brass resists wind. Stairs slow a ball down, and guests, planters and loungers are solid. Each hole has an eight-stroke limit.</p>
<p><strong>Beach ball mischief</strong> · A red-tipped agave punctures it: it keeps its size but goes soft and flat, rolls less far and barely hops. The balloon cart fills it with helium: hop to sail over the pools. Both last until the end of your next shot.</p>
<p><strong>Alpine Lodge</strong> · Roll through white powder to grow or across orange heated tiles to shrink. Bigger snowballs hit harder. Smaller ones hop higher and fit through the narrow gate. Blue ice carries you farther.</p>
<p><strong>Terrace Bocce</strong> · Launch the gold jack first, then play three balls each. Each ball closer than the nearest rival scores one point.</p>
<p><strong>Full course</strong> · Tap the map or the distance to the flag to see the whole route. Tap Follow ball to return. V or the top gamepad button switches views.</p>
<p><strong>Pull back</strong> from your ball and release. Pull back to center to cancel. Or aim with A/D and hold Space to charge.</p>
<p><strong>Tap or press Space</strong> to hop once per shot. Choose a power before shooting. Right-click or press E mid-roll to push rivals, stop, or float for two seconds. Beach balls and snowballs get a forward Gust instead of Floatie.</p>
<p><strong>Simultaneous</strong> · P2 uses arrows, Enter and /. Use multi-touch or indexed gamepads for additional players. Stick aims, A charges or hops, X cycles or uses a power.</p>
<p>R restarts the hole. Esc returns to the menu.</p>`,
    'Got it',
  )
// The menu is also the controller-only route to help, mute and clean exit.
function panel(quit = false) {
  input.clear()
  const resume = () => modal.close()
  const actions: [string, () => void][] = [
    [playing ? 'Resume' : 'Back to setup', resume],
    [
      muted ? 'Enable sound' : 'Mute sound',
      () => {
        $('#sound').click()
        resume()
      },
    ],
  ]
  if (playing)
    actions.push(
      [
        'Restart hole',
        () => {
          resume()
          load()
        },
      ],
      [
        'Main menu',
        () => {
          resume()
          $('#home').click()
        },
      ],
    )
  if (desktop) actions.push(['Quit game', () => window.close()])
  modal.classList.add('pause')
  modal.innerHTML =
    '<small>Grand Terrace</small><h2>' +
    (playing ? 'Paused' : 'Controls') +
    '</h2>' +
    '<p><b>Stick</b> Aim · <b>D-pad</b> Fine aim<br><b>A</b> Hold to charge, release to shoot<br><b>B</b> Cancel charge · <b>A</b> Hop in motion<br><b>X</b> Cycle or use power · <b>Y</b> Map</p>' +
    '<p>On setup, use the D-pad for options, LB/RB for holes, X for seasons and Y for ball type.</p>' +
    actions.map(([label]) => '<button>' + label + '</button>').join('')
  modal
    .querySelectorAll('button')
    .forEach((el, i) => (el.onclick = actions[i][1]))
  modal.showModal()
  modal
    .querySelectorAll('button')
    [quit && desktop ? actions.length - 1 : 0].focus()
}
function panelInput(key: number) {
  const buttons = Array.from(modal.querySelectorAll('button'))
  const current = Math.max(
    0,
    buttons.indexOf(document.activeElement as HTMLButtonElement),
  )
  if (key === 1 || key === 9) modal.close()
  if (key === 0) buttons[current].click()
  if (key === 12 || key === 13)
    buttons[
      (current + (key === 12 ? -1 : 1) + buttons.length) % buttons.length
    ].focus()
}
if (desktop) $('#guide').onclick = () => panel()

modal.oncancel = (e) => {
  if (playing && !modal.classList.contains('pause')) e.preventDefault()
}
window.addEventListener('keydown', (e) => {
  if (
    modal.open &&
    modal.classList.contains('pause') &&
    ['ArrowUp', 'ArrowDown'].includes(e.code)
  ) {
    e.preventDefault()
    panelInput(e.code === 'ArrowUp' ? 12 : 13)
    return
  }
  if (modal.open || e.repeat) return
  if (desktop && e.key === 'Escape') {
    e.preventDefault()
    panel()
    return
  }
  if (playing && e.code === 'KeyV') mapButton.click()
  if (playing && e.code === 'KeyR') load()
  if (playing && e.key === 'Escape') $('#home').click()
})
function ready() {
  return playing &&
    round &&
    !modal.open &&
    !transition &&
    round.timer <= 0 &&
    round.state !== 'HOLE_SUMMARY'
    ? round.active
    : []
}
let padRow = 3
const input = controls(
  $('#scene') as HTMLCanvasElement,
  ready,
  (b) => art.screen(b),
  (p, event, a = 0, r = 0) => {
    if (event === 'menu') {
      if (modal.open) {
        if (modal.classList.contains('pause')) panelInput(a)
        else if (a === 0 || (!playing && a === 1))
          modal.querySelector('button')!.click()
        return
      }
      if (a === 9 || (a === 1 && !playing)) return panel(a === 1)
      if (playing) return
      if (a === 4 || a === 5) {
        $(a === 4 ? '#prev' : '#next').click()
        return
      }
      if (a === 2) return $('#season').click()
      if (a === 3 && !config[1]) return $('#ballPicker').click()
      if (a === 0) {
        start()
        return
      }
      if (a === 12 || a === 13) padRow = (padRow + (a === 12 ? 3 : 1)) % 4
      if (padRow < 3 && (a === 14 || a === 15)) {
        const count = padRow === 0 ? 4 : 2
        config[padRow] = (config[padRow] + (a === 14 ? -1 : 1) + count) % count
        options()
        if (padRow === 1) changeBall()
      }
      document
        .querySelectorAll('main .row, #start')
        .forEach((el, i) => el.classList.toggle('padFocus', i === padRow))
      return
    }
    if (event === 'view') {
      mapButton.click()
      return
    }
    if (!p || !ready().includes(p)) return
    if (event === 'hop' || event === 'power') return round.action(p, event)
    if (p.fired) return
    if (event === 'drag') Object.assign(p, { drag: true, angle: a, ratio: r })
    if (event === 'rotate' || event === 'angle') p.aiming = true
    if (event === 'rotate') p.angle += a
    if (event === 'angle') p.angle = a
    if (event === 'charge') {
      p.charging = true
      p.ratio = 0
    }
    if (event === 'increase') p.ratio = Math.min(1, p.ratio + a * 0.78)
    if (event === 'pick') p.pick = a
    if (event === 'release') round.shoot(p)
    if (event === 'cancel')
      Object.assign(p, { ratio: 0.48, drag: false, charging: false })
  },
)
function hud() {
  const powerNames = [
    'Pop',
    'Anchor',
    round.kind === 'beach' || round.kind === 'snow' ? 'Gust' : 'Floatie',
  ]
  const { players, active, bocce, jack, state } = round
  if (round.kind === 'snow' && active.length === 1) {
    const trait = $('#hud .ball-trait')
    const size =
      'Snowball · ' +
      Math.round((100 * active[0].ball.radius) / profiles.snow.radius) +
      '%'
    if (trait.textContent !== size) trait.textContent = size
  }
  if (round.kind === 'beach') {
    const { name, trait } = feel(active[0]?.ball ?? players[0].ball)
    const label = name + ' · ' + trait
    const line = $('#hud .ball-trait')
    if (line.textContent !== label) line.textContent = label
  }
  const shout = round.sim.time < flash.until ? flash.text : ''
  const key = JSON.stringify([
    shout,
    state,
    jack,
    players.map((p) => [
      p.strokes,
      p.pick,
      p.fired,
      p.ball?.hop,
      p.ball?.power,
      p.ball?.out,
      active.includes(p),
    ]),
  ])
  if (lastHud === key) return
  lastHud = key
  $('#scores').innerHTML = players
    .map(
      (p) =>
        '<span class="' +
        (active.includes(p) ? 'turn' : '') +
        '">' +
        swatch(p) +
        'P' +
        (p.id + 1) +
        ' · ' +
        p.strokes +
        (bocce ? '/3' : '') +
        '</span>',
    )
    .join('')
  $('#notice').textContent =
    state === 'HOLE_INTRO'
      ? round.hole.name
      : state === 'HAZARD_RESET'
        ? bocce
          ? 'Back on deck'
          : winter
            ? 'Off course · +1'
            : 'Water · +1'
        : state === 'BALL_POTTED'
          ? 'In the cup!'
          : jack
            ? 'Launch the jack'
            : shout
  $('#actions').innerHTML =
    active
      .map((p) => {
        const head = active.length > 1 ? swatch(p) : ''
        if (active.length > 1) {
          return (
            '<div>' +
            head +
            '<button data-p="' +
            p.id +
            '" data-k="cycle" ' +
            (p.fired && !p.ball.power ? 'disabled' : '') +
            '>' +
            powerNames[p.pick] +
            '</button></div>'
          )
        }
        return powerNames
          .map(
            (name, i) =>
              '<button data-p="' +
              p.id +
              '" data-k="' +
              i +
              '" class="' +
              (i === p.pick ? 'selected' : '') +
              '" ' +
              (p.fired && (i !== p.pick || !p.ball.power) ? 'disabled' : '') +
              '>' +
              name +
              '</button>',
          )
          .join('')
      })
      .join('') +
    (active.length === 1
      ? '<button id="hop" ' +
        (!active[0].fired || !active[0].ball.hop ? 'disabled' : '') +
        '>↑ Hop</button>'
      : '')
}
$('#actions').onclick = (e) => {
  let b = (e.target as Element).closest('button')
  if (!b || !ready().length) return
  if (b.id === 'hop') return round.action(round.active[0], 'hop')
  let p = round.players[Number(b.dataset.p)]
  if (p.fired || b.dataset.k === 'cycle') round.action(p, 'power')
  else p.pick = Number(b.dataset.k)
}
function summary() {
  const { bocce, players, hole } = round
  history.push(players.map((p) => (bocce ? p.points : p.strokes)))
  const end = history.length === holes.length
  let totals = players.map((p) => history.reduce((s, row) => s + row[p.id], 0))
  const best = (bocce ? Math.max : Math.min)(...totals)
  dialog(
    '<small>' +
      (end ? 'Round complete' : 'Hole 0' + (level + 1) + ' complete') +
      '</small><h2>' +
      hole.name +
      '</h2>' +
      players
        .map((p, i) => {
          let diff = p.strokes - hole.par
          let label = bocce
            ? p.points + ' pts'
            : p.strokes +
              ' strokes · ' +
              (!p.ball.potted
                ? 'Limit'
                : diff === 0
                  ? 'Par'
                  : diff > 0
                    ? '+' + diff
                    : diff)
          return (
            '<p>' +
            swatch(p) +
            ' Player ' +
            (i + 1) +
            ' &nbsp; ' +
            label +
            '<br>Total ' +
            totals[i] +
            (end && totals[i] === best && players.length > 1
              ? ' · Winner'
              : '') +
            '</p>'
          )
        })
        .join(''),
    end ? 'Main menu' : 'Next hole',
    () => {
      round.state = 'DIORAMA_TRANSITION'
      transition = 0.5
      if (end) {
        playing = false
        level = 0
        load()
      }
    },
  )
}
load()
let last = performance.now(),
  acc = 0
function loop(now: number) {
  const dt = Math.min(0.25, (now - last) / 1000)
  last = now
  input.poll(dt)
  if (modal.open && modal.classList.contains('pause')) {
    requestAnimationFrame(loop)
    return
  }
  if (transition) {
    transition -= dt
    if (transition <= 0) {
      level = (level + 1) % holes.length
      load()
    }
  } else if (freeze > 0) freeze -= dt
  else if (!modal.open || !playing) {
    acc += dt
    while (acc >= step) {
      if (playing) round.update()
      else round.sim.advance()
      acc -= step
    }
  }
  if (playing) {
    hud()
    if (round.state === 'HOLE_SUMMARY' && !modal.open) summary()
  }
  const paths: Point[] = [],
    highlight: Ball[] = []
  for (const p of round.active)
    if (!p.fired && !p.ball.out) {
      highlight.push(p.ball)
      if (
        playing &&
        round.timer <= 0 &&
        (p.charging || p.drag || round.active.length === 1 || p.aiming)
      )
        paths.push(...round.sim.preview(p.ball, p.angle, p.ratio))
    }
  const charging = ready().filter((p) => p.charging || p.drag)
  $('#scene').style.opacity = String(transition ? transition * 2 : 1)
  if (playing) followPlay(dt, charging.length > 0)
  art.draw(
    round.sim,
    paths,
    highlight,
    transition
      ? 1 - transition * 2
      : playing
        ? Math.max(0, round.timer / 0.8)
        : 0,
  )
  meters(charging)
  document.getElementById('startup')?.remove()
  requestAnimationFrame(loop)
}
function meters(ps: Player[]) {
  const root = $('#meters')
  if (!ps.length && !root.childElementCount) return
  root.innerHTML = ps
    .map((p) => {
      const [x, y] = art.screen(p.ball)
      return (
        '<div style="left:' +
        Math.max(46, Math.min(innerWidth - 46, x)) +
        'px;top:' +
        y +
        'px"><i style="width:' +
        p.ratio * 100 +
        '%"></i></div>'
      )
    })
    .join('')
}
document.body.insertAdjacentHTML('beforeend', '<div id="meters"></div>')
// For capture scripts (test/puncture.mjs): the running round and its view.
Object.assign(window, {
  terrace: {
    get round() {
      return round
    },
    get art() {
      return art
    },
  },
})
requestAnimationFrame(loop)
