import type { Terminal } from '@xterm/xterm'
import { isMeaningfulTerminalInput } from './sandboxTerminal'

export function bindSandboxTerminalInput(
  term: Terminal,
  ws: WebSocket,
  decoder: TextDecoder,
  onUserInput?: () => void,
): () => void {
  const notifyInput = (data: string) => {
    if (isMeaningfulTerminalInput(data)) onUserInput?.()
  }

  const sendResize = (cols: number, rows: number) => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'resize', cols, rows }))
    }
  }

  if (ws.readyState === WebSocket.OPEN) {
    sendResize(term.cols, term.rows)
  }

  const resizeDisposable = term.onResize(({ cols, rows }) => {
    sendResize(cols, rows)
  })

  // ОБЫЧНЫЙ ВВОД (КЛАВИАТУРА И ВСТАВКА)
  const dataDisposable = term.onData((data) => {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(data); // Отправляем как есть, без разбиения
    notifyInput(data);
  }
})
  // ХОТКЕИ (КОПИРОВАНИЕ/ВСТАВКА)
  let keyHandlerActive = true
  term.attachCustomKeyEventHandler((event) => {
    if (!keyHandlerActive) return true
    if (event.type !== 'keydown') return true

    const key = event.key
    const withCtrl = event.ctrlKey || event.metaKey

    if (withCtrl && event.shiftKey && (key === 'C' || key === 'c')) {
      if (term.hasSelection()) {
        event.preventDefault()
        navigator.clipboard.writeText(term.getSelection())
        term.clearSelection()
        return false
      }
      return true
    }
    if (withCtrl && !event.shiftKey && key === 'Insert' && term.hasSelection()) {
      event.preventDefault()
      navigator.clipboard.writeText(term.getSelection())
      term.clearSelection()
      return false
    }
    if (withCtrl && !event.shiftKey && (key === 'C' || key === 'c') && term.hasSelection()) {
      event.preventDefault()
      navigator.clipboard.writeText(term.getSelection())
      term.clearSelection()
      return false
    }
    if ((withCtrl && event.shiftKey && (key === 'V' || key === 'v')) || (key === 'Insert' && event.shiftKey && !withCtrl)) {
      event.preventDefault()
      navigator.clipboard.readText().then(text => {
        if (text) {
          term.paste(text)
        }
      }).catch(() => {})
      return false
    }
    return true
  })

  // ПЕРЕХВАТ КОЛЕСА МЫШИ (ДЛЯ VIM И ДРУГИХ ALT-SCREEN ПРИЛОЖЕНИЙ)
  // ВАЖНО: Не удалять! xterm.js в веб-терминалах не умеет нативно двигать курсор
  // в Vim колесиком мыши. Мы перехватываем событие и эмулируем нажатия стрелок.
  term.attachCustomWheelEventHandler((event) => {
    if (!ws || ws.readyState !== WebSocket.OPEN) return true;

    // Проверяем, открыт ли Vim (альтернативный буфер)
    const isAltBuffer = term.buffer.active.type === "alternate";

    if (isAltBuffer) {
      event.preventDefault();
      event.stopPropagation();
      
      // Если крутим вверх (deltaY < 0) — шлем стрелку вверх (\x1b[A)
      // Если крутим вниз — шлем стрелку вниз (\x1b[B)
      const seq = event.deltaY < 0 ? '\x1b[A' : '\x1b[B';
      ws.send(seq);
      
      return false;
    }
    return true;
  });

  const onMessage = async (event: MessageEvent) => {
    if (typeof event.data === 'string') {
      if (event.data) term.write(event.data)
      return
    }
    try {
      if (event.data instanceof ArrayBuffer) {
        term.write(decoder.decode(new Uint8Array(event.data), { stream: true }))
        return
      }
      if (event.data instanceof Blob) {
        term.write(decoder.decode(new Uint8Array(await event.data.arrayBuffer()), { stream: true }))
      }
    } catch {
      term.writeln('[Failed to decode WS message]')
    }
  }

  ws.addEventListener('message', onMessage)

  return () => {
    keyHandlerActive = false
    dataDisposable?.dispose()
    resizeDisposable?.dispose()
    ws.removeEventListener('message', onMessage)
  }
}
