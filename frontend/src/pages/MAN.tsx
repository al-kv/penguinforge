import type React from 'react'
import { useEffect } from 'react'
import { useOutletContext } from 'react-router-dom'
import type { LayoutOutletContext } from '../components/Layout/Layout'

export default function MAN(): React.ReactElement {
  const { setHeaderLeft } = useOutletContext<LayoutOutletContext>()

  useEffect(() => {
    setHeaderLeft(
      <div>
        <h1 className="page-title">MAN</h1>
        <p className="app-shell-subtitle max-w-2xl">Страница MAN</p>
      </div>
    )
    return () => setHeaderLeft(null)
  }, [setHeaderLeft])

  return (
    <div className="max-w-7xl">
      <div className="rounded-2xl landing-panel p-6">
        <div className="card-title">MAN</div>
        <div className="mt-2 text-sm text-[var(--text-secondary)]">Контент страницы будет здесь.</div>
      </div>
    </div>
  )
}
