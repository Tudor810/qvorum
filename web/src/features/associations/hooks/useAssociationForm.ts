// ViewModel of the add / edit association form (POST /associations, PUT /associations/{id}).
import { errorMessage, type Association } from '@qvorum/shared'
import { useState } from 'react'
import { createAssociationRequest, updateAssociationRequest } from '../api/associationsApi'
import { pickErrors, serverFieldErrors, toInput, toUpdate } from '../utils/validation'
import { useAssociationFields } from './useAssociationFields'
import { useAssociations } from './useAssociations'

/** association: the one to edit; undefined to add a new one. */
export function useAssociationForm(association?: Association) {
  const { added, updated } = useAssociations()
  const fields = useAssociationFields(association)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [loading, setLoading] = useState(false)
  /** How many times the form was refused, so the view can move to the first wrong field. */
  const [refusals, setRefusals] = useState(0)

  /** Resolves to true when the association was saved. */
  async function submit(): Promise<boolean> {
    setError(null)
    setSaved(false)
    if (!fields.check()) {
      setRefusals((n) => n + 1)
      return false
    }

    setLoading(true)
    try {
      if (association) {
        const result = await updateAssociationRequest(association.id, toUpdate(fields.values))
        fields.reset(result)
        updated(result)
        setSaved(true)
      } else {
        added(await createAssociationRequest(toInput(fields.values)))
      }
      return true
    } catch (err) {
      const found = pickErrors(serverFieldErrors(err), fields.values)
      fields.setErrors(found)
      if (Object.keys(found).length > 0) setRefusals((n) => n + 1)
      else setError(errorMessage(err)) // 409: the fiscal code is used, or a removed staircase has apartments
      return false
    } finally {
      setLoading(false)
    }
  }

  return { fields, error, saved, loading, refusals, submit }
}
