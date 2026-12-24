// View: UC11 – the page the activation email links to: /verify-email?token=…
import { strings } from '@qvorum/shared'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { useVerifyEmail } from '../hooks/useVerifyEmail'

const t = strings.register

export function VerifyEmailPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  // "/" sends the user to their home page. replace: the link works only once, so Back must not return to it.
  const { error } = useVerifyEmail(searchParams.get('token'), () => navigate('/', { replace: true }))

  if (!error) {
    return (
      <p className="card" role="status">
        {t.verifying}
      </p>
    )
  }
  return (
    <section className="card stack">
      <h2>{t.verifyFailed}</h2>
      <p className="alert alert-danger" role="alert">
        {error}
      </p>
      <p>
        <Link to="/login">{t.backToLogin}</Link>
      </p>
    </section>
  )
}
