import type { ProcessRunResult } from 'claude-code'
import { expect, test } from 'claude-code/testing'

import { isDesk } from '../hooks/register'

const BAND = {
  plugin: 'stroka',
  component: 'AbovePrompt',
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: false,
    maxRows: 10,
    bodyColumns: 120,
    scroll: { offset: 0, bodyRows: 10 },
    view: {},
  },
} as const

const HOUR = 3600_000
const ran = (stdout: string, exitCode = 0): { value: ProcessRunResult } =>
  ({ value: { exitCode, stdout, stderr: exitCode ? 'нет' : '', isStdoutTruncated: false, isStderrTruncated: false } })

test('в приложении спокойная серая строка текстом, в самом терминале её нет', async ($, on) => {
  on('session.usage', () => ({
    value: {
      startedAt: 0,
      context: { tokens: 91_000, window: 1_000_000, percent: 9 },
      rateLimits: [
        { kind: 'five_hour', percentUsed: 4 },
        { kind: 'seven_day', percentUsed: 66 },
      ],
    },
  }))
  on('process.run', () => ran('Ivans-iMac.local\n'))
  on('session.root', () => ({ value: '/home/x/vibecoding/kofeynya-zerno' }))
  on('session.model', () => ({ value: 'claude-opus-5-5[1m]' }))
  on('clock.now', () => ({ value: 0 }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  const app = await $.ui.mount({ ...BAND, surface: 'desktop' })
  const place = await app.find({ type: 'Text', text: /kofeynya/ })
  expect(place?.text).toBe('🖥️ kofeynya-zerno')
  expect(place?.props.dimColor).toBeUndefined() // значок обычным цветом
  expect((await app.find({ type: 'Text', text: /^kofeynya/ }))?.props.dimColor).toBe(true) // папка серым
  expect((await app.find({ type: 'Text', text: /Opus/ }))?.text).toBe('🧠 Opus 5.5')
  const chat = await app.find({ type: 'Text', text: /^чат/ })
  expect(chat?.text).toBe('чат 9%')
  expect(chat?.props.dimColor).toBe(true)
  expect((await app.find({ type: 'Text', text: /5ч/ }))?.props.dimColor).toBe(true)
  expect((await app.find({ type: 'Text', text: /неделя/ }))?.props.dimColor).toBe(true)
  const brand = await app.find({ type: 'Text', text: /⚡/ })
  expect(brand?.text).toBe('⚡ KOROBEINIKOV AI')
  expect(brand?.props.dimColor).toBeUndefined() // молния обычным цветом
  expect((await app.find({ type: 'Text', text: /^KOROBEINIKOV AI$/ }))?.props.dimColor).toBe(true) // надпись серым
  expect(await app.find({ type: 'Text', text: /новый/ })).toBeUndefined()
  await app.unmount()

  const term = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect(await term.find({ type: 'Text', text: /чат/ })).toBeUndefined()
  await term.unmount()
})

test('тревога: чат переполнен, лимит на исходе — красным и со временем', async ($, on) => {
  on('session.usage', () => ({
    value: {
      startedAt: 0,
      context: { tokens: 450_000, window: 1_000_000, percent: 45 },
      rateLimits: [{ kind: 'five_hour', percentUsed: 92, resetsAt: new Date(2 * HOUR).toISOString() }],
    },
  }))
  on('process.run', () => ran('', 1))
  on('ui.log', () => ({ value: undefined }))
  on('session.root', () => ({ value: 'C:\\Users\\Ivan\\vibecoding\\kofeynya' }))
  on('session.model', () => ({ value: 'claude-opus-5-5' }))
  on('clock.now', () => ({ value: 0 }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  const app = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await app.find({ type: 'Text', text: /kofeynya/ }))?.text).toBe('💻 kofeynya')
  const chat = await app.find({ type: 'Text', text: /^чат/ })
  expect(chat?.text).toBe('чат 45%')
  expect(chat?.props.color).toBe('error')
  const five = await app.find({ type: 'Text', text: /5ч/ })
  expect(five?.text).toMatch(/^5ч 92% до \d\d:\d\d$/)
  expect(five?.props.color).toBe('error')
  expect(await app.find({ type: 'Text', text: /неделя/ })).toBeUndefined()
  await app.unmount()
})

test('значок компьютера по его имени', () => {
  expect(isDesk('Olgas-iMac.local')).toBe(true)
  expect(isDesk('Ivans-Mac-mini.local')).toBe(true)
  expect(isDesk('DESKTOP-7Q2K1')).toBe(true)
  expect(isDesk('Ivans-MacBook-Pro.local')).toBe(false)
  expect(isDesk('LAPTOP-1A2B')).toBe(false)
})
