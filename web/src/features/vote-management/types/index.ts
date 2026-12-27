/** What the form holds while the administrator types. */
export interface VoteValues {
  title: string
  description: string
  options: string[]
  /** The value of <input type="datetime-local">, in the user's time zone: "2027-01-15T18:00", or ''. */
  deadline: string
  /** Text, as typed. */
  validationThreshold: string
}

/** options: one message per option, '' when that option is fine. */
export type VoteErrors = Partial<Record<Exclude<keyof VoteValues, 'options'>, string>> & { options?: string[] }
