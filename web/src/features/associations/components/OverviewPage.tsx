// View: the administrator's home page – the selected association and its settings.
import { formatMoney, strings } from '@qvorum/shared'
import { Link } from 'react-router'
import { useAssociations } from '../hooks/useAssociations'

const t = strings.associations

export function OverviewPage() {
  const { selected } = useAssociations()

  if (!selected) {
    return (
      <section className="stack">
        <h2>{strings.adminNav.overview}</h2>
        <p className="text-muted">{t.empty}</p>
        <div className="row">
          <Link to="/admin/associations/new" className="btn btn-primary">
            {t.add}
          </Link>
        </div>
      </section>
    )
  }

  const rows = [
    [t.address, selected.address],
    [t.fiscalCode, selected.fiscalCode],
    [t.iban, selected.iban],
    [t.staircases, selected.staircases.map((s) => s.name).join(', ')],
    [t.dueDay, t.dueDayValue(selected.dueDay)],
    [t.readingPeriod, t.readingPeriodValue(selected.readingStartDay, selected.readingEndDay)],
    [t.penaltyRate, t.penaltyValue(selected.penaltyRate, selected.graceDays)],
    [t.approvalThreshold, formatMoney(selected.approvalThreshold)],
  ]
  return (
    <section className="stack">
      <h2>{selected.name}</h2>
      <div className="card stack">
        <dl className="details">
          {rows.map(([name, value]) => (
            <Pair key={name} name={name} value={value} />
          ))}
        </dl>
        <div className="row">
          <Link to={`/admin/associations/${selected.id}/edit`} className="btn btn-secondary btn-sm">
            {t.editTitle}
          </Link>
        </div>
      </div>
    </section>
  )
}

function Pair({ name, value }: { name: string; value: string }) {
  return (
    <>
      <dt>{name}</dt>
      <dd>{value}</dd>
    </>
  )
}
