// Placeholder for the resident's home page; the real content comes with the next features.
import { strings } from '@qvorum/shared'
import { useAuth } from '../../auth'

export function HomePage() {
  const { user } = useAuth()

  return (
    <section className="stack">
      <h2>{strings.residentNav.home}</h2>
      <div className="card stack">
        <p>
          {strings.dashboard.welcome}, {user?.firstName}!
        </p>
      </div>
    </section>
  )
}
