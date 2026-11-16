import { Outlet } from 'react-router'

// Centers the auth pages (login, change password) horizontally and vertically.
export function AuthLayout() {
  return (
    <main className="auth-layout">
      <div className="auth-layout-content stack">
        <Outlet />
      </div>
    </main>
  )
}
