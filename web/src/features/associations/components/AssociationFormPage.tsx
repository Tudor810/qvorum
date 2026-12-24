// View: UC11 – add an association (/admin/associations/new) or edit one (/admin/associations/:id/edit).
import { strings, type Association } from '@qvorum/shared'
import { Link, useNavigate, useParams } from 'react-router'
import { useAssociationForm } from '../hooks/useAssociationForm'
import { useAssociations } from '../hooks/useAssociations'
import { useFocusFirstError } from '../../../hooks/useFocusFirstError'
import { AssociationFields } from './AssociationFields'

const t = strings.associations

export function AssociationFormPage() {
  const { id } = useParams()
  const { associations } = useAssociations()
  const association = associations.find((a) => a.id === Number(id))

  return (
    <section className="stack">
      <p>
        <Link to="/admin/associations">← {t.backToList}</Link>
      </p>
      <h2>{id === undefined ? t.addTitle : t.editTitle}</h2>
      {id !== undefined && !association ? (
        <p className="alert alert-danger" role="alert">
          {t.notFound}
        </p>
      ) : (
        <AssociationForm key={id ?? 'new'} association={association} />
      )}
    </section>
  )
}

function AssociationForm({ association }: { association?: Association }) {
  const navigate = useNavigate()
  const { fields, error, saved, loading, refusals, submit } = useAssociationForm(association)
  const form = useFocusFirstError(refusals)

  return (
    <form
      ref={form}
      className="card stack"
      noValidate
      onSubmit={async (e) => {
        e.preventDefault()
        // A new association becomes the selected one: show its home page.
        if ((await submit()) && !association) navigate('/admin')
      }}
    >
      <AssociationFields model={fields} />
      {error && (
        <p className="alert alert-danger" role="alert">
          {error}
        </p>
      )}
      {saved && (
        <p className="alert alert-success" role="status">
          {t.saved}
        </p>
      )}
      <div className="row">
        <button type="submit" className="btn btn-primary" disabled={loading}>
          {association ? strings.common.save : t.add}
        </button>
      </div>
    </form>
  )
}
