// View: UC13 – the page around the forms: add a user (/admin/users/new) or edit one (/admin/users/:id/edit).
import { strings } from '@qvorum/shared'
import { Link, useParams } from 'react-router'
import { useUsers } from '../hooks/useUsers'
import { fullName } from '../utils/user'
import { UserCredentialsForm } from './UserCredentialsForm'
import { UserForm } from './UserForm'

const t = strings.users

export function UserFormPage() {
  const { id } = useParams()
  // The contract has no "one user" endpoint: the user comes from the list.
  const { hasAssociation, users, apartments, staircases, loading, error } = useUsers()
  const adding = id === undefined
  const user = users.find((u) => u.id === Number(id))
  const problem = !hasAssociation ? t.noAssociation : (error ?? (!adding && !loading && !user ? t.notFound : null))

  return (
    <section className="stack">
      <p>
        <Link to="/admin/users">← {t.backToList}</Link>
      </p>
      <h2>{adding ? t.addTitle : user ? t.editTitle(fullName(user)) : t.title}</h2>
      {loading && (
        <p className="text-muted" role="status">
          {strings.common.loading}
        </p>
      )}
      {problem && (
        <p className="alert alert-danger" role="alert">
          {problem}
        </p>
      )}
      {!loading && !problem && (
        <>
          <UserForm user={user} apartments={apartments} staircases={staircases} />
          {user && <UserCredentialsForm user={user} />}
        </>
      )}
    </section>
  )
}