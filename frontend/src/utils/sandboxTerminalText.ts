import type { Terminal } from '@xterm/xterm'

const ERROR_LIKE = /error|failed|denied|not found|cannot|permission|fatal|exception|no such|command not found|segmentation/i
const TERMINAL_NOISE = /^(⏳|🚀|\[Connection|\[CHECK\]|\[Error:|\[Sandbox|\[Failed|Подготовка ресурсов|Подключение терминала)/i

function lineAt(term: Terminal, y: number): string {
  return term.buffer.active.getLine(y)?.translateToString(true).trim() ?? ''
}

export function isTerminalNoiseLine(line: string): boolean {
  const s = line.trim()
  if (!s) return true
  return TERMINAL_NOISE.test(s)
}

/** Последняя непустая строка буфера терминала */
export function getLastTerminalLine(term: Terminal | null | undefined): string {
  if (!term) return ''
  const buffer = term.buffer.active
  for (let y = buffer.length - 1; y >= 0; y -= 1) {
    const line = lineAt(term, y)
    if (line) return line
  }
  return ''
}

/** Последняя строка, похожая на ошибку; иначе — последняя строка */
export function getTutorTerminalContext(term: Terminal | null | undefined): string {
  if (!term) return ''
  const buffer = term.buffer.active
  const lines: string[] = []
  for (let y = 0; y < buffer.length; y += 1) {
    const line = lineAt(term, y)
    if (line) lines.push(line)
  }
  for (let i = lines.length - 1; i >= 0; i -= 1) {
    if (ERROR_LIKE.test(lines[i]) && !isTerminalNoiseLine(lines[i])) return lines[i]
  }
  for (let i = lines.length - 1; i >= 0; i -= 1) {
    if (!isTerminalNoiseLine(lines[i])) return lines[i]
  }
  return ''
}

/** Контекст для AI-помощника: терминал без служебных строк или fallback (задание квеста) */
export function getTutorHintContext(term: Terminal | null | undefined, fallback = ''): string {
  const fromTerminal = getTutorTerminalContext(term)
  if (fromTerminal) return fromTerminal
  return fallback.trim()
}
