import type { FitAddon } from '@xterm/addon-fit'
import type { Terminal } from '@xterm/xterm'

export const SANDBOX_XTERM_HOST_CLASS = 'sandbox-xterm-host'
export const SANDBOX_XTERM_FRAME_CLASS = 'sandbox-xterm-frame'

/** Подгоняет размер терминала под контейнер. */
export function fitSandboxTerminal(fitAddon: FitAddon, term?: Terminal | null): void {
  try {
    fitAddon.fit()
    // УБРАНО: term?.scrollToBottom()
  } catch {
    try {
      fitAddon.fit()
      // УБРАНО: term?.scrollToBottom()
    } catch {
      /* ignore */
    }
  }
}

/** Следит за изменением размера контейнера. */
export function attachSandboxTerminalResize(element: HTMLElement | null, onResize: () => void): () => void {
  if (!element) return () => {}
  const schedule = () => requestAnimationFrame(onResize)
  let ro: ResizeObserver | undefined
  if (typeof ResizeObserver !== 'undefined') {
    ro = new ResizeObserver(schedule)
    ro.observe(element)
  }
  window.addEventListener('resize', schedule)
  schedule()
  return () => {
    ro?.disconnect()
    window.removeEventListener('resize', schedule)
  }
}

export function scrollSandboxTerminalToBottom(term?: Terminal | null): void {
  // Оставлено пустым, чтобы ничего не ломать
}
