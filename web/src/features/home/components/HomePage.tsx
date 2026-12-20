// Placeholder for the dashboard; the real content comes with the next features.
import { strings } from '@qvorum/shared'
import { useAuth } from '../../auth'

export function DashboardPage() {
  const { user } = useAuth()

  return (
    <section className="stack">
      <h2>{strings.dashboard.title}</h2>
      <div className="card stack">
        <p>
          {strings.dashboard.welcome}, {user?.firstName}!
        </p>
        <div className="row">
          {user?.roles.map((role) => (
            <span key={role} className="badge badge-brand">
              {role.toLowerCase()}
            </span>
          ))}
        </div>
      </div>
    </section>
  )
}
