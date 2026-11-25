import type React from 'react'
import { createContext, useContext } from 'react'

type LayoutContextValue = {
  inHeaderExpanded: boolean
}

const LayoutContext = createContext<LayoutContextValue>({ inHeaderExpanded: false })

export function LayoutContextProvider({
  value,
  children,
}: {
  value: LayoutContextValue
  children: React.ReactNode
}): React.ReactElement {
  return <LayoutContext.Provider value={value}>{children}</LayoutContext.Provider>
}

export function useLayoutContext(): LayoutContextValue {
  return useContext(LayoutContext)
}
