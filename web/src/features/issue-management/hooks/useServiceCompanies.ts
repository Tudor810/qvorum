// ViewModel of the service companies: loads them, deletes one, and keeps the list up to date after saving.
import { errorMessage, strings, type ServiceCompany } from '@qvorum/shared'
import { useEffect, useState } from 'react'
import { companiesRequest, deleteCompanyRequest } from '../api/issueManagementApi'

const t = strings.issueManagement

const byName = (a: ServiceCompany, b: ServiceCompany) => a.name.localeCompare(b.name)

export function useServiceCompanies() {
  /** null: still loading. */
  const [result, setResult] = useState<{ companies: ServiceCompany[]; error: string | null } | null>(null)
  /** The company in the form; 'new' for an empty form, null when the form is closed. */
  const [editing, setEditing] = useState<ServiceCompany | 'new' | null>(null)
  const [deletingId, setDeletingId] = useState<number | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  /** What was just done. */
  const [done, setDone] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    companiesRequest()
      .then((companies) => {
        if (!cancelled) setResult({ companies, error: null })
      })
      .catch((err) => {
        if (!cancelled) setResult({ companies: [], error: errorMessage(err) })
      })
    return () => {
      cancelled = true
    }
  }, [])

  const update = (change: (companies: ServiceCompany[]) => ServiceCompany[]) =>
    setResult((r) => r && { ...r, companies: change(r.companies) })

  function edit(company: ServiceCompany | 'new' | null) {
    setEditing(company)
    setDone(null)
    setDeleteError(null)
  }

  function saved(company: ServiceCompany) {
    update((companies) => [...companies.filter((c) => c.id !== company.id), company].sort(byName))
    setEditing(null)
    setDone(t.companySaved(company.name))
  }

  async function remove(company: ServiceCompany) {
    setDeletingId(company.id)
    setDeleteError(null)
    setDone(null)
    try {
      await deleteCompanyRequest(company.id)
      update((companies) => companies.filter((c) => c.id !== company.id))
      setEditing((current) => (current !== 'new' && current?.id === company.id ? null : current))
      setDone(t.companyDeleted(company.name))
    } catch (err) {
      setDeleteError(errorMessage(err)) // 409: it has issues in progress
    } finally {
      setDeletingId(null)
    }
  }

  return {
    companies: result?.companies ?? [],
    loading: !result,
    error: result?.error ?? null,
    editing,
    deletingId,
    deleteError,
    done,
    edit,
    saved,
    remove,
  }
}
