/** Есть ли в вводе пользователя осмысленные символы (не только Enter/Tab/пробелы). */
export function isMeaningfulTerminalInput(data: string): boolean {
  const plain = data
    .replace(/\x1b\[[0-9;?]*[ -/]*[@-~]/g, '')
    .replace(/[\u0000-\u001f\u007f-\u009f]/g, '')
  return plain.trim().length > 0
}

export const SANDBOX_CHECK_NEED_INPUT_MSG =
  'Сначала выполните задание в терминале — введите команды, затем нажмите «Проверить».'

/** Подсказка по копированию/вставке в sandbox-терминале. */
export const SANDBOX_TERMINAL_CLIPBOARD_HINT =
  'Копировать: выделите текст → Ctrl+Shift+C или Ctrl+C. Вставить: Ctrl+V, Ctrl+Shift+V или Shift+Insert.'
