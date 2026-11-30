import type React from 'react'
import { memo } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

type Props = {
  text?: string | null
  fallbackTitle?: string
}

function TaskDescriptionInner({ text, fallbackTitle }: Props): React.ReactElement {
  // Если текста нет, показываем просто заголовок (как было раньше)
  if (!text) {
    return fallbackTitle ? (
      <h4 className="mb-2 font-semibold text-[var(--text-primary)]">{fallbackTitle}</h4>
    ) : (
      <></>
    )
  }

  return (
    <div className="text-sm leading-relaxed text-[var(--text-secondary)] select-text" style={{ userSelect: 'text' }}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        // Здесь мы говорим библиотеке, какие Tailwind-классы применять к элементам
        components={{
          h1: ({node, ...props}) => <h4 className="mb-2 mt-3 font-semibold text-[var(--text-primary)]" {...props} />,
          h2: ({node, ...props}) => <h4 className="mb-2 mt-3 font-semibold text-[var(--text-primary)]" {...props} />,
          h3: ({node, ...props}) => <h4 className="mb-2 mt-3 font-semibold text-[var(--text-primary)]" {...props} />,
          p: ({node, ...props}) => <p className="mb-2 last:mb-0 whitespace-pre-wrap" {...props} />,
          ol: ({node, ...props}) => <ol className="ml-5 mb-2 list-decimal space-y-1.5" {...props} />,
          ul: ({node, ...props}) => <ul className="ml-5 mb-2 list-disc space-y-1.5" {...props} />,
          li: ({node, ...props}) => <li {...props} />,
          a: ({node, ...props}) => <a className="text-[var(--icon-accent)] hover:underline" target="_blank" rel="noopener noreferrer" {...props} />,
          strong: ({node, ...props}) => <strong className="font-semibold text-[var(--text-primary)]" {...props} />,
          code: ({node, ...props}) => <code className="bg-white/10 rounded px-1.5 py-0.5 text-xs font-mono" {...props} />,
          hr: () => <hr className="my-3 border-[var(--glass-border)]" />
        }}
      >
        {text}
      </ReactMarkdown>
    </div>
  )
}

export default memo(TaskDescriptionInner)
