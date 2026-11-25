import type React from 'react'
import { Navigate, Outlet } from 'react-router-dom'
import { hasAuthSession } from '../../utils/authStorage'

/** /login и /register — если сессия уже есть, сразу в кабинет. */
export default function GuestOnlyRoute(): React.ReactElement {
  if (hasAuthSession()) {
    return <Navigate to="/learning" replace />
  }
  return <Outlet />
}
