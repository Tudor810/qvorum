// View: one card of the home page: a title that opens the feature's page, then its content, loading or error line.
import { strings } from '@qvorum/shared'
import { useId, type ReactNode } from 'react'
import { Link } from 'react-router'

interface SummaryCardProps {
  title: string
  to: string
  loading: boolean
  error: string | null
  children: ReactNode
}

export function SummaryCard({ title, to, loading, error, children }: SummaryCardProps) {
  const titleId = useId()

  return (
    <section className="card stack" aria-labelledby={titleId}>
      <h3 id={titleId}>
        <Link to={to}>{title}</Link>
      </h3>
      {loading && (
        <p className="text-muted" role="status">
          {strings.common.loading}
        </p>
      )}
      {error && (
        <p className="alert alert-danger" role="alert">
          {error}
        </p>
      )}
      {!loading && !error && children}
    </section>
  )
}
