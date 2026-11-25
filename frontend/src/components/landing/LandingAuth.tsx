import type React from 'react'
import { createContext, useContext } from 'react'
import { Link, type LinkProps } from 'react-router-dom'
import { resolveAppHref } from '../../utils/appLinks'

const LandingAuthContext = createContext(false)

export function LandingAuthProvider({
  authenticated,
  children,
}: {
  authenticated: boolean
  children: React.ReactNode
}): React.ReactElement {
  return <LandingAuthContext.Provider value={authenticated}>{children}</LandingAuthContext.Provider>
}

export function useLandingLink(appPath: string): string {
  const authenticated = useContext(LandingAuthContext)
  return resolveAppHref(appPath, authenticated)
}

type LandingAppLinkProps = Omit<LinkProps, 'to'> & { to: string }

export function LandingAppLink({ to, ...props }: LandingAppLinkProps): React.ReactElement {
  const href = useLandingLink(to)
  return <Link to={href} {...props} />
}
