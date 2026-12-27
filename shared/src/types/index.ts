// Entities are added once the ERD is agreed with the server.
import type { AnnouncementType, IssueCategory, IssueStatus, Role } from '../constants'

export type Id = number

/** ISO calendar date, e.g. "2026-10-19". */
export type IsoDate = string

/** Amount in bani (1 RON = 100 bani), stored as an integer to avoid rounding errors. */
export type Money = number

export interface User {
  id: Id
  firstName: string
  lastName: string
  email: string
  phone: string | null
  roles: Role[]
  /** null for administrators */
  associationId: Id | null
  /** null for administrators */
  apartmentId: Id | null
  /** true until the temporary password is changed */
  mustChangePassword: boolean
}

/** Error body of every failed request (docs/api-contract.md, section 1.6). */
export interface ApiErrorBody {
  message: string
  /** Only on 400: which fields are wrong, e.g. { email: "Enter a valid email address." } */
  fields?: Record<string, string>
}

export interface AuthResponse {
  token: string
  user: User
}

// UC2 – Manage own profile

/** PUT /me: the details a user may edit themselves. The phone is required: login changes are also announced by SMS. */
export interface ProfileInput {
  firstName: string
  lastName: string
  phone: string
}

/** PUT /me/credentials: send the current password and at least one of the new values; the other is null. */
export interface CredentialsInput {
  currentPassword: string
  newEmail: string | null
  newPassword: string | null
}

// ---------- Associations, apartments and meters (UC11, UC12) ----------

export interface Staircase {
  id: Id
  name: string
}

export interface Association {
  id: Id
  name: string
  address: string
  fiscalCode: string
  iban: string
  /** Day of the month the bill is due, 1-28. */
  dueDay: number
  /** Meter readings are accepted from this day... */
  readingStartDay: number
  /** ...until this day of the month. */
  readingEndDay: number
  /** Percent per day late, e.g. 0.2. */
  penaltyRate: number
  graceDays: number
  /** Invoices above it need the president's approval. */
  approvalThreshold: Money
  staircases: Staircase[]
}

export type MeterType = 'COLD_WATER' | 'HOT_WATER' | 'GAS'

export interface MeterReading {
  id: Id
  meterId: Id
  /** "2026-10" */
  month: string
  value: number
  consumption: number
  photoUrl: string
  submittedAt: string
}

export interface Meter {
  id: Id
  type: MeterType
  serialNumber: string
  lastReading: MeterReading | null
}

export interface Apartment {
  id: Id
  staircaseId: Id
  number: string
  floor: number
  /** m² */
  area: number
  /** Cotă-parte, e.g. 0.0234. */
  share: number
  /** Current declaration. */
  occupants: number
  meters: Meter[]
  /** Name on the apartment's account, if it has one. */
  residentName: string | null
}

/** Body of POST /apartments and PUT /apartments/{id}. On PUT, meters without an id are new; missing meters are removed. */
export interface ApartmentInput {
  staircaseId: Id
  number: string
  floor: number
  area: number
  share: number
  meters: { id: Id | null; type: MeterType; serialNumber: string }[]
}

// UC3 – View notice board and confirm reading

export interface Announcement {
  id: Id
  title: string
  content: string
  type: AnnouncementType
  /** When the work or change happens, if it has a date (e.g. the day the water is shut off). */
  eventDate: IsoDate | null
  /** Date and time, ISO 8601 in UTC. */
  publishedAt: string
  /** Whether the calling resident confirmed reading it. */
  read: boolean
  /** How many residents confirmed reading it (for the administrator and the president). */
  readCount: number
}

// UC10 – Report an issue and track its status

export interface ServiceCompany {
  id: Id
  name: string
  /** The kind of work the company does. */
  domain: IssueCategory
  email: string
  phone: string
}

export interface IssueStatusChange {
  status: IssueStatus
  comment: string | null
  /** Date and time, ISO 8601 in UTC. */
  changedAt: string
}

export interface IssueReport {
  id: Id
  apartmentNumber: string
  category: IssueCategory
  description: string
  photoUrl: string | null
  status: IssueStatus
  /** The company the administrator assigned (UC17), once the issue is in progress. */
  serviceCompany: ServiceCompany | null
  createdAt: string
  /** Every status the issue went through, oldest first. */
  history: IssueStatusChange[]
}

/**
 * A file to upload: the browser's File, or on the phone the File of expo-file-system. Not React Native's
 * { uri, name, type } object: Expo's fetch refuses it.
 */
export type UploadFile = Blob

/** POST /issues */
export interface IssueInput {
  category: IssueCategory
  description: string
  photo: UploadFile | null
}

// UC6 – Declare number of occupants

export interface OccupancyDeclaration {
  apartmentId: Id
  occupants: number
  /** The first day of the month the number applies from, e.g. "2027-01-01". */
  validFrom: IsoDate
  /** When it was declared, ISO 8601 in UTC. */
  declaredAt: string
}

/** PUT /apartments/{id}/occupancy */
export interface OccupancyInput {
  occupants: number
  /** Must be the first day of a month. */
  validFrom: IsoDate
}

// UC5 – Submit meter readings

/** POST /meters/{id}/readings: the value shown on the meter and a photo of it (both required). */
export interface ReadingInput {
  value: number
  photo: UploadFile
}

// UC7 – View maintenance bill, payment history and receipts

export type SplitMethod = 'CONSUMPTION' | 'OCCUPANTS' | 'SHARE'
export type BillItemStatus = 'UNPAID' | 'PAID'

/** One expense on an apartment's bill. */
export interface BillLine {
  category: string
  splitMethod: SplitMethod
  amount: Money
}

/** One apartment's part of a monthly bill. */
export interface BillItem {
  id: Id
  billId: Id
  /** "2026-10" */
  month: string
  apartmentId: Id
  apartmentNumber: string
  lines: BillLine[]
  /** Unpaid amounts from previous months. */
  arrears: Money
  penalties: Money
  total: Money
  dueDate: IsoDate
  status: BillItemStatus
}

export type PaymentMethod = 'CARD' | 'CASH'
export type PaymentStatus = 'PENDING' | 'SUCCEEDED' | 'FAILED'

export interface Payment {
  id: Id
  billItemId: Id
  /** The bill's month, "2026-10". */
  month: string
  amount: Money
  method: PaymentMethod
  status: PaymentStatus
  /** Set when the payment succeeds. */
  receiptNumber: string | null
  paidAt: string | null
}

export interface Receipt {
  receiptNumber: string
  associationName: string
  fiscalCode: string
  apartmentNumber: string
  payerName: string
  month: string
  amount: Money
  method: PaymentMethod
  paidAt: string
}

// UC8 – Pay maintenance online

/** 201 of POST /payments/online: what the Stripe SDK needs to charge the card. */
export interface OnlinePayment {
  paymentId: Id
  /** Stripe's secret for this one payment; the card details go to Stripe with it, never to our server. */
  clientSecret: string
  amount: Money
}

// UC9 – Take part in votes

/** CLOSED: voting is over, the president has not decided yet (UC22). */
export type VoteStatus = 'ACTIVE' | 'CLOSED' | 'APPROVED' | 'REJECTED'

export interface Vote {
  id: Id
  title: string
  description: string
  options: { id: Id; text: string }[]
  /** ISO 8601 in UTC. */
  deadline: string
  /** Minimum turnout, in percent. */
  validationThreshold: number
  status: VoteStatus
  /** The option the resident's apartment voted for, if any. */
  myOptionId: Id | null
}

export interface VoteResults {
  voteId: Id
  /** Apartments that can vote. */
  eligible: number
  ballots: number
  /** Percent. */
  turnout: number
  thresholdMet: boolean
  options: { id: Id; text: string; ballots: number; percent: number }[]
  status: VoteStatus
}

// UC4 – View notifications

export type NotificationType =
  | 'DUE_DATE'
  | 'NEW_VOTE'
  | 'NEW_ANNOUNCEMENT'
  | 'ISSUE_UPDATE'
  | 'APPROVAL_RESULT'
  | 'DEADLINE'

/** `Notification` in the contract; renamed because browsers have a global type with that name. */
export interface AppNotification {
  id: Id
  type: NotificationType
  title: string
  message: string
  /** Id of the announcement, vote, issue, bill... it is about. */
  referenceId: Id | null
  createdAt: string
  read: boolean
}

// UC11 – Register administrator account and add associations

/** POST /associations, and the association part of POST /auth/register. */
export interface AssociationInput extends Omit<Association, 'id' | 'staircases'> {
  /** The names of the staircases. */
  staircases: string[]
}

/** PUT /associations/{id}: staircases without an id are new; missing ones are removed. */
export interface AssociationUpdate extends Omit<Association, 'id' | 'staircases'> {
  staircases: { id: Id | null; name: string }[]
}

export interface AdministratorInput {
  firstName: string
  lastName: string
  email: string
  phone: string
  password: string
}

/** POST /auth/register: a new administrator with their first association. */
export interface RegisterInput {
  administrator: AdministratorInput
  association: AssociationInput
}

// UC13 – Manage user accounts

/** The accounts an administrator can create. */
export type AccountRole = Exclude<Role, 'ADMINISTRATOR'>

/** PUT /users/{id}. The email changes through /credentials; the role never changes. */
export interface UserUpdate {
  firstName: string
  lastName: string
  phone: string
  /** Only the president may have none. */
  apartmentId: Id | null
}

/** POST /users */
export interface UserInput extends UserUpdate {
  email: string
  role: AccountRole
}

/** PUT /users/{id}/credentials: a new email, a new temporary password, or both. */
export interface UserCredentialsInput {
  newEmail: string | null
  resetPassword: boolean
}

// UC14 – Manage announcements

/** POST /announcements */
export interface AnnouncementInput {
  title: string
  content: string
  type: AnnouncementType
  eventDate: IsoDate | null
}

/** PUT /announcements/{id} */
export interface AnnouncementUpdate extends AnnouncementInput {
  /** true: forget the read confirmations and notify the residents again. false: a small fix, nobody is told. */
  askToConfirmAgain: boolean
}

/** GET /announcements/{id}/reads: only the residents who confirmed. */
export interface AnnouncementReads {
  totalResidents: number
  reads: { userId: Id; name: string; apartmentNumber: string | null; readAt: string }[]
}

// UC15 – Create votes and view results

/** POST /votes */
export interface VoteInput {
  title: string
  description: string
  /** At least 2, all different. */
  options: string[]
  /** ISO 8601 in UTC, in the future. */
  deadline: string
  /** Minimum turnout, a whole percent from 1 to 100. */
  validationThreshold: number
}

// UC17 – Manage issue reports

/** GET /issues: undefined means all. */
export interface IssueFilter {
  status?: IssueStatus
  category?: IssueCategory
}

/** PUT /issues/{id}/assignment */
export interface AssignmentInput {
  serviceCompanyId: Id
  note: string | null
}

/** PUT /issues/{id}/status */
export interface IssueStatusInput {
  status: IssueStatus
  comment: string | null
}

/** POST /service-companies, PUT /service-companies/{id} */
export type ServiceCompanyInput = Omit<ServiceCompany, 'id'>

// UC16 – Enter invoices and generate maintenance bill

/** Only VALID invoices are split into the bill. */
export type InvoiceStatus = 'VALID' | 'PENDING_APPROVAL' | 'REJECTED'

export interface Invoice {
  id: Id
  supplier: string
  number: string
  issueDate: IsoDate
  /** The bill it goes into, "2026-10". */
  month: string
  /** For a split by CONSUMPTION: one of CONSUMPTION_CATEGORIES. */
  category: string
  amount: Money
  splitMethod: SplitMethod
  status: InvoiceStatus
}

/** POST /invoices, PUT /invoices/{id} */
export type InvoiceInput = Omit<Invoice, 'id' | 'status'>

export type BillStatus = 'DRAFT' | 'PUBLISHED'

/** The building's bill for one month, with one item per apartment. */
export interface MaintenanceBill {
  id: Id
  month: string
  status: BillStatus
  dueDate: IsoDate
  publishedAt: string | null
  items: BillItem[]
}

// UC22 – Approve expenses above the threshold and vote results

export type ApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED'

interface ApprovalRequestBase {
  id: Id
  status: ApprovalStatus
  /** Always set when rejected. */
  reason: string | null
  createdAt: string
  decidedAt: string | null
}

/** What the president decides on: an invoice above the threshold, or the result of a closed vote. */
export type ApprovalRequest = ApprovalRequestBase &
  (
    | { type: 'EXPENSE'; invoice: Invoice; voteResults: null }
    | { type: 'VOTE_RESULT'; invoice: null; voteResults: VoteResults }
  )

/** PUT /approvals/{id} */
export interface DecisionInput {
  decision: 'APPROVED' | 'REJECTED'
  /** Required when rejecting. */
  reason: string | null
}

// UC19 – View arrears, calculate penalties and record cash payments

/** An apartment with published bills that were late and unpaid at the chosen date. */
export interface ArrearsRow {
  apartmentId: Id
  apartmentNumber: string
  residentName: string | null
  amountDue: Money
  /** Of the oldest unpaid bill. */
  daysLate: number
  penalties: Money
  total: Money
}

/** POST /payments/cash */
export interface CashPaymentInput {
  billItemId: Id
  /** ISO 8601 in UTC. */
  paidAt: string
}

// UC20 – View statistics. Every month of the period is in the answer, with 0 when it has no data.

export interface MonthConsumption {
  /** "2026-10" */
  month: string
  value: number
  /** "m³" */
  unit: string
}

export interface CategoryExpense {
  category: string
  amount: Money
  /** Of all expenses in the period; rounded, so they can add up to 99.9 or 100.1. */
  percent: number
}

/** Money counts in the month it was billed for, not in the month it was paid. */
export interface MonthCollection {
  month: string
  collected: Money
  outstanding: Money
}

// UC18 – Manage administrative deadline calendar

export const DEADLINE_TYPES = ['INSPECTION', 'CONTRACT', 'PAYMENT', 'OTHER'] as const
export type DeadlineType = (typeof DEADLINE_TYPES)[number]

export interface Deadline {
  id: Id
  title: string
  description: string | null
  /** "2026-12-28" */
  dueDate: IsoDate
  type: DeadlineType
  /** The administrator is notified this many days before; 0: on the day itself. */
  remindDaysBefore: number
}

export type DeadlineInput = Omit<Deadline, 'id'>

// ---------- Forms ----------

/** The message under each field that is wrong. */
export type FieldErrors<T> = Partial<Record<keyof T, string>>
