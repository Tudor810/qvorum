// What the forms hold while the user types (strings only; converted before sending).

export interface StaircaseValue {
  /** For React lists: new rows have no id yet. */
  key: number
  /** null: a new staircase. */
  id: number | null
  name: string
}

export interface AssociationTexts {
  name: string
  address: string
  fiscalCode: string
  iban: string
  dueDay: string
  readingStartDay: string
  readingEndDay: string
  penaltyRate: string
  graceDays: string
  approvalThreshold: string
}

export interface AssociationValues extends AssociationTexts {
  staircases: StaircaseValue[]
}

export interface AdministratorValues {
  firstName: string
  lastName: string
  email: string
  phone: string
  password: string
  confirmPassword: string
}

export type FieldErrors<T> = Partial<Record<keyof T, string>>
