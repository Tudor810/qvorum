// What the apartment form holds while the user types (strings; converted before sending).
import type { MeterType } from '@qvorum/shared'

export interface ApartmentTexts {
  number: string
  floor: string
  area: string
  /** In percent; the API uses a fraction (2.34% = 0.0234). */
  share: string
}

export interface MeterValue {
  /** For React lists: new meters have no id yet. */
  key: number
  /** null: a new meter. */
  id: number | null
  type: MeterType
  serialNumber: string
}

export interface ApartmentValues extends ApartmentTexts {
  staircaseId: number
  meters: MeterValue[]
}

export interface ApartmentErrors extends Partial<Record<keyof ApartmentTexts, string>> {
  /** Per meter key. */
  meters?: Record<number, string>
}
