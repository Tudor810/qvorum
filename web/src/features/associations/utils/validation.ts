// The forms' rules, checked before anything is sent (the server checks them again).
import {
  ApiError,
  compactCode,
  isEmail,
  isFiscalCode,
  isIban,
  isPhone,
  isStrongPassword,
  MAX_PENALTY_RATE,
  parseMoney,
  strings,
  type AdministratorInput,
  type ApiErrorBody,
  type Association,
  type AssociationInput,
  type AssociationUpdate,
} from '@qvorum/shared'
import type { AdministratorValues, AssociationValues, FieldErrors, StaircaseValue } from '../types'

const t = strings.associations

let nextKey = 1
export const staircaseValue = (id: number | null = null, name = ''): StaircaseValue => ({ key: nextKey++, id, name })

/** The form for an existing association, or a new one with the usual settings filled in. */
export function toValues(association?: Association): AssociationValues {
  if (!association) {
    return {
      name: '',
      address: '',
      fiscalCode: '',
      iban: '',
      dueDay: '20',
      readingStartDay: '1',
      readingEndDay: '5',
      penaltyRate: '0.2',
      graceDays: '30',
      approvalThreshold: '5000',
      staircases: [staircaseValue()],
    }
  }
  return {
    name: association.name,
    address: association.address,
    fiscalCode: association.fiscalCode,
    iban: association.iban,
    dueDay: String(association.dueDay),
    readingStartDay: String(association.readingStartDay),
    readingEndDay: String(association.readingEndDay),
    penaltyRate: String(association.penaltyRate),
    graceDays: String(association.graceDays),
    approvalThreshold: String(association.approvalThreshold / 100),
    staircases: association.staircases.map((s) => staircaseValue(s.id, s.name)),
  }
}

/** A whole number, or NaN. */
const whole = (text: string) => (/^\d+$/.test(text.trim()) ? Number(text) : NaN)
const isDay = (text: string, last: number) => whole(text) >= 1 && whole(text) <= last
/** "0.2" or "0,2", at most 3 decimals; otherwise NaN. */
const rate = (text: string) => (/^\d+([.,]\d{1,3})?$/.test(text.trim()) ? Number(text.replace(',', '.')) : NaN)

export function validateAssociation(values: AssociationValues): FieldErrors<AssociationValues> {
  const errors: FieldErrors<AssociationValues> = {}
  if (!values.name.trim()) errors.name = t.nameRequired
  if (!values.address.trim()) errors.address = t.addressRequired
  if (!isFiscalCode(values.fiscalCode)) errors.fiscalCode = t.fiscalCodeInvalid
  if (!isIban(values.iban)) errors.iban = t.ibanInvalid

  const names = values.staircases.map((s) => s.name.trim().toLowerCase())
  if (names.length === 0 || names.some((n) => !n)) errors.staircases = t.staircaseRequired
  else if (new Set(names).size < names.length) errors.staircases = t.staircaseDuplicate

  if (!isDay(values.dueDay, 28)) errors.dueDay = t.dueDayInvalid
  if (!isDay(values.readingStartDay, 31)) errors.readingStartDay = t.dayInvalid
  if (!isDay(values.readingEndDay, 31)) errors.readingEndDay = t.dayInvalid
  else if (whole(values.readingEndDay) < whole(values.readingStartDay)) errors.readingEndDay = t.readingEndBeforeStart
  if (!(rate(values.penaltyRate) <= MAX_PENALTY_RATE)) errors.penaltyRate = t.penaltyInvalid
  if (Number.isNaN(whole(values.graceDays))) errors.graceDays = t.graceDaysInvalid
  if (parseMoney(values.approvalThreshold) === null) errors.approvalThreshold = t.thresholdInvalid
  return errors
}

/** PUT body. Call only with values that passed validateAssociation. */
export function toUpdate(values: AssociationValues): AssociationUpdate {
  return {
    name: values.name.trim(),
    address: values.address.trim(),
    fiscalCode: compactCode(values.fiscalCode),
    iban: compactCode(values.iban),
    dueDay: whole(values.dueDay),
    readingStartDay: whole(values.readingStartDay),
    readingEndDay: whole(values.readingEndDay),
    penaltyRate: rate(values.penaltyRate),
    graceDays: whole(values.graceDays),
    approvalThreshold: parseMoney(values.approvalThreshold) ?? 0,
    staircases: values.staircases.map(({ id, name }) => ({ id, name: name.trim() })),
  }
}

/** POST body: a new association has only staircase names. */
export function toInput(values: AssociationValues): AssociationInput {
  const update = toUpdate(values)
  return { ...update, staircases: update.staircases.map((s) => s.name) }
}

export function validateAdministrator(values: AdministratorValues): FieldErrors<AdministratorValues> {
  const p = strings.profile
  const errors: FieldErrors<AdministratorValues> = {}
  if (!values.firstName.trim()) errors.firstName = p.firstNameRequired
  if (!values.lastName.trim()) errors.lastName = p.lastNameRequired
  if (!isEmail(values.email.trim())) errors.email = p.emailInvalid
  if (!values.phone.trim()) errors.phone = strings.register.phoneRequired
  else if (!isPhone(values.phone.trim())) errors.phone = p.phoneInvalid
  if (!isStrongPassword(values.password)) errors.password = p.passwordWeak
  if (values.confirmPassword !== values.password) errors.confirmPassword = p.passwordMismatch
  return errors
}

export function toAdministratorInput(values: AdministratorValues): AdministratorInput {
  return {
    firstName: values.firstName.trim(),
    lastName: values.lastName.trim(),
    email: values.email.trim(),
    phone: values.phone.trim(),
    password: values.password,
  }
}

/**
 * The per-field messages of a 400. The register body is nested, so the server may name its fields
 * "association.iban" or "staircases[0].name"; the forms know them as "iban" and "staircases".
 */
export function serverFieldErrors(err: unknown): Record<string, string> {
  if (!(err instanceof ApiError) || err.status !== 400) return {}
  const fields = (err.body as Partial<ApiErrorBody> | undefined)?.fields ?? {}
  return Object.fromEntries(
    Object.entries(fields).map(([name, message]) => [
      name.replace(/^(administrator|association)\./, '').replace(/^staircases.*/, 'staircases'),
      message,
    ]),
  )
}

/** Only the messages of the fields a form has. */
export function pickErrors<T extends object>(fields: Record<string, string>, form: T): FieldErrors<T> {
  return Object.fromEntries(Object.entries(fields).filter(([name]) => name in form)) as FieldErrors<T>
}
