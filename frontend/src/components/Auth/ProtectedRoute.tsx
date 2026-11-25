import type React from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { getAccessToken, getRefreshToken } from '../../utils/authStorage'
import { loginLinkFor } from '../../utils/appLinks'

export default function ProtectedRoute(): React.ReactElement {
  const location = useLocation()
  const token = getAccessToken()
  const refreshToken = getRefreshToken()

  if (!token && !refreshToken) {
    const target = `${location.pathname}${location.search}${location.hash}`
    return <Navigate to={loginLinkFor(target)} replace />
  }

  return <Outlet />
}
