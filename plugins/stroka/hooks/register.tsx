import { atom, read, update } from 'claude-code'
import type { Register, SessionContextUsage, SessionRateLimit } from 'claude-code'

import type { Figures, Limit } from '../types'

// Та же строка, что stroka.py в терминале, только над полем ввода в приложении Claude:
// компьютер и папка │ 🧠 модель · глубина │ чат │ 5ч · неделя │ справа KOROBEINIKOV AI.
// Только текст, одним спокойным серым; красным — лишь то, где пора действовать (цвета различать не нужно).
// Все цифры даёт сам Claude Code, ничего не угадываем. В терминале не рисуем: там своя строка.

const figures = atom({ plugin: 'stroka', key: 'figures' } as const, null)
const effort = atom({ plugin: 'stroka', key: 'effort' } as const, null)
const desk = atom({ plugin: 'stroka', key: 'desk' } as const, false)

// Как рисовать значение: спокойным серым или красным, когда пора действовать
const look = (hot: boolean) => (hot ? { color: 'error' } : { dimColor: true })

// Настольный по имени, что дала ему система («…-iMac», «DESKTOP-…»), остальное — ноутбук. Так же в stroka.py
export const isDesk = (host: string) => {
  const h = host.toLowerCase()
  return !h.includes('macbook') && /imac|mac-?mini|mac-?studio|mac-?pro|^desktop-/.test(h)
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
  return { text: `${name} ${Math.floor(p)}%${until}`, hot: p >= 80 }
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
    const icon = (await read($, desk)) ? '🖥️' : '💻'
    const folder = (await $.session.root()).split(/[\\/]/).pop() ?? ''
    const model = modelName(await $.session.model())
    const now = await $.clock.now()
    const { Box, Text } = $.ui.resolve(e)

    const window = f?.window ?? 200_000
    const pct = f?.percent ?? 0
    const used = f?.tokens ?? Math.round((pct * window) / 100)
    // Красный — заранее, пока работа ещё не просела: с 400k, в малом окне — с трёх четвертей
    const red = Math.min(400_000, (window * 3) / 4)
    const chatHot = used >= red

    const limits = f?.limits ?? []
    const five = limitText(limits, 'five_hour', '5ч', now)
    const week = limitText(limits, 'seven_day', 'неделя', now)

    return (
      <Box flexDirection="row" flexWrap="nowrap" alignItems="center" gap="sm" width="100%">
        <Box flexShrink={1}>
          <Text size="body" dimColor wrap="truncate-end">{`${icon} ${folder}`}</Text>
        </Box>
        <Text size="body" dimColor>│</Text>
        <Box flexShrink={0}>
          <Text size="body">{`🧠 ${model}`}{level ? <Text dimColor>{` · ${level}`}</Text> : null}</Text>
        </Box>
        <Text size="body" dimColor>│</Text>
        <Box key="chat" hover={{ scope: 'chat' }} flexShrink={0}>
          <Text size="body" tabular {...look(chatHot)}>{`чат ${Math.floor(pct)}%`}</Text>
        </Box>
        {five || week ? <Text size="body" dimColor>│</Text> : null}
        {five ? <Box flexShrink={0}><Text size="body" tabular {...look(five.hot)}>{five.text}</Text></Box> : null}
        {five && week ? <Text size="body" dimColor>·</Text> : null}
        {week ? <Box flexShrink={0}><Text size="body" tabular {...look(week.hot)}>{week.text}</Text></Box> : null}
        <Box key="tip" display="none" hover={{ scope: 'chat', display: 'flex' }}>
          <Text size="footnote" dimColor>
            {`занято ${Math.round(used / 1000)}k из ${sizeLabel(window)} · с ${Math.round((red * 100) / window)}% пора новый чат`}
          </Text>
        </Box>
        <Box flexGrow={1} />
        <Box flexShrink={0}>
          <Text size="body" dimColor>KOROBEINIKOV AI</Text>
        </Box>
      </Box>
    )
  })
}
