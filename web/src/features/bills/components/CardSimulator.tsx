// View: stands in for Stripe's card form while the app runs on mocks (client secrets starting with "mock_").
import { strings } from '@qvorum/shared'
import { useCardSimulator } from '../hooks/useCardSimulator'
import { LoadState } from './LoadState'

const t = strings.pay

interface CardSimulatorProps {
  clientSecret: string
  onDone: (cardError: string | null) => void
}

export function CardSimulator({ clientSecret, onDone }: CardSimulatorProps) {
  const { sending, error, answer } = useCardSimulator(clientSecret, onDone)

  return (
    <section className="card stack" aria-labelledby="simulator-title">
      <h3 id="simulator-title">{t.simulatorTitle}</h3>
      <p className="alert alert-info">{t.simulatorHint}</p>
      <LoadState loading={false} error={error} />
      <div className="row">
        <button type="button" className="btn btn-primary" disabled={sending} onClick={() => void answer('APPROVED')}>
          {t.simulatorApprove}
        </button>
        <button type="button" className="btn btn-danger" disabled={sending} onClick={() => void answer('DECLINED')}>
          {t.simulatorDecline}
        </button>
        <button type="button" className="btn btn-secondary" disabled={sending} onClick={() => onDone(null)}>
          {t.simulatorPending}
        </button>
      </div>
    </section>
  )
}
