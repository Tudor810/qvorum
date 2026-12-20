// One labelled input with its hint or error, wired for screen readers (aria-invalid, aria-describedby).
import { useId, type ChangeEvent, type InputHTMLAttributes } from 'react'
import { PasswordInput } from '../../../components/PasswordInput'

interface FormFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> {
  label: string
  value: string
  onChange: (value: string) => void
  error?: string
  hint?: string
}

export function FormField({ label, value, onChange, error, hint, type = 'text', ...props }: FormFieldProps) {
  const id = useId()
  const messageId = `${id}-message`
  const message = error ?? hint
  const inputProps = {
    ...props,
    id,
    value,
    onChange: (e: ChangeEvent<HTMLInputElement>) => onChange(e.target.value),
    'aria-invalid': error ? true : undefined,
    'aria-describedby': message ? messageId : undefined,
  }

  return (
    <div className="field">
      <label className="label" htmlFor={id}>
        {label}
      </label>
      {type === 'password' ? <PasswordInput {...inputProps} /> : <input className="input" type={type} {...inputProps} />}
      {message && (
        <span id={messageId} className={error ? 'error' : 'hint'}>
          {message}
        </span>
      )}
    </div>
  )
}
