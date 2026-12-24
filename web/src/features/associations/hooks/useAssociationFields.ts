// ViewModel of the association's fields, used by the registration form and by the add / edit form.
import type { Association } from '@qvorum/shared'
import { useState } from 'react'
import type { AssociationTexts, AssociationValues, FieldErrors } from '../types'
import { staircaseValue, toValues, validateAssociation } from '../utils/validation'

export function useAssociationFields(initial?: Association) {
  const [values, setValues] = useState<AssociationValues>(() => toValues(initial))
  const [errors, setErrors] = useState<FieldErrors<AssociationValues>>({})

  return {
    values,
    errors,
    setErrors,
    change: (name: keyof AssociationTexts, value: string) => setValues((v) => ({ ...v, [name]: value })),
    renameStaircase: (key: number, name: string) =>
      setValues((v) => ({ ...v, staircases: v.staircases.map((s) => (s.key === key ? { ...s, name } : s)) })),
    addStaircase: () => setValues((v) => ({ ...v, staircases: [...v.staircases, staircaseValue()] })),
    removeStaircase: (key: number) =>
      setValues((v) => ({ ...v, staircases: v.staircases.filter((s) => s.key !== key) })),
    /** Shows the errors; true when there are none. */
    check: () => {
      const found = validateAssociation(values)
      setErrors(found)
      return Object.keys(found).length === 0
    },
    /** Shows the saved association, with the ids of the new staircases. */
    reset: (association: Association) => setValues(toValues(association)),
  }
}

export type AssociationFieldsModel = ReturnType<typeof useAssociationFields>
