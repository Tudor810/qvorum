// ViewModel of the add / edit apartment form (POST /apartments, PUT /apartments/{id}).
import { errorMessage, type Apartment, type Staircase } from '@qvorum/shared'
import { useState } from 'react'
import { createApartmentRequest, updateApartmentRequest } from '../api/apartmentsApi'
import type { ApartmentErrors, ApartmentTexts, ApartmentValues, MeterValue } from '../types'
import { newMeter, serverErrors, toInput, toValues, validateApartment } from '../utils/apartment'

/** apartment: the one to edit; undefined to add a new one. */
export function useApartmentForm(apartment: Apartment | undefined, staircases: Staircase[]) {
  const [values, setValues] = useState<ApartmentValues>(() => toValues(apartment, staircases))
  const [errors, setErrors] = useState<ApartmentErrors>({})
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  /** How many times the form was refused, so the view can move to the first wrong field. */
  const [refusals, setRefusals] = useState(0)

  /** Shows the errors; true when there are any. */
  function refused(found: ApartmentErrors): boolean {
    setErrors(found)
    if (Object.keys(found).length === 0) return false
    setRefusals((n) => n + 1)
    return true
  }

  /** Resolves to the saved apartment, or null when something is wrong. */
  async function submit(): Promise<Apartment | null> {
    setError(null)
    if (refused(validateApartment(values))) return null

    setLoading(true)
    try {
      const input = toInput(values)
      return await (apartment ? updateApartmentRequest(apartment.id, input) : createApartmentRequest(input))
    } catch (err) {
      // 409: the number or a meter's serial number is already used.
      if (!refused(serverErrors(err, values))) setError(errorMessage(err))
      return null
    } finally {
      setLoading(false)
    }
  }

  return {
    values,
    errors,
    error,
    loading,
    refusals,
    /** Meters that were saved before and are gone from the form: they accept no more readings. */
    metersRemoved: !!apartment?.meters.some((m) => !values.meters.some((v) => v.id === m.id)),
    change: (name: keyof ApartmentTexts, value: string) => setValues((v) => ({ ...v, [name]: value })),
    changeStaircase: (staircaseId: number) => setValues((v) => ({ ...v, staircaseId })),
    addMeter: () => setValues((v) => ({ ...v, meters: [...v.meters, newMeter(v.meters)] })),
    changeMeter: (key: number, change: Partial<Pick<MeterValue, 'type' | 'serialNumber'>>) =>
      setValues((v) => ({ ...v, meters: v.meters.map((m) => (m.key === key ? { ...m, ...change } : m)) })),
    removeMeter: (key: number) => setValues((v) => ({ ...v, meters: v.meters.filter((m) => m.key !== key) })),
    submit,
  }
}
