// What the two profile forms hold while the user types (strings only; converted before sending).

export interface DetailsValues {
  firstName: string
  lastName: string
  phone: string
}

export interface CredentialsValues {
  currentPassword: string
  newEmail: string
  newPassword: string
  confirmPassword: string
}

export type FieldErrors<T> = Partial<Record<keyof T, string>>
