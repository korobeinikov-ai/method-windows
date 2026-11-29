import { atom, read, update } from 'claude-code'
import type { Register, SessionContextUsage, SessionRateLimit } from 'claude-code'

import type { Figures, Limit } from '../types'

// Та же строка, что stroka.py в терминале, только над полем ввода в приложении Claude:
// компьютер и папка │ модель и глубина │ капсулы «чат», «5ч», «неделя» │ справа KOROBEINIKOV AI.
// Все цифры даёт сам Claude Code, ничего не угадываем. В терминале не рисуем: там своя строка.

const figures = atom({ plugin: 'stroka', key: 'figures' } as const, null)
const effort = atom({ plugin: 'stroka', key: 'effort' } as const, null)
const desk = atom({ plugin: 'stroka', key: 'desk' } as const, false)

const INSTAGRAM = 'https://www.instagram.com/korobeinikov.ai'
const LEVELS = ['low', 'medium', 'high', 'xhigh', 'max']

type Tone = 'success' | 'warning' | 'error'
const tone = (v: number, yellow: number, red: number): Tone =>
  v >= red ? 'error' : v >= yellow ? 'warning' : 'success'

// Подложка капсулы — цвет её текста, полупрозрачный: читается и в светлой, и в тёмной теме
const PILL: Record<Tone, string> = { success: '#5fa83a2e', warning: '#e0a0302e', error: '#e24b4a2e' }
// Картинки сами выбирают цвета под тему: [светлая, тёмная]
const BAR: Record<Tone, { fill: [string, string]; track: [string, string] }> = {
  success: { fill: ['#3b6d11', '#97c459'], track: ['#c0dd97', '#3b6d11'] },
  warning: { fill: ['#854f0b', '#ef9f27'], track: ['#fac775', '#854f0b'] },
  error: { fill: ['#a32d2d', '#f09595'], track: ['#f7c1c1', '#791f1f'] },
}

const svg = (viewBox: string, css: string, body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}"><style>${css}</style>${body}</svg>`
const themed = (sel: string, prop: string, [light, dark]: [string, string]) =>
  `${sel}{${prop}:${light}}@media (prefers-color-scheme:dark){${sel}{${prop}:${dark}}}`

const ICON_CSS = `path{fill:none;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}${themed('path', 'stroke', ['#73726c', '#9c9a92'])}`
const DESK = svg('0 0 24 24', ICON_CSS, '<path d="M3 4h18v13H3zM3 13h18M8 21h8M10 17l-.5 4M14 17l.5 4"/>')
const LAPTOP = svg('0 0 24 24', ICON_CSS, '<path d="M5 6h14v10H5zM3 19h18"/>')

// Надпись бренда кривыми Montserrat ExtraBold, разрядка 0.18em, как на сайте: шрифт в картинку приложение не пускает
const BRAND = svg('70 -714 12268 728', themed('path', 'fill', ['#13241a', '#e8f3ee']), '<path d="M70 0V-700H266V-409L537 -700H755L470 -390L770 0H540L339 -254L266 -175V0ZM1355 14Q1271 14 1200 -13Q1129 -40 1076 -89Q1024 -138 995 -204Q966 -271 966 -350Q966 -429 995 -496Q1024 -562 1076 -611Q1129 -660 1200 -687Q1271 -714 1355 -714Q1439 -714 1510 -687Q1581 -660 1634 -611Q1686 -562 1715 -496Q1744 -429 1744 -350Q1744 -271 1715 -204Q1686 -138 1634 -89Q1581 -40 1510 -13Q1439 14 1355 14ZM1355 -150Q1408 -150 1451 -174Q1494 -199 1519 -244Q1544 -289 1544 -350Q1544 -411 1519 -456Q1494 -501 1451 -526Q1408 -550 1355 -550Q1302 -550 1259 -526Q1216 -501 1191 -456Q1166 -411 1166 -350Q1166 -289 1191 -244Q1216 -199 1259 -174Q1302 -150 1355 -150ZM2028 0V-700H2341Q2495 -700 2577 -630Q2659 -561 2659 -441Q2659 -364 2623 -308Q2587 -251 2521 -220L2673 0H2461L2334 -186H2226V0ZM2226 -339H2336Q2398 -339 2428 -366Q2459 -393 2459 -441Q2459 -490 2428 -517Q2398 -544 2336 -544H2226ZM3301 14Q3217 14 3146 -13Q3075 -40 3022 -89Q2970 -138 2941 -204Q2912 -271 2912 -350Q2912 -429 2941 -496Q2970 -562 3022 -611Q3075 -660 3146 -687Q3217 -714 3301 -714Q3385 -714 3456 -687Q3527 -660 3580 -611Q3632 -562 3661 -496Q3690 -429 3690 -350Q3690 -271 3661 -204Q3632 -138 3580 -89Q3527 -40 3456 -13Q3385 14 3301 14ZM3301 -150Q3354 -150 3397 -174Q3440 -199 3465 -244Q3490 -289 3490 -350Q3490 -411 3465 -456Q3440 -501 3397 -526Q3354 -550 3301 -550Q3248 -550 3205 -526Q3162 -501 3137 -456Q3112 -411 3112 -350Q3112 -289 3137 -244Q3162 -199 3205 -174Q3248 -150 3301 -150ZM3974 0V-700H4332Q4470 -700 4538 -649Q4606 -598 4606 -517Q4606 -467 4581 -428Q4556 -388 4511 -365Q4571 -344 4606 -300Q4640 -256 4640 -192Q4640 -101 4566 -50Q4493 0 4352 0ZM4170 -143H4336Q4440 -143 4440 -214Q4440 -285 4336 -285H4170ZM4170 -422H4306Q4406 -422 4406 -490Q4406 -557 4306 -557H4170ZM4923 0V-700H5472V-547H5119V-429H5430V-281H5119V-153H5485V0ZM5775 0V-700H5973V0ZM6294 0V-700H6457L6766 -327V-700H6960V0H6797L6488 -373V0ZM7280 0V-700H7478V0ZM7799 0V-700H7995V-409L8266 -700H8484L8199 -390L8499 0H8269L8068 -254L7995 -175V0ZM9084 14Q9000 14 8929 -13Q8858 -40 8806 -89Q8753 -138 8724 -204Q8695 -271 8695 -350Q8695 -429 8724 -496Q8753 -562 8806 -611Q8858 -660 8929 -687Q9000 -714 9084 -714Q9168 -714 9239 -687Q9310 -660 9362 -611Q9415 -562 9444 -496Q9473 -429 9473 -350Q9473 -271 9444 -204Q9415 -138 9362 -89Q9310 -40 9239 -13Q9168 14 9084 14ZM9084 -150Q9137 -150 9180 -174Q9223 -199 9248 -244Q9273 -289 9273 -350Q9273 -411 9248 -456Q9223 -501 9180 -526Q9137 -550 9084 -550Q9031 -550 8988 -526Q8945 -501 8920 -456Q8895 -411 8895 -350Q8895 -289 8920 -244Q8945 -199 8988 -174Q9031 -150 9084 -150ZM9972 0 9673 -700H9887L10077 -244L10271 -700H10467L10167 0ZM11090 0 11399 -700H11594L11904 0H11698L11643 -136H11347L11292 0ZM11405 -282H11585L11495 -506ZM12140 0V-700H12338V0Z"/>')

function bar(frac: number, t: Tone) {
  const w = Math.max(3, Math.round(40 * Math.min(1, frac)))
  const css = themed('.t', 'fill', BAR[t].track) + themed('.f', 'fill', BAR[t].fill)
  return svg('0 0 40 5', css, `<rect class="t" width="40" height="5" rx="2.5"/><rect class="f" width="${w}" height="5" rx="2.5"/>`)
}

// Настольный по имени, что дала ему система («…-iMac», «DESKTOP-…»), остальное — ноутбук. Так же в stroka.py
export const isDesk = (host: string) => {
  const h = host.toLowerCase()
  return !h.includes('macbook') && /imac|mac-?mini|mac-?studio|mac-?pro|^desktop-/.test(h)
}

// xhigh → ●●●●○; незнакомая глубина — словом
export const dots = (level: string) => {
  const n = LEVELS.indexOf(level) + 1
  return n ? '●'.repeat(n) + '○'.repeat(LEVELS.length - n) : level
}

const sizeLabel = (n: number) =>
  n % 1_000_000 === 0 ? `${n / 1_000_000}M` : `${Math.round(n / 1000)}k`

const two = (n: number) => String(n).padStart(2, '0')

// claude-opus-5-5[1m] → Opus 5.5; незнакомое имя — как есть
function modelName(id: string) {
  const m = /claude-([a-z]+)-(\d+)-(\d+)/i.exec(id)
  const family = m?.[1]
  if (!m || !family) return id
  return `${family.charAt(0).toUpperCase()}${family.slice(1)} ${m[2]}.${m[3]}`
}

// Когда лимит обнулится: в ближайшие сутки — время, дальше — дата
function resetLabel(iso: string, now: number) {
  const d = new Date(iso)
  return d.getTime() - now < 20 * 3600_000
    ? `${two(d.getHours())}:${two(d.getMinutes())}`
    : `${two(d.getDate())}.${two(d.getMonth() + 1)}`
}

function limitText(limits: Limit[], kind: string, name: string, now: number) {
  const w = limits.find(l => l.kind === kind)
  if (!w) return null
  const p = w.percentUsed
  const until = p >= 80 && w.resetsAt ? ` до ${resetLabel(w.resetsAt, now)}` : ''
  return { text: `${name} ${Math.floor(p)}%${until}`, tone: tone(p, 50, 80) }
}

const pick = (context: SessionContextUsage, limits: readonly SessionRateLimit[]): Figures => ({
  tokens: context.tokens,
  window: context.window,
  percent: context.percent,
  limits: limits.map(({ kind, percentUsed, resetsAt }) => ({ kind, percentUsed, resetsAt })),
})

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const u = await $.session.usage()
    await update($, figures, () => pick(u.context, u.rateLimits))
    try {
      const r = await $.process.run(['hostname'], { timeoutMs: 3000 })
      if (r.exitCode === 0) await update($, desk, () => isDesk(r.stdout.trim()))
      else $.ui.log(`stroka: hostname ответил с ошибкой: ${r.stderr.trim()}`, { to: 'debug' })
    } catch (err) {
      $.ui.log(`stroka: не узнал имя компьютера, рисую ноутбук: ${String(err)}`, { to: 'debug' })
    }
    return next(e)
  })

  on('session.measure', async ($, e, next) => {
    await update($, figures, () => pick(e.context, e.rateLimits))
    return next(e)
  })

  // Глубину Claude Code сообщает только на ходу ответа; берём её у главного разговора, не у помощников
  on('turn.step', async function* ($, e, next) {
    if (e.agentId === undefined) {
      const level = typeof e.effort === 'string' ? e.effort : null
      if (level !== (await read($, effort))) await update($, effort, () => level)
    }
    return yield* next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.surface !== 'desktop' || e.props.hasSurvey) return next(e)

    const f = await read($, figures)
    const level = await read($, effort)
    const isDeskPc = await read($, desk)
    const folder = (await $.session.root()).split(/[\\/]/).pop() ?? ''
    const model = modelName(await $.session.model())
    const now = await $.clock.now()
    const { Box, Text, Svg, Link } = $.ui.resolve(e)

    const window = f?.window ?? 200_000
    const pct = f?.percent ?? 0
    const used = f?.tokens ?? Math.round((pct * window) / 100)
    // Жёлтый и красный — заранее: с 250k и 400k, в малом окне — с половины и трёх четвертей.
    // Полоска полная, когда пора начинать новый чат
    const red = Math.min(400_000, (window * 3) / 4)
    const chat = tone(used, Math.min(250_000, window / 2), red)

    const limits = f?.limits ?? []
    const five = limitText(limits, 'five_hour', '5ч', now)
    const week = limitText(limits, 'seven_day', 'неделя', now)

    const pill = (key: string, t: Tone, children: JSX.Element[]) => (
      <Box key={key} hover={{ scope: key }} flexDirection="row" alignItems="center" gap="xs" paddingX={1}
        backgroundColor={PILL[t]} borderStyle="round" borderColor={PILL[t]}>
        {children}
      </Box>
    )

    return (
      <Box flexDirection="row" alignItems="center" gap="sm" width="100%">
        <Svg source={isDeskPc ? DESK : LAPTOP} alt={isDeskPc ? 'настольный компьютер' : 'ноутбук'} width={16} height={16} />
        <Text size="body" dimColor>{folder}</Text>
        <Text size="body" dimColor>│</Text>
        <Text size="body">{model}</Text>
        {level ? <Text size="footnote" dimColor>{dots(level)}</Text> : null}
        <Text size="body" dimColor>│</Text>
        {pill('chat', chat, [
          <Text size="body" color={chat}>чат</Text>,
          <Svg source={bar(used / red, chat)} alt={`чат заполнен на ${Math.floor(pct)}%`} width={40} height={5} />,
          <Text size="body" color={chat} tabular>
            {`${Math.floor(pct)}%${chat === 'error' ? ' · начните новый' : ''}`}
          </Text>,
        ])}
        {five ? pill('five', five.tone, [<Text size="body" color={five.tone} tabular>{five.text}</Text>]) : null}
        {week ? pill('week', week.tone, [<Text size="body" color={week.tone} tabular>{week.text}</Text>]) : null}
        <Box key="tip" display="none" hover={{ scope: 'chat', display: 'flex' }}>
          <Text size="footnote" dimColor>
            {`занято ${Math.round(used / 1000)}k из ${sizeLabel(window)} · с ${Math.round((red * 100) / window)}% пора новый чат`}
          </Text>
        </Box>
        <Box flexGrow={1} />
        {/* Картинку ссылкой приложение не делает: поверх надписи — невидимая ссылка того же места */}
        <Box width={152} height={16} alignItems="center">
          <Svg source={BRAND} alt="KOROBEINIKOV AI" width={152} height={9} />
          <Box position="absolute" top={0} left={0} width={152} height={16} overflow="hidden">
            <Link href={INSTAGRAM}>
              <Text size="body" color="transparent">KOROBEINIKOV AI</Text>
            </Link>
          </Box>
        </Box>
      </Box>
    )
  })
}
