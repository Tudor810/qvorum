// Moves to the first wrong field each time a long form is refused, so the error is never out of sight.
import { useEffect, useRef } from 'react'

export function useFocusFirstError(refusals: number) {
  const form = useRef<HTMLFormElement>(null)
  useEffect(() => {
    if (refusals > 0) form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
  }, [refusals])
  return form
}
